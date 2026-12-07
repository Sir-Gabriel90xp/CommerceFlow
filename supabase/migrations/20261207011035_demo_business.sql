alter table public.cf_businesses add column is_demo boolean not null default false;

create function cf_private.create_demo() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := auth.uid();
  business uuid;
  product uuid;
  second_product uuid;
  customer uuid;
  supplier uuid;
begin
  if actor_id is null then raise exception 'Inicia sesión'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor_id::text || ':commerceflow-demo',0));
  select id into business from public.cf_businesses b
  join public.cf_members m on m.business_id=b.id
  where m.user_id=actor_id and m.role='admin' and b.is_demo limit 1;
  if found then return business; end if;

  business := cf_private.workspace(null,'create','{"name":"CommerceFlow Demo","currency":"DOP"}');
  update public.cf_businesses set is_demo=true where id=business;
  product := cf_private.workspace(business,'save',
    '{"name":"Taza de cerámica","kind":"products","sku":"DEMO-001","category":"Hogar","price":450,"cost":210,"stock":16,"minimum":4,"active":true}');
  second_product := cf_private.workspace(business,'save',
    '{"name":"Libreta A5","kind":"products","sku":"DEMO-002","category":"Papelería","price":320,"cost":130,"stock":3,"minimum":5,"active":true}');
  customer := cf_private.workspace(business,'save','{"name":"Cliente de demostración","kind":"customers"}');
  supplier := cf_private.workspace(business,'save','{"name":"Proveedor de demostración","kind":"suppliers"}');
  perform cf_private.workspace(business,'trade',jsonb_build_object('kind','purchases','party',supplier,'request',gen_random_uuid(),
    'items',jsonb_build_array(jsonb_build_object('id',product,'qty',4,'unit',210))));
  perform cf_private.workspace(business,'trade',jsonb_build_object('kind','sales','party',customer,'request',gen_random_uuid(),
    'payment','Efectivo','discount',5,'discount_type','percent',
    'items',jsonb_build_array(jsonb_build_object('id',product,'qty',3),jsonb_build_object('id',second_product,'qty',1))));
  perform cf_private.workspace(business,'save',jsonb_build_object('name','Material de empaque','kind','expenses',
    'category','Operación','date',(now() at time zone 'America/Santo_Domingo')::date,'amount',160));
  return business;
end;
$$;
revoke all on function cf_private.create_demo() from public;
grant execute on function cf_private.create_demo() to authenticated;

create function public.cf_create_demo() returns uuid
language sql security invoker set search_path = '' as $$
  select cf_private.create_demo();
$$;
revoke all on function public.cf_create_demo() from public, anon;
grant execute on function public.cf_create_demo() to authenticated;
