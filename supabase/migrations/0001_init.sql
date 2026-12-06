-- MY FINANCE : schéma initial. Application à un seul propriétaire.
create type space_t as enum ('personal','activity');

-- Le seul compte autorisé. Rempli manuellement dans l'éditeur SQL (voir docs/SUPABASE.md).
create table app_owner (singleton boolean primary key default true check (singleton), user_id uuid not null references auth.users(id));
alter table app_owner enable row level security;
revoke all on app_owner from anon, authenticated;

create function is_owner() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.app_owner o where o.user_id = auth.uid()) $$;

create table accounts (
  id uuid primary key, name text not null, type text not null check (type in ('cash','wave','orange','mobile','bank','savings','custom')),
  space space_t not null default 'personal', initial_balance numeric(18,0) not null default 0, initial_date date not null,
  color text not null default '#047857', description text, protected boolean not null default false, archived boolean not null default false,
  low_balance numeric(18,0) not null default 0 check (low_balance >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table transaction_categories (id uuid primary key, name text not null, kind text not null check (kind in ('income','expense')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (name, kind));
create table income_sources (id uuid primary key, name text not null unique, description text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table savings_goals (id uuid primary key, name text not null, target numeric(18,0) not null check (target > 0), deadline date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table debts (id uuid primary key, direction text not null check (direction in ('i_owe','owed_to_me')), person text not null,
  principal numeric(18,0) not null check (principal > 0), date date not null, due_date date, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table recurring_operations (id uuid primary key, name text not null, kind text not null check (kind in ('income','expense')),
  amount numeric(18,0) not null check (amount > 0), account_id uuid not null references accounts(id), category text,
  frequency text not null check (frequency in ('daily','weekly','monthly','quarterly','yearly','custom')),
  interval_days int check (interval_days > 0), start_date date not null, end_date date, active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table budgets (id uuid primary key, name text not null, period text not null check (period in ('day','week','month','year')),
  amount numeric(18,0) not null check (amount > 0), category text, space space_t, thresholds text not null default '50,75,90,100',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table transactions (
  id uuid primary key,
  kind text not null check (kind in ('income','expense','transfer','adjustment','loan_in','loan_out','repay_in','repay_out','capital_in','capital_out')),
  amount numeric(18,0) not null, fee numeric(18,0) not null default 0 check (fee >= 0),
  date date not null, time text, account_id uuid not null references accounts(id), to_account_id uuid references accounts(id),
  category text, subcategory text, source_id uuid references income_sources(id) on delete set null,
  space space_t not null, status text not null default 'realized' check (status in ('realized','planned')),
  description text, notes text, reference text,
  debt_id uuid references debts(id), goal_id uuid references savings_goals(id) on delete set null,
  recurring_id uuid references recurring_operations(id) on delete set null, attachment_path text, deleted_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check ((kind = 'adjustment' and amount <> 0 and coalesce(description,'') <> '') or (kind <> 'adjustment' and amount > 0)),
  check ((kind = 'transfer') = (to_account_id is not null)),
  check (to_account_id is distinct from account_id),
  check (kind not in ('repay_in','repay_out') or debt_id is not null));
create index on transactions (date desc);
create index on transactions (account_id, date);
create index on transactions (to_account_id, date);
create index on transactions (debt_id);
-- pas deux réalisations de la même échéance (anti-doublon)
create unique index on transactions (recurring_id, date) where recurring_id is not null and deleted_at is null;

create table monthly_closings (id uuid primary key, month text not null unique check (month ~ '^\d{4}-\d{2}$'), snapshot jsonb not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

-- Journal des modifications : lecture seule pour le propriétaire.
create table audit_logs (id bigint generated always as identity primary key, table_name text not null, row_id uuid, action text not null,
  old_data jsonb, new_data jsonb, at timestamptz not null default now());
create function log_change() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs (table_name, row_id, action, old_data, new_data)
  values (tg_table_name, case when tg_op = 'DELETE' then old.id else new.id end, tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;
create function touch() returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at = now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['accounts','transaction_categories','income_sources','savings_goals','debts','recurring_operations','budgets','transactions','monthly_closings'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('create policy owner_all on %I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t);
    execute format('create trigger audit after insert or update or delete on %I for each row execute function log_change()', t);
    execute format('create trigger touch before update on %I for each row execute function touch()', t);
  end loop;
end $$;
-- Historique protégé : pas de suppression physique d'opération, pas d'écrasement de clôture.
revoke delete on transactions from authenticated;
revoke update, delete on monthly_closings from authenticated;
alter table audit_logs enable row level security;
revoke all on audit_logs from anon, authenticated;
grant select on audit_logs to authenticated;
create policy owner_read on audit_logs for select to authenticated using (public.is_owner());

-- Restauration atomique : tout réussit ou rien. Les lignes existantes sont mises à jour, rien n'est effacé.
create function restore_backup(payload jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare t text; cols text;
begin
  if not public.is_owner() then raise exception 'non autorisé'; end if;
  -- catégories : le nom fait foi, celles déjà présentes sont conservées
  insert into public.transaction_categories
    select * from jsonb_populate_recordset(null::public.transaction_categories, coalesce(payload -> 'transaction_categories', '[]'::jsonb))
    on conflict do nothing;
  foreach t in array array['accounts','income_sources','savings_goals','debts','recurring_operations','budgets','transactions','monthly_closings'] loop
    select string_agg(format('%I = excluded.%I', column_name, column_name), ', ') into cols
      from information_schema.columns where table_schema = 'public' and table_name = t and column_name <> 'id';
    execute format('insert into public.%I select * from jsonb_populate_recordset(null::public.%I, $1) on conflict (id) do %s',
      t, t, case when t = 'monthly_closings' then 'nothing' else 'update set ' || cols end)
      using coalesce(payload -> t, '[]'::jsonb);
  end loop;
end $$;
revoke all on function restore_backup(jsonb) from public, anon;
grant execute on function restore_backup(jsonb) to authenticated;
revoke all on function is_owner() from public, anon;
grant execute on function is_owner() to authenticated;
