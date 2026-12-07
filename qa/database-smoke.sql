begin;
-- Exercise the installed RPCs with isolated, confirmed identities. All fixtures are rolled back.
do $$
declare
  admin_id uuid := gen_random_uuid();
  employee_id uuid := gen_random_uuid();
  outsider_id uuid := gen_random_uuid();
  employee_email text := employee_id::text || '@example.invalid';
  business uuid;
  request_id uuid := gen_random_uuid();
  product uuid;
  customer uuid;
  supplier uuid;
  sale uuid;
  purchase uuid;
  stock integer;
  blocked boolean;
  payload jsonb;
begin
  insert into auth.users(id,email,email_confirmed_at) values
    (admin_id,admin_id::text || '@example.invalid',now()),
    (employee_id,employee_email,now()),
    (outsider_id,outsider_id::text || '@example.invalid',now());
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  business := public.cf_workspace(null,'create','{"name":"QA CommerceFlow","currency":"DOP"}');
  product := public.cf_workspace(business,'save','{"kind":"products","name":"Producto QA","sku":"QA-001","active":true,"price":100,"cost":45,"stock":4,"minimum":2}');
  customer := public.cf_workspace(business,'save','{"kind":"customers","name":"Cliente QA"}');
  supplier := public.cf_workspace(business,'save','{"kind":"suppliers","name":"Proveedor QA"}');
  perform public.cf_workspace(business,'save','{"kind":"expenses","name":"Gasto QA","category":"Operación","date":"2026-12-06","amount":15}');
  assert (select data->>'currency' from public.cf_entries where business_id=business and kind='expenses')='DOP', 'Moneda del gasto';
  blocked := false;
  begin
    perform public.cf_workspace(business,'save','{"kind":"products","name":"Duplicado","sku":"qa-001","active":true,"price":1,"cost":1,"stock":4,"minimum":2}');
  exception when unique_violation then blocked := true;
  end;
  assert blocked, 'SKU único sin distinguir mayúsculas';
  payload := jsonb_build_object('kind','sales','party',customer,'payment','Efectivo',
    'request',request_id,'items',jsonb_build_array(jsonb_build_object('id',product,'qty',2)),
    'discount',10,'discount_type','percent');
  sale := public.cf_workspace(business,'trade',payload);
  assert (select (data->>'total')::numeric from public.cf_entries where id=sale)=180, 'Total de venta';
  assert (select (data->>'cost')::numeric from public.cf_entries where id=sale)=90, 'Costo histórico';
  assert public.cf_workspace(business,'trade',payload)=sale, 'Idempotencia de venta';
  select (data->>'stock')::integer into stock from public.cf_entries where id=product;
  assert stock=2, 'Descuento de existencias';
  blocked := false;
  begin
    perform public.cf_workspace(business,'trade',payload||jsonb_build_object('request',gen_random_uuid(),
      'items',jsonb_build_array(jsonb_build_object('id',product,'qty',3))));
  exception when raise_exception then blocked := true;
  end;
  assert blocked, 'Stock insuficiente';
  perform public.cf_workspace(business,'cancel',jsonb_build_object('id',sale,'reason','QA'));
  assert (select (data->>'stock')::integer from public.cf_entries where id=product)=4, 'Restauración de existencias';
  blocked := false;
  begin
    perform public.cf_workspace(business,'cancel',jsonb_build_object('id',sale,'reason','QA repetido'));
  exception when raise_exception then blocked := true;
  end;
  assert blocked, 'Cancelación duplicada';
  payload := jsonb_build_object('kind','purchases','party',supplier,'request',gen_random_uuid(),
    'items',jsonb_build_array(jsonb_build_object('id',product,'qty',3,'unit',50)));
  purchase := public.cf_workspace(business,'trade',payload);
  assert public.cf_workspace(business,'trade',payload)=purchase, 'Idempotencia de compra';
  assert (select (data->>'stock')::integer from public.cf_entries where id=product)=7, 'Incremento de existencias';
  perform public.cf_workspace(business,'invite',jsonb_build_object('email',employee_email));
  perform set_config('request.jwt.claim.sub',employee_id::text,true);
  perform public.cf_workspace(null,'accept','{}');
  assert (select role from public.cf_members where business_id=business and user_id=employee_id)='employee', 'Invitación confirmada';
  assert (select count(*) from public.cf_entries where business_id=business and kind in ('purchases','expenses','activity'))=0, 'Visibilidad de empleado';
  blocked := false;
  begin
    perform public.cf_workspace(business,'settings','{"name":"Indebido","currency":"DOP"}');
  exception when raise_exception then blocked := true;
  end;
  assert blocked, 'Operación de administración restringida';
  perform set_config('request.jwt.claim.sub',outsider_id::text,true);
  assert (select count(*) from public.cf_entries where business_id=business)=0, 'Aislamiento de registros';
  assert (select count(*) from public.cf_businesses where id=business)=0, 'Aislamiento de negocios';
  reset role;
end;
$$;
rollback;
