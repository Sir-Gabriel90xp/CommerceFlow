create schema if not exists cf_private;
revoke all on schema cf_private from public;

create table public.cf_businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 100),
  currency text not null default 'DOP' check (currency in ('DOP', 'USD', 'EUR')),
  settings jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create table public.cf_members (
  business_id uuid not null references public.cf_businesses,
  user_id uuid not null references auth.users on delete cascade,
  email text not null,
  role text not null check (role in ('admin', 'employee')),
  primary key (business_id, user_id)
);
create index on public.cf_members (user_id);
create table cf_private.invitations (
  business_id uuid not null references public.cf_businesses,
  email text not null,
  expires_at timestamptz not null default now() + interval '7 days',
  primary key (business_id, email)
);
create table public.cf_entries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.cf_businesses,
  kind text not null check (kind in ('products', 'customers', 'suppliers', 'expenses', 'sales', 'purchases', 'activity', 'stock')),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  actor uuid references auth.users on delete set null,
  request_id uuid,
  created_at timestamptz not null default now(),
  unique (business_id, request_id)
);
create index cf_entries_business_kind on public.cf_entries (business_id, kind, created_at desc);
create unique index cf_entries_product_sku on public.cf_entries (business_id, lower(data->>'sku')) where kind = 'products';

alter table public.cf_businesses enable row level security;
alter table public.cf_members enable row level security;
alter table public.cf_entries enable row level security;
alter table cf_private.invitations enable row level security;
revoke all on public.cf_businesses, public.cf_members, public.cf_entries from anon, authenticated;
grant select on public.cf_businesses, public.cf_members, public.cf_entries to authenticated;

create function cf_private.role_of(business uuid) returns text
language sql stable security definer set search_path = '' as $$
  select role from public.cf_members where business_id = business and user_id = (select auth.uid());
$$;
revoke all on function cf_private.role_of(uuid) from public;
grant usage on schema cf_private to authenticated;
grant execute on function cf_private.role_of(uuid) to authenticated;

create policy cf_business_read on public.cf_businesses for select to authenticated
using (cf_private.role_of(id) is not null);
create policy cf_member_read on public.cf_members for select to authenticated
using (user_id = (select auth.uid()) or cf_private.role_of(business_id) = 'admin');
create policy cf_entry_read on public.cf_entries for select to authenticated
using (cf_private.role_of(business_id) = 'admin' or (
  cf_private.role_of(business_id) = 'employee' and kind in ('products','customers','sales')
));

create function cf_private.audit(business uuid, action text, target text, detail text) returns void
language sql set search_path = '' as $$
  insert into public.cf_entries (business_id, kind, actor, data)
  values (business, 'activity', auth.uid(), jsonb_build_object('name',action,'target',target,'detail',detail));
$$;
revoke all on function cf_private.audit(uuid,text,text,text) from public;

create function cf_private.workspace(business uuid, action text, payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := auth.uid();
  actor_email text;
  member_role text;
  entry_id uuid;
  old_entry public.cf_entries%rowtype;
  product public.cf_entries%rowtype;
  item jsonb;
  line_items jsonb := '[]';
  category text := payload->>'kind';
  title text := trim(payload->>'name');
  stock_count integer;
  units integer;
  delta integer;
  unit_price numeric(14,2);
  subtotal numeric(14,2) := 0;
  cost_total numeric(14,2) := 0;
  discount_value numeric(14,2);
  party uuid;
  party_name text;
  request uuid;
  reason text;
  value jsonb;
begin
  if actor_id is null then raise exception 'Inicia sesión'; end if;
  select lower(email) into actor_email from auth.users where id = actor_id and email_confirmed_at is not null;
  if action = 'accept' then
    if actor_email is not null then
      with accepted as (
        delete from cf_private.invitations where email=actor_email and expires_at>now() returning business_id
      )
      insert into public.cf_members select business_id,actor_id,actor_email,'employee' from accepted
      on conflict do nothing;
    end if;
    return null;
  end if;
  if action = 'create' then
    if actor_email is null then raise exception 'Confirma tu correo electrónico'; end if;
    insert into public.cf_businesses (name,currency) values (title,payload->>'currency') returning id into business;
    insert into public.cf_members values (business,actor_id,actor_email,'admin');
    perform cf_private.audit(business,'Creó el negocio','Configuración',title);
    return business;
  end if;

  select role into member_role from public.cf_members where business_id = business and user_id = actor_id for share;
  if member_role is null then raise exception 'Acceso denegado'; end if;
  if member_role <> 'admin' and not (action = 'trade' and category = 'sales'
      or action = 'save' and category = 'customers') then
    raise exception 'Acceso denegado';
  end if;

  if action = 'settings' then
    update public.cf_businesses set name=title,currency=payload->>'currency',
      settings=jsonb_build_object('email',payload->>'email','phone',payload->>'phone',
      'address',payload->>'address','logo',payload->>'logo') where id=business;
    perform cf_private.audit(business,'Actualizó el negocio','Configuración',title);
    return business;
  end if;

  if action = 'invite' then
    reason := lower(trim(payload->>'email'));
    if reason is null or reason !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or length(reason)>254 then
      raise exception 'Correo inválido';
    end if;
    insert into cf_private.invitations (business_id,email) values (business,reason)
    on conflict (business_id,email) do update set expires_at=excluded.expires_at;
    perform cf_private.audit(business,'Preparó una invitación','Equipo',reason);
    return business;
  end if;

  if action = 'remove_member' then
    delete from public.cf_members where business_id=business and user_id=(payload->>'id')::uuid and role='employee';
    if not found then raise exception 'Empleado inexistente'; end if;
    perform cf_private.audit(business,'Revocó un acceso','Equipo',payload->>'id');
    return business;
  end if;

  if action = 'save' and category in ('products','customers','suppliers','expenses') then
    if title is null or length(title) not between 2 and 160 then raise exception 'Escribe un nombre válido'; end if;
    entry_id := (payload->>'id')::uuid;
    value := (payload - 'id' - 'kind') || jsonb_build_object('name',title);
    if octet_length(value::text) > 8192 then raise exception 'Registro demasiado extenso'; end if;
    if category = 'products' then
      stock_count := (value->>'stock')::integer;
      if coalesce(length(trim(value->>'sku')),0) not between 1 and 48
        or not coalesce(stock_count between 0 and 10000000,false)
        or not coalesce((value->>'minimum')::integer between 0 and 10000000,false)
        or not coalesce((value->>'price')::numeric between 0 and 999999999,false)
        or not coalesce((value->>'cost')::numeric between 0 and 999999999,false)
        or jsonb_typeof(value->'active') is distinct from 'boolean' then
        raise exception 'Datos de producto inválidos';
      end if;
      value := value || jsonb_build_object('sku',upper(trim(value->>'sku')),
        'price',round((value->>'price')::numeric,2),'cost',round((value->>'cost')::numeric,2));
    elsif category = 'expenses' then
      if not coalesce((value->>'amount')::numeric between 0.01 and 999999999,false)
        or (value->>'date')::date is null then raise exception 'Monto o fecha inválidos'; end if;
      value := value || jsonb_build_object('amount',round((value->>'amount')::numeric,2),'currency',(select currency from public.cf_businesses where id=business));
    end if;
    if entry_id is null then
      insert into public.cf_entries (business_id,kind,data,actor)
      values (business,category,value,actor_id) returning id into entry_id;
      delta := stock_count;
    else
      select * into old_entry from public.cf_entries where business_id=business and kind=category and id=entry_id for update;
      if not found then raise exception 'Registro inexistente'; end if;
      if category='products' then
        -- Product edits preserve current stock unless an explicit adjustment matches the observed value.
        if not coalesce((payload->>'adjust_stock')::boolean,false) then
          value := jsonb_set(value,'{stock}',old_entry.data->'stock');
          stock_count := (old_entry.data->>'stock')::integer;
        elsif (payload->>'previous_stock')::integer is distinct from (old_entry.data->>'stock')::integer then
          raise exception 'El stock cambió. Recarga el producto antes de ajustarlo';
        end if;
        delta := stock_count - (old_entry.data->>'stock')::integer;
        value := value - 'adjust_stock' - 'previous_stock';
      end if;
      update public.cf_entries set data=value where id=entry_id;
    end if;
    if category='products' and delta<>0 then
      insert into public.cf_entries (business_id,kind,actor,data) values (business,'stock',actor_id,
        jsonb_build_object('name',title,'product',entry_id,'delta',delta,'stock',stock_count,'source','Ajuste de inventario'));
    end if;
    perform cf_private.audit(business,case when old_entry.id is null then 'Creó un registro' else 'Actualizó un registro' end,category,title);
    return entry_id;
  end if;

  if action = 'trade' and category in ('sales','purchases') then
    request := (payload->>'request')::uuid;
    if request is null then raise exception 'Identificador de operación obligatorio'; end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(business::text || request::text, 0));
    select id into entry_id from public.cf_entries where business_id=business and request_id=request and kind=category and actor=actor_id;
    if found then return entry_id; end if;
    if jsonb_typeof(payload->'items') is distinct from 'array'
        or jsonb_array_length(payload->'items') not between 1 and 100 then raise exception 'Agrega productos'; end if;
    if category='sales' and not coalesce(payload->>'payment' in ('Efectivo','Tarjeta','Transferencia'),false) then
      raise exception 'Selecciona un método de pago';
    end if;
    party := nullif(payload->>'party','')::uuid;
    if party is not null then
      select data->>'name' into party_name from public.cf_entries where business_id=business and id=party
        and kind=case when category='sales' then 'customers' else 'suppliers' end;
      if not found then raise exception 'Contacto inexistente'; end if;
    elsif category='purchases' then raise exception 'Selecciona un proveedor'; end if;
    for item in select x from jsonb_array_elements(payload->'items') x order by x->>'id' loop
      units := (item->>'qty')::integer;
      if not coalesce(units between 1 and 100000,false) then raise exception 'Cantidad inválida'; end if;
      select * into product from public.cf_entries where business_id=business and id=(item->>'id')::uuid and kind='products' for update;
      if not found or not (product.data->>'active')::boolean then raise exception 'Producto no disponible'; end if;
      unit_price := case when category='sales' then (product.data->>'price')::numeric
        else (item->>'unit')::numeric end;
      if not coalesce(unit_price between 0 and 999999999,false) then raise exception 'Costo inválido'; end if;
      delta := case when category='sales' then -units else units end;
      stock_count := (product.data->>'stock')::integer + delta;
      if stock_count not between 0 and 10000000 then raise exception 'Existencias fuera del límite para %',product.data->>'name'; end if;
      update public.cf_entries set data=jsonb_set(data,'{stock}',to_jsonb(stock_count)) where id=product.id;
      subtotal := subtotal + units * unit_price;
      cost_total := cost_total + units * (product.data->>'cost')::numeric;
      line_items := line_items || jsonb_build_array(jsonb_build_object('id',product.id,'name',product.data->>'name','qty',units,'unit',unit_price));
      insert into public.cf_entries (business_id,kind,actor,data) values (business,'stock',actor_id,
        jsonb_build_object('name',product.data->>'name','product',product.id,'delta',delta,'stock',stock_count,'source',category));
    end loop;
    discount_value := round(coalesce((payload->>'discount')::numeric,0),2);
    if category='purchases' then discount_value := 0;
    elsif payload->>'discount_type' = 'percent' then
      if discount_value not between 0 and 100 then raise exception 'Porcentaje inválido'; end if;
      discount_value := round(subtotal * discount_value / 100,2);
    end if;
    if discount_value not between 0 and subtotal then raise exception 'Descuento inválido'; end if;
    insert into public.cf_entries (business_id,kind,actor,request_id,data)
    values (business,category,actor_id,request,jsonb_build_object(
      'name',coalesce(party_name,'Consumidor final'),'party',party,'subtotal',subtotal,
      'total',subtotal-discount_value,'discount',discount_value,'cost',cost_total,'currency',
      (select currency from public.cf_businesses where id=business),'payment',payload->>'payment',
      'items',line_items,'status','Completada')) returning id into entry_id;
    perform cf_private.audit(business,'Registró una transacción',category,entry_id::text);
    return entry_id;
  end if;

  if action = 'cancel' then
    reason := trim(payload->>'reason');
    if reason is null or length(reason) not between 1 and 500 then raise exception 'Indica el motivo'; end if;
    entry_id := (payload->>'id')::uuid;
    select * into old_entry from public.cf_entries where business_id=business and id=entry_id and kind='sales' for update;
    if not found or old_entry.data->>'status' <> 'Completada' then raise exception 'Venta inexistente o cancelada'; end if;
    for item in select x from jsonb_array_elements(old_entry.data->'items') x order by x->>'id' loop
      units := (item->>'qty')::integer;
      update public.cf_entries set data=jsonb_set(data,'{stock}',to_jsonb((data->>'stock')::integer+units))
      where business_id=business and id=(item->>'id')::uuid and kind='products'
        and (data->>'stock')::integer + units <= 10000000
      returning (data->>'stock')::integer into stock_count;
      if not found then raise exception 'No se pudo restaurar el stock'; end if;
      insert into public.cf_entries (business_id,kind,actor,data) values (business,'stock',actor_id,
        jsonb_build_object('name',item->>'name','product',item->>'id','delta',units,'stock',stock_count,'source','Cancelación'));
    end loop;
    update public.cf_entries set data=data||jsonb_build_object('status','Cancelada','reason',reason) where id=entry_id;
    perform cf_private.audit(business,'Canceló una venta','sales',entry_id::text || ': ' || reason);
    return entry_id;
  end if;
  raise exception 'Operación inválida';
end;
$$;
revoke all on function cf_private.workspace(uuid,text,jsonb) from public;
grant execute on function cf_private.workspace(uuid,text,jsonb) to authenticated;
create function public.cf_workspace(business uuid, action text, payload jsonb)
returns uuid language sql security invoker set search_path = '' as $$
  select cf_private.workspace(business,action,payload);
$$;
revoke all on function public.cf_workspace(uuid,text,jsonb) from public, anon;
grant execute on function public.cf_workspace(uuid,text,jsonb) to authenticated;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('commerceflow-images','commerceflow-images',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy cf_images_read on storage.objects for select to authenticated using (
  bucket_id='commerceflow-images' and exists (
    select 1 from public.cf_businesses where id::text=(storage.foldername(name))[1]
  )
);
create policy cf_images_upload on storage.objects for insert to authenticated with check (
  bucket_id='commerceflow-images' and exists (
    select 1 from public.cf_members where business_id::text=(storage.foldername(name))[1]
      and user_id=(select auth.uid()) and role='admin'
  )
);
