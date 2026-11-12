create table if not exists public.payment_secrets (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.payment_secrets enable row level security;

grant select, insert, update on public.payment_secrets to authenticated;

drop policy if exists payment_secrets_admin on public.payment_secrets;
create policy payment_secrets_admin on public.payment_secrets
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

insert into public.payment_secrets (key, value) values
  ('mp_mode', 'prod'),
  ('mp_access_token_test', ''),
  ('mp_access_token_prod', ''),
  ('mp_webhook_secret', '')
on conflict (key) do nothing;
