import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

// PostgreSQL réel (en mémoire) avec une imitation minimale de auth.* de Supabase.
const db = new PGlite();
const OWNER = '00000000-0000-4000-8000-000000000001', INTRUDER = '00000000-0000-4000-8000-000000000002';
const A = '10000000-0000-4000-8000-000000000001';
const as = async (uid: string | null) => { await db.exec(`reset role; set test.uid = '${uid ?? ''}'; set role ${uid ? 'authenticated' : 'anon'};`); };
const account = (id: string) => `insert into accounts (id,name,type,initial_date) values ('${id}','Wave','wave','2026-01-01')`;

beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;`);
  await db.exec(readFileSync('supabase/migrations/0001_init.sql', 'utf8'));
  await db.exec(`insert into auth.users values ('${OWNER}'), ('${INTRUDER}'); insert into app_owner (user_id) values ('${OWNER}');`);
}, 60000);

describe('sécurité de la base', () => {
  it('le propriétaire écrit et lit', async () => {
    await as(OWNER); await db.exec(account(A));
    expect((await db.query('select * from accounts')).rows).toHaveLength(1);
  });
  it('un autre utilisateur ne voit rien et ne peut rien écrire', async () => {
    await as(INTRUDER);
    expect((await db.query('select * from accounts')).rows).toHaveLength(0);
    await expect(db.exec(account('10000000-0000-4000-8000-000000000002'))).rejects.toThrow();
    await expect(db.exec(`insert into app_owner (user_id) values ('${INTRUDER}')`)).rejects.toThrow();
  });
  it('un anonyme est refusé', async () => { await as(null); await expect(db.query('select * from accounts')).rejects.toThrow(); });
  it('refuse les opérations incohérentes et les suppressions physiques', async () => {
    await as(OWNER);
    const tx = (extra: string) => `insert into transactions (id,kind,amount,date,account_id,to_account_id,space) values (gen_random_uuid(),${extra},'personal')`;
    await expect(db.exec(tx(`'transfer',10,'2026-01-02','${A}','${A}'`))).rejects.toThrow();
    await expect(db.exec(tx(`'expense',-10,'2026-01-02','${A}',null`))).rejects.toThrow();
    await db.exec(tx(`'income',10,'2026-01-02','${A}',null`));
    await expect(db.exec('delete from transactions')).rejects.toThrow();
    expect((await db.query('select * from audit_logs')).rows.length).toBeGreaterThan(0);
    await expect(db.exec('delete from audit_logs')).rejects.toThrow();
  });
  it('restaure de façon atomique', async () => {
    await as(OWNER);
    const acc = { id: '10000000-0000-4000-8000-000000000009', name: 'B', type: 'bank', space: 'personal', initial_balance: 5, initial_date: '2026-01-01', color: '#000', protected: false, archived: false, low_balance: 0, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' };
    await expect(db.query('select restore_backup($1)', [{ accounts: [acc], transactions: [{ id: acc.id, kind: 'bad' }] }])).rejects.toThrow();
    expect((await db.query(`select * from accounts where id = '${acc.id}'`)).rows).toHaveLength(0);
    await db.query('select restore_backup($1)', [{ accounts: [acc] }]);
    expect((await db.query(`select * from accounts where id = '${acc.id}'`)).rows).toHaveLength(1);
    await as(INTRUDER);
    await expect(db.query('select restore_backup($1)', [{}])).rejects.toThrow();
  });
});
