import type { Budget, Data, Debt, Recurring, Space, Transaction } from './types';
import { iso, parse } from './format';
import { periodRange, type Range } from './periods';

export type SpaceView = Space | 'all';
export const live = (d: Data) => d.transactions.filter((t) => !t.deleted_at);
export const realized = (d: Data) => live(d).filter((t) => t.status === 'realized');
const inRange = (date: string, r: Range) => date >= r.from && date <= r.to;
const sum = <T>(list: T[], f: (x: T) => number) => list.reduce((s, x) => s + f(x), 0);

/** Effet d'une opération sur le solde d'un compte. L'ajustement porte son signe. */
export function effect(t: Transaction, accountId: string): number {
  let v = 0;
  if (t.account_id === accountId) {
    if (t.kind === 'income' || t.kind === 'loan_in' || t.kind === 'repay_in' || t.kind === 'capital_in') v += t.amount - t.fee;
    else if (t.kind === 'adjustment') v += t.amount;
    else v -= t.amount + t.fee; // dépense, transfert sortant, prêt, remboursement payé
  }
  if (t.kind === 'transfer' && t.to_account_id === accountId) v += t.amount;
  return v;
}

/** Solde = solde initial + entrées - sorties (opérations réalisées, depuis la date du solde initial). */
export function balance(d: Data, accountId: string, at = '9999-12-31'): number {
  const a = d.accounts.find((x) => x.id === accountId);
  if (!a || a.initial_date > at) return 0;
  return a.initial_balance + sum(realized(d).filter((t) => t.date >= a.initial_date && t.date <= at), (t) => effect(t, accountId));
}

export const accountsIn = (d: Data, space: SpaceView) => d.accounts.filter((a) => space === 'all' || a.space === space);

export function debtRemaining(d: Data, debt: Debt, at = '9999-12-31'): number {
  if (debt.date > at) return 0;
  const kind = debt.direction === 'i_owe' ? 'repay_out' : 'repay_in';
  return Math.max(0, debt.principal - sum(realized(d).filter((t) => t.debt_id === debt.id && t.kind === kind && t.date <= at), (t) => t.amount));
}

export const goalSaved = (d: Data, goalId: string, at = '9999-12-31') =>
  sum(realized(d).filter((t) => t.goal_id === goalId && t.kind === 'transfer' && t.date <= at), (t) => {
    const type = (id?: string | null) => d.accounts.find((a) => a.id === id)?.type;
    return type(t.to_account_id) === 'savings' ? t.amount : type(t.account_id) === 'savings' ? -t.amount : 0;
  });

/** Patrimoine net = actifs financiers + créances - dettes. Les dettes ne sont pas rattachées à un espace : incluses en vue globale et personnelle. */
export function position(d: Data, space: SpaceView = 'all', at = '9999-12-31') {
  const accts = accountsIn(d, space).map((a) => ({ a, b: balance(d, a.id, at) }));
  const assets = sum(accts, (x) => x.b);
  const savings = sum(accts.filter((x) => x.a.type === 'savings'), (x) => x.b);
  const protectedCapital = sum(accts.filter((x) => x.a.protected), (x) => x.b);
  const reserved = sum(accts.filter((x) => x.a.protected || x.a.type === 'savings'), (x) => x.b);
  const owed = (dir: Debt['direction']) => (space === 'activity' ? 0 : sum(d.debts.filter((x) => x.direction === dir), (x) => debtRemaining(d, x, at)));
  const debts = owed('i_owe'), receivables = owed('owed_to_me');
  const initialCapital = sum(accountsIn(d, space).filter((a) => a.initial_date <= at), (a) => a.initial_balance);
  return { assets, available: assets - reserved, savings, protectedCapital, debts, receivables, netWorth: assets + receivables - debts, initialCapital };
}

/** Flux réels. Transferts, prêts et remboursements ne sont ni des revenus ni des dépenses ; les frais sont des dépenses. */
export function flows(d: Data, range: Range, space: SpaceView = 'all') {
  const ids = new Set(accountsIn(d, space).map((a) => a.id));
  const tx = realized(d).filter((t) => inRange(t.date, range));
  const mine = tx.filter((t) => ids.has(t.account_id));
  const income = sum(mine.filter((t) => t.kind === 'income'), (t) => t.amount);
  const fees = sum(mine, (t) => t.fee);
  const expense = sum(mine.filter((t) => t.kind === 'expense'), (t) => t.amount) + fees;
  const transfers = sum(tx.filter((t) => t.kind === 'transfer' && (ids.has(t.account_id) || ids.has(t.to_account_id!))), (t) => t.amount);
  const isSav = (id?: string | null) => d.accounts.find((a) => a.id === id)?.type === 'savings';
  const moves = tx.filter((t) => t.kind === 'transfer');
  const saved = sum(moves.filter((t) => ids.has(t.to_account_id!) && isSav(t.to_account_id) && !isSav(t.account_id)), (t) => t.amount);
  const withdrawn = sum(moves.filter((t) => ids.has(t.account_id) && isSav(t.account_id) && !isSav(t.to_account_id)), (t) => t.amount);
  const netSaved = saved - withdrawn;
  return { income, expense, fees, transfers, saved, withdrawn, netSaved, net: income - expense, savingsRate: income > 0 ? (netSaved / income) * 100 : null };
}

export const variation = (now: number, before: number) => (before === 0 ? null : ((now - before) / Math.abs(before)) * 100);

export function breakdown(d: Data, range: Range, space: SpaceView, kind: 'income' | 'expense', by: 'category' | 'source') {
  const ids = new Set(accountsIn(d, space).map((a) => a.id));
  const map = new Map<string, number>();
  const add = (k: string, v: number) => map.set(k, (map.get(k) || 0) + v);
  for (const t of realized(d)) {
    if (!inRange(t.date, range) || !ids.has(t.account_id)) continue;
    if (t.kind === kind) add(by === 'category' ? t.category || 'Sans catégorie' : d.income_sources.find((s) => s.id === t.source_id)?.name || 'Sans source', t.amount);
    if (kind === 'expense' && by === 'category' && t.fee) add('Frais financiers', t.fee);
  }
  return [...map].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

export function firstDate(d: Data, fallback: string) {
  const dates = [...d.accounts.map((a) => a.initial_date), ...realized(d).map((t) => t.date)].sort();
  return dates[0] || fallback;
}

/** Série mensuelle depuis le lancement (ou les `max` derniers mois). */
export function monthly(d: Data, space: SpaceView, now: string, max = 12) {
  const start = parse(firstDate(d, now)), end = parse(now);
  const count = Math.max(1, Math.min(max, (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1));
  return Array.from({ length: count }, (_, i) => {
    const first = new Date(end.getFullYear(), end.getMonth() - (count - 1 - i), 1);
    const r = { from: iso(first), to: iso(new Date(first.getFullYear(), first.getMonth() + 1, 0)) };
    const f = flows(d, r, space), p = position(d, space, r.to);
    return { month: r.from.slice(0, 7), income: f.income, expense: f.expense, netSaved: f.netSaved, assets: p.assets, netWorth: p.netWorth, savings: p.savings };
  });
}

export function budgetUsage(d: Data, b: Budget, now: string) {
  const range = periodRange(b.period === 'day' ? 'today' : b.period, now);
  const space = b.space || 'all';
  const used = b.category ? breakdown(d, range, space, 'expense', 'category').find((x) => x.name === b.category)?.value || 0 : flows(d, range, space).expense;
  const percent = b.amount > 0 ? (used / b.amount) * 100 : 0;
  const reached = String(b.thresholds || '50,75,90,100').split(',').map(Number).filter((t) => t > 0 && percent >= t);
  return { used, remaining: b.amount - used, percent, alert: reached.length ? Math.max(...reached) : null };
}

/** Échéances d'une opération récurrente dans un intervalle. */
export function occurrences(r: Recurring, range: Range): string[] {
  if (!r.active) return [];
  const out: string[] = [], start = parse(r.start_date);
  const stop = r.end_date && r.end_date < range.to ? r.end_date : range.to;
  for (let i = 0; i < 20000; i++) {
    let d: Date;
    const months = { monthly: 1, quarterly: 3, yearly: 12 }[r.frequency as 'monthly'];
    if (months) {
      const m = start.getMonth() + months * i;
      const last = new Date(start.getFullYear(), m + 1, 0).getDate(); // 31 janvier -> fin février
      d = new Date(start.getFullYear(), m, Math.min(start.getDate(), last));
    } else {
      const step = r.frequency === 'daily' ? 1 : r.frequency === 'weekly' ? 7 : Math.max(1, r.interval_days || 1);
      d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + step * i);
    }
    const s = iso(d);
    if (s > stop) break;
    if (s >= range.from) out.push(s);
  }
  return out;
}

export type Due = { date: string; label: string; amount: number; type: 'income' | 'expense' | 'debt' | 'goal'; recurring?: Recurring };

/** Tout ce qui est prévu et pas encore réalisé. */
export function upcoming(d: Data, range: Range): Due[] {
  const done = new Set(live(d).filter((t) => t.recurring_id).map((t) => `${t.recurring_id}|${t.date}`));
  const out: Due[] = [];
  for (const r of d.recurring_operations) for (const date of occurrences(r, range)) if (!done.has(`${r.id}|${date}`)) out.push({ date, label: r.name, amount: r.amount, type: r.kind, recurring: r });
  for (const t of live(d)) if (t.status === 'planned' && inRange(t.date, range)) out.push({ date: t.date, label: t.description || t.category || 'Opération prévue', amount: t.amount, type: t.kind === 'income' ? 'income' : 'expense' });
  for (const x of d.debts) { const rest = debtRemaining(d, x); if (rest > 0 && x.due_date && inRange(x.due_date, range)) out.push({ date: x.due_date, label: `${x.direction === 'i_owe' ? 'Dette' : 'Créance'} : ${x.person}`, amount: rest, type: 'debt' }); }
  for (const g of d.savings_goals) if (g.deadline && inRange(g.deadline, range)) out.push({ date: g.deadline, label: `Objectif : ${g.name}`, amount: g.target, type: 'goal' });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export function alerts(d: Data, now: string): { level: 'warn' | 'danger' | 'info'; text: string }[] {
  const out: { level: 'warn' | 'danger' | 'info'; text: string }[] = [];
  for (const b of d.budgets) { const u = budgetUsage(d, b, now); if (u.alert) out.push({ level: u.percent >= 100 ? 'danger' : 'warn', text: `Budget « ${b.name} » consommé à ${Math.round(u.percent)} %` }); }
  for (const a of d.accounts) if (!a.archived) { const v = balance(d, a.id, now); if (v < 0) out.push({ level: 'danger', text: `Solde négatif sur ${a.name}` }); else if (a.low_balance > 0 && v < a.low_balance) out.push({ level: 'warn', text: `Solde faible sur ${a.name}` }); }
  const n = parse(now), soon = iso(new Date(n.getFullYear(), n.getMonth(), n.getDate() + 7));
  for (const u of upcoming(d, { from: '0000-01-01', to: soon })) if (u.date >= iso(new Date(n.getFullYear(), n.getMonth() - 1, n.getDate()))) out.push({ level: u.date < now ? 'danger' : 'info', text: `${u.date < now ? 'En retard' : 'Échéance proche'} : ${u.label} (${u.date.split('-').reverse().join('/')})` });
  for (const g of d.savings_goals) if (g.target > 0 && goalSaved(d, g.id) >= g.target) out.push({ level: 'info', text: `Objectif atteint : ${g.name}` });
  const exp = realized(d).filter((t) => t.kind === 'expense');
  if (exp.length >= 10) { const avg = sum(exp, (t) => t.amount) / exp.length; for (const t of exp.filter((t) => t.date.slice(0, 7) === now.slice(0, 7) && t.amount > avg * 3)) out.push({ level: 'warn', text: `Dépense inhabituelle : ${t.description || t.category} (${t.date.split('-').reverse().join('/')})` }); }
  const last = periodRange('lastMonth', now);
  if (d.accounts.length && firstDate(d, now) <= last.to && !d.monthly_closings.some((c) => c.month === last.from.slice(0, 7))) out.push({ level: 'info', text: `Pensez à clôturer le mois ${last.from.slice(5, 7)}/${last.from.slice(0, 4)}` });
  return out;
}

export function closingSnapshot(d: Data, month: string) {
  const [y, m] = month.split('-').map(Number);
  const range = { from: `${month}-01`, to: iso(new Date(y, m, 0)) };
  const before = iso(new Date(y, m - 1, 0));
  const open = position(d, 'all', before), close = position(d, 'all', range.to), f = flows(d, range);
  return {
    opening_net_worth: open.netWorth, closing_net_worth: close.netWorth, variation: close.netWorth - open.netWorth,
    income: f.income, expense: f.expense, fees: f.fees, transfers: f.transfers, saved: f.saved, withdrawn: f.withdrawn,
    debts: close.debts, receivables: close.receivables,
    // un compte ouvert pendant le mois apporte son solde initial
    new_capital: sum(d.accounts.filter((a) => a.initial_date >= range.from && a.initial_date <= range.to), (a) => a.initial_balance),
    accounts: d.accounts.map((a) => ({ name: a.name, opening: balance(d, a.id, before), closing: balance(d, a.id, range.to) })),
  };
}
