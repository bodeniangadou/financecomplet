import { periodRange, type PeriodKey } from './periods';
import type { Data, Transaction } from './types';

export type Filters = {
  period: PeriodKey; from: string; to: string; kind: string; category: string; subcategory: string; account: string; space: string; source: string; status: string;
  min: string; max: string; q: string; created: string; sort: 'date' | 'amount' | 'category' | 'account'; dir: 'asc' | 'desc';
};
export const defaultFilters: Filters = { period: 'all', from: '', to: '', kind: '', category: '', subcategory: '', account: '', space: '', source: '', status: '', min: '', max: '', q: '', created: '', sort: 'date', dir: 'desc' };
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function applyFilters(d: Data, list: Transaction[], f: Filters, now: string): Transaction[] {
  const r = periodRange(f.period, now, { from: f.from, to: f.to });
  const name = (id?: string | null) => d.accounts.find((a) => a.id === id)?.name || '';
  const q = norm(f.q.trim());
  const out = list.filter((t) =>
    t.date >= r.from && t.date <= r.to &&
    (!f.kind || t.kind === f.kind) && (!f.category || t.category === f.category) &&
    (!f.subcategory || norm(t.subcategory || '').includes(norm(f.subcategory))) &&
    (!f.account || t.account_id === f.account || t.to_account_id === f.account) &&
    (!f.space || t.space === f.space) && (!f.source || t.source_id === f.source) && (!f.status || t.status === f.status) &&
    (!f.min || Math.abs(t.amount) >= Number(f.min)) && (!f.max || Math.abs(t.amount) <= Number(f.max)) &&
    (!f.created || (t.created_at || '').startsWith(f.created)) &&
    (!q || norm([t.description, t.notes, t.category, t.subcategory, t.reference, name(t.account_id), name(t.to_account_id)].filter(Boolean).join(' ')).includes(q)));
  const key = (t: Transaction): string | number => f.sort === 'amount' ? t.amount : f.sort === 'category' ? t.category || '' : f.sort === 'account' ? name(t.account_id) : `${t.date} ${t.time || ''}`;
  return out.sort((a, b) => { const x = key(a), y = key(b); const c = typeof x === 'number' ? x - (y as number) : x.localeCompare(y as string); return f.dir === 'asc' ? c : -c; });
}
