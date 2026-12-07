create table public.cf_records (
id uuid primary key default gen_random_uuid(),
owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
kind text not null check(kind in ('products','customers','suppliers','expenses','sales','purchases','settings','activity')),
data jsonb not null default '{}',
created_at timestamptz not null default now()
);
alter table public.cf_records enable row level security;
grant select,insert,update,delete on public.cf_records to authenticated;
create policy own_records on public.cf_records for all to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
create index cf_owner_kind on public.cf_records(owner,kind);
create unique index cf_sku on public.cf_records(owner,lower(data->>'sku')) where kind='products';
create or replace function public.cf_transaction(items jsonb, customer text, discount numeric, direction text) returns uuid language plpgsql security invoker set search_path='' as $$
declare item jsonb; rec public.cf_records%rowtype; qty integer; total numeric:=0; cost numeric:=0; rid uuid; details jsonb:='[]'; unit numeric;
begin
if auth.uid() is null or direction not in ('sales','purchases') or jsonb_typeof(items)<>'array' or jsonb_array_length(items)=0 or discount<0 then raise exception 'Operación inválida'; end if;
for item in select * from jsonb_array_elements(items) loop
qty:=(item->>'qty')::integer;
if qty<=0 then raise exception 'Cantidad inválida'; end if;
select * into rec from public.cf_records where id=(item->>'id')::uuid and kind='products' for update;
if not found or coalesce((rec.data->>'active')::boolean,true)=false then raise exception 'Producto no disponible'; end if;
unit:=case when direction='sales' then (rec.data->>'price')::numeric else (rec.data->>'cost')::numeric end;
if direction='sales' and (rec.data->>'stock')::integer<qty then raise exception 'Inventario insuficiente'; end if;
update public.cf_records set data=jsonb_set(data,'{stock}',to_jsonb((data->>'stock')::integer+case when direction='sales' then -qty else qty end)) where id=rec.id;
total:=total+unit*qty; cost:=cost+(rec.data->>'cost')::numeric*qty;
details:=details||jsonb_build_array(jsonb_build_object('id',rec.id,'name',rec.data->>'name','qty',qty,'unit',unit));
end loop;
if discount>total then raise exception 'Descuento inválido'; end if;
insert into public.cf_records(kind,data) values(direction,jsonb_build_object('name',customer,'total',total-discount,'cost',cost,'discount',discount,'items',details,'status','Completada')) returning id into rid;
return rid;
end $$;
revoke execute on function public.cf_transaction(jsonb,text,numeric,text) from public,anon;
grant execute on function public.cf_transaction(jsonb,text,numeric,text) to authenticated;
create or replace function public.cf_cancel(sale_id uuid, reason text) returns void language plpgsql security invoker set search_path='' as $$
declare rec public.cf_records%rowtype; item jsonb;
begin
select * into rec from public.cf_records where id=sale_id and kind='sales' for update;
if not found or rec.data->>'status'<>'Completada' or length(trim(reason))=0 then raise exception 'Cancelación inválida'; end if;
for item in select * from jsonb_array_elements(rec.data->'items') loop
update public.cf_records set data=jsonb_set(data,'{stock}',to_jsonb((data->>'stock')::integer+(item->>'qty')::integer)) where id=(item->>'id')::uuid and kind='products';
if not found then raise exception 'Producto inexistente'; end if;
end loop;
update public.cf_records set data=data||jsonb_build_object('status','Cancelada','reason',reason) where id=sale_id;
end $$;
revoke execute on function public.cf_cancel(uuid,text) from public,anon;
grant execute on function public.cf_cancel(uuid,text) to authenticated;