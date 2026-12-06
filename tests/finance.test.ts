import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { balance, budgetUsage, closingSnapshot, debtRemaining, flows, goalSaved, occurrences, position } from '@/lib/finance';
import { applyFilters, defaultFilters } from '@/lib/filters';
import { periodRange, previousRange } from '@/lib/periods';
import { makeBackup, readBackup } from '@/lib/backup';
import { toCsv, toPdf, toXlsx } from '@/lib/export';
import { isPublicPath } from '@/lib/supabase/config';
import { emptyData, type Account, type Transaction } from '@/lib/types';

const id = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const acc = (n: number, type: string, initial: number): Account => ({ id: id(n), name: `C${n}`, type, space: 'personal', initial_balance: initial, initial_date: '2026-01-01', color: '#000', protected: false, archived: false, low_balance: 0 });
let seq = 100;
const tx = (p: Partial<Transaction>): Transaction => ({ id: id(seq++), kind: 'expense', amount: 0, fee: 0, date: '2026-03-10', account_id: id(1), space: 'personal', status: 'realized', ...p });
const d = emptyData();
d.accounts = [acc(1, 'wave', 100000), acc(2, 'savings', 0)];
d.debts = [{ id: id(50), direction: 'i_owe', person: 'X', principal: 20000, date: '2026-02-01' }];
d.savings_goals = [{ id: id(60), name: 'G', target: 100000 }];
d.transactions = [
  tx({ kind: 'income', amount: 200000, category: 'Salaire' }),
  tx({ amount: 30000, category: 'Alimentation', description: '=HACK()' }),
  tx({ kind: 'transfer', amount: 50000, fee: 500, to_account_id: id(2), goal_id: id(60) }),
  tx({ kind: 'loan_in', amount: 20000, debt_id: id(50), date: '2026-02-01' }),
  tx({ kind: 'repay_out', amount: 5000, debt_id: id(50) }),
  tx({ amount: 999999, status: 'planned' }),
  tx({ amount: 888888, deleted_at: '2026-03-11' }),
];
const all = periodRange('all', '2026-03-15');

describe('calculs', () => {
  it('soldes', () => { expect(balance(d, id(1))).toBe(234500); expect(balance(d, id(2))).toBe(50000); });
  it('patrimoine net = actifs + créances - dettes', () => { const p = position(d); expect(p.assets).toBe(284500); expect(p.debts).toBe(15000); expect(p.netWorth).toBe(269500); expect(p.available).toBe(234500); });
  it('transferts, emprunts et prévisions ne sont ni revenus ni dépenses', () => { const f = flows(d, all); expect(f.income).toBe(200000); expect(f.expense).toBe(30500); expect(f.transfers).toBe(50000); expect(f.savingsRate).toBe(25); });
  it('épargne, dette, budget', () => {
    expect(goalSaved(d, id(60))).toBe(50000);
    expect(debtRemaining(d, d.debts[0])).toBe(15000);
    expect(budgetUsage(d, { id: id(70), name: 'B', period: 'month', amount: 40000, thresholds: '50,75,90,100' }, '2026-03-15').alert).toBe(75);
  });
  it('clôture cohérente', () => { const s = closingSnapshot(d, '2026-03'); expect(s.variation).toBe(s.income - s.expense); });
  it('récurrences en fin de mois', () => expect(occurrences({ id: id(80), name: 'L', kind: 'expense', amount: 1, account_id: id(1), frequency: 'monthly', start_date: '2026-01-31', active: true }, { from: '2026-01-01', to: '2026-04-30' })).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']));
});
describe('filtres et périodes', () => {
  it('semaine commençant lundi et période précédente', () => {
    expect(periodRange('week', '2026-12-06')).toEqual({ from: '2026-11-30', to: '2026-12-06' });
    expect(previousRange('month', periodRange('month', '2026-03-15'))).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  });
  it('combine les filtres', () => {
    const live = d.transactions.filter((t) => !t.deleted_at);
    expect(applyFilters(d, live, { ...defaultFilters, kind: 'expense', min: '1000', max: '50000', q: 'hack' }, '2026-03-15')).toHaveLength(1);
  });
});
describe('exports, restauration, routes', () => {
  const report = { title: 'Test', period: 'Tout', currency: 'FCFA', summary: [['Revenus', 200000]] as [string, number][], transactions: d.transactions, chart: [{ name: 'Alimentation', value: 30000 }] };
  it('CSV protégé contre les formules', () => expect(toCsv(d, d.transactions)).toContain("'=HACK()"));
  it('Excel multi-feuilles', async () => { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await toXlsx(d, report)); expect(wb.worksheets.map((w) => w.name)).toContain('Patrimoine'); expect(wb.worksheets).toHaveLength(9); });
  it('PDF', async () => expect(new TextDecoder().decode((await toPdf(d, report)).slice(0, 5))).toBe('%PDF-'));
  it('sauvegarde intègre, altérée refusée', async () => {
    const b = await makeBackup(d);
    expect((await readBackup(b)).transactions).toHaveLength(d.transactions.length);
    await expect(readBackup(b.replace('200000', '900000'))).rejects.toThrow(/Intégrité/);
  });
  it('seules les pages d’authentification sont publiques', () => { expect(isPublicPath('/login')).toBe(true); expect(isPublicPath('/dashboard')).toBe(false); });
});
