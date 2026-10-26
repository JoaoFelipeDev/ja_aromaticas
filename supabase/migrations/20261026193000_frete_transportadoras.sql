alter table public.orders
  add column if not exists shipping_carrier text;

update public.site_settings
set value = coalesce(value, '{}'::jsonb) || jsonb_build_object(
  'originCep', '95190000',
  'originCity', 'São Marcos',
  'address', 'São Marcos, RS'
)
where key = 'company';
