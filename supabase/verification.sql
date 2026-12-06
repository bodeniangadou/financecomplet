select 'tables protégées (RLS)' as controle, count(*) as obtenu, 11 as attendu from pg_tables where schemaname = 'public' and rowsecurity
  and tablename in ('app_owner','accounts','transaction_categories','income_sources','savings_goals','debts','recurring_operations','budgets','transactions','monthly_closings','audit_logs')
union all select 'règles d''accès', count(*), 10 from pg_policies where schemaname = 'public'
union all select 'fonctions', count(*), 4 from pg_proc where pronamespace = 'public'::regnamespace and proname in ('is_owner','log_change','touch','restore_backup')
union all select 'déclencheurs', count(*), 18 from pg_trigger where not tgisinternal and tgname in ('audit','touch')
union all select 'catégories uniques', count(*), 1 from pg_constraint where conrelid = 'public.transaction_categories'::regclass and contype = 'u'
union all select 'propriétaire déclaré', count(*), 1 from public.app_owner
union all select 'stockage privé', count(*), 1 from storage.buckets where id = 'attachments' and not public;
