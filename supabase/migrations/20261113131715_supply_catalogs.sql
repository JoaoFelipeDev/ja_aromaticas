create table if not exists public.supply_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sort_order integer not null default 0
);

create table if not exists public.supply_units (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  sort_order integer not null default 0
);

insert into public.supply_categories (name, slug, sort_order) values
  ('Cera', 'cera', 10),
  ('Essência', 'essencia', 20),
  ('Pavio', 'pavio', 30),
  ('Vidro', 'vidro', 40),
  ('Embalagem', 'embalagem', 50),
  ('Outro', 'outro', 60)
on conflict (slug) do nothing;

insert into public.supply_units (code, sort_order) values
  ('UN', 10),
  ('ML', 20),
  ('G', 30),
  ('KG', 40)
on conflict (code) do nothing;

alter table public.supplies drop constraint if exists supplies_category_check;
alter table public.supplies drop constraint if exists supplies_unit_type_check;

alter table public.supplies
  add constraint supplies_category_fkey
  foreign key (category) references public.supply_categories (slug)
  on update cascade;

alter table public.supplies
  add constraint supplies_unit_type_fkey
  foreign key (unit_type) references public.supply_units (code)
  on update cascade;

alter table public.supply_categories enable row level security;
alter table public.supply_units enable row level security;

grant select, insert, update, delete on public.supply_categories to authenticated;
grant select, insert, update, delete on public.supply_units to authenticated;

drop policy if exists supply_categories_admin on public.supply_categories;
create policy supply_categories_admin on public.supply_categories
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists supply_units_admin on public.supply_units;
create policy supply_units_admin on public.supply_units
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());
