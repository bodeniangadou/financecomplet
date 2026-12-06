'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Button, Card, Empty, Grid, PageHeader, Progress, Select, Stat } from '../ui';
import { Donut, Series } from '../charts';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { download, toPdf, toXlsx, type Report } from '@/lib/export';
import { useStore } from '@/lib/store';
import { accountsIn, alerts, balance, breakdown, budgetUsage, flows, goalSaved, monthly, position, realized, upcoming, variation, type SpaceView } from '@/lib/finance';
import { PERIODS, periodRange, previousRange, type PeriodKey } from '@/lib/periods';
import { dateFr, iso, money, parse, pct } from '@/lib/format';
import { KINDS } from '@/lib/types';

const INDICATORS = ['Patrimoine net', 'Argent disponible', 'Revenus', 'Dépenses', 'Résultat net', 'Épargne', 'Dettes', 'Créances'] as const;
const Rows = ({ items }: { items: [string, string][] }) => items.length ? <ul className="divide-y divide-slate-100 text-sm">{items.map(([a, b], i) => <li key={i} className="flex justify-between gap-3 py-2"><span className="truncate">{a}</span><span className="num shrink-0 font-medium">{b}</span></li>)}</ul> : <Empty text="Rien pour le moment." />;

export function Dashboard({ space = 'all', title }: { space?: SpaceView; title: string }) {
  const { data, now, prefs, setPrefs } = useStore();
  const [period, setPeriod] = useState<PeriodKey>('month');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [busy, setBusy] = useState(false);
  const range = periodRange(period, now, custom), prevRange = previousRange(period, range);
  const p = position(data, space), f = flows(data, range, space), prev = prevRange && flows(data, prevRange, space);
  const vs = (a: number, b?: number) => (b === undefined ? undefined : `${pct(variation(a, b))} vs période précédente`);
  const m = (v: number) => money(v, prefs.currency);
  const values: Record<(typeof INDICATORS)[number], [number, string?]> = {
    'Patrimoine net': [p.netWorth, 'Actifs + créances − dettes'], 'Argent disponible': [p.available, 'Hors épargne et capital protégé'],
    'Revenus': [f.income, vs(f.income, prev?.income)], 'Dépenses': [f.expense, vs(f.expense, prev?.expense)], 'Résultat net': [f.net, `Taux d'épargne : ${f.savingsRate === null ? '—' : Math.round(f.savingsRate) + ' %'}`],
    'Épargne': [p.savings, `Net sur la période : ${m(f.netSaved)}`], 'Dettes': [p.debts], 'Créances': [p.receivables],
  };
  const series = monthly(data, space, now);
  const accounts = accountsIn(data, space).map((a) => ({ name: a.name, value: balance(data, a.id) })).sort((a, b) => b.value - a.value);
  const ids = new Set(accountsIn(data, space).map((a) => a.id));
  const tx = realized(data).filter((t) => ids.has(t.account_id) || ids.has(t.to_account_id || '')).sort((a, b) => b.date.localeCompare(a.date));
  const inPeriod = tx.filter((t) => t.date >= range.from && t.date <= range.to);
  const n = parse(now);
  const due = upcoming(data, { from: now, to: iso(new Date(n.getFullYear(), n.getMonth(), n.getDate() + 30)) }).slice(0, 5);

  const byType = (types: string[]) => accountsIn(data, space).filter((a) => types.includes(a.type)).reduce((t, a) => t + balance(data, a.id), 0);
  const parts: [string, number][] = [['Espèces', byType(['cash'])], ['Mobile Money', byType(['wave', 'orange', 'mobile'])], ['Banque', byType(['bank'])], ['Épargne', byType(['savings'])], ['Autres', byType(['custom'])]];
  const run = async (fmt: 'pdf' | 'xlsx') => {
    setBusy(true);
    try {
      const list = data.transactions.filter((t) => !t.deleted_at && t.date >= range.from && t.date <= range.to && (ids.has(t.account_id) || ids.has(t.to_account_id || ''))).sort((a, b) => a.date.localeCompare(b.date));
      const report: Report = { title, period: period === 'all' ? 'Depuis le lancement' : `${dateFr(range.from)} au ${dateFr(range.to)}`, currency: prefs.currency, transactions: list, chart: breakdown(data, range, space, 'expense', 'category'),
        summary: [['Total de tout mon argent', p.assets], ['Revenus', f.income], ['Dépenses (frais inclus)', f.expense], ['Résultat net', f.net], ['Épargne', p.savings], ['Dettes', p.debts], ['Créances', p.receivables], ['Patrimoine net', p.netWorth]] };
      if (fmt === 'pdf') download(`my-finance-${now}.pdf`, await toPdf(data, report), 'application/pdf');
      else download(`my-finance-${now}.xlsx`, await toXlsx(data, report), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    } catch (e) { alert('Export impossible : ' + (e as Error).message); }
    setBusy(false);
  };
  return (<>
    <PageHeader title={title} sub={`${prefs.name ? prefs.name + ' · ' : ''}${dateFr(now)}`}>
      <Button variant="outline" disabled={busy} onClick={() => run('pdf')}><FileText size={16} />PDF</Button>
      <Button variant="outline" disabled={busy} onClick={() => run('xlsx')}><FileSpreadsheet size={16} />Excel</Button>
    </PageHeader>
    <div className="flex flex-wrap items-end gap-2">
      <Select label="Période" value={period} onChange={(v) => setPeriod(v as PeriodKey)} options={Object.entries(PERIODS)} />
      {period === 'custom' && (['from', 'to'] as const).map((k) => <input key={k} aria-label={k === 'from' ? 'Du' : 'Au'} type="date" className="field !w-auto" value={custom[k]} onChange={(e) => setCustom({ ...custom, [k]: e.target.value })} />)}
    </div>
    {!data.accounts.length && <Card><Empty text="Commencez par créer vos comptes (Espèces, Wave, Orange Money, banque…) avec leur solde." action={<Link href="/accounts" className="rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white">Créer un compte</Link>} /></Card>}
    <Grid>
      <Stat big hero id="Total de tout mon argent" label="Total de tout mon argent" value={p.assets} hint={parts.filter(([, v]) => v !== 0).map(([l, v]) => `${l} ${m(v)}`).join(' · ') || 'Espèces, Mobile Money, banque et épargne réunis'} />
      {INDICATORS.map((i) => <Stat key={i} id={i} label={i} value={values[i][0]} hint={values[i][1]} />)}
    </Grid>
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Revenus et dépenses (par mois)"><Series data={series} series={[{ key: 'income', label: 'Revenus' }, { key: 'expense', label: 'Dépenses' }]} /></Card>
      <Card title="Évolution du patrimoine"><Series area data={series} series={[{ key: 'netWorth', label: 'Patrimoine net' }, { key: 'savings', label: 'Épargne' }]} /></Card>
      <Card title="Répartition des comptes"><Donut data={accounts} /></Card>
      <Card title="Répartition des dépenses"><Donut data={breakdown(data, range, space, 'expense', 'category')} /></Card>
      <Card title="Répartition des revenus"><Donut data={breakdown(data, range, space, 'income', 'category')} /></Card>
      <Card title="Principales sources de revenus"><Rows items={breakdown(data, range, space, 'income', 'source').slice(0, 5).map((x) => [x.name, m(x.value)])} /></Card>
      <Card title="Principales dépenses"><Rows items={inPeriod.filter((t) => t.kind === 'expense').sort((a, b) => b.amount - a.amount).slice(0, 5).map((t) => [t.description || t.category || 'Dépense', m(t.amount)])} /></Card>
      <Card title="Comptes les plus importants"><Rows items={accounts.slice(0, 5).map((a) => [a.name, m(a.value)])} /></Card>
      <Card title="Dernières opérations" action={<Link className="text-sm text-emerald-700" href="/transactions">Tout voir</Link>}><Rows items={tx.slice(0, 6).map((t) => [`${dateFr(t.date)} · ${t.description || t.category || KINDS[t.kind]}`, m(t.amount)])} /></Card>
      <Card title="Budgets en cours">{data.budgets.length ? data.budgets.map((b) => { const u = budgetUsage(data, b, now); return <div key={b.id} className="mb-3"><p className="mb-1 flex justify-between text-sm"><span>{b.name}</span><span className="num">{Math.round(u.percent)} %</span></p><Progress value={u.percent} /></div>; }) : <Empty text="Aucun budget." />}</Card>
      <Card title="Objectifs d'épargne">{data.savings_goals.length ? data.savings_goals.map((g) => { const v = goalSaved(data, g.id); return <div key={g.id} className="mb-3"><p className="mb-1 flex justify-between text-sm"><span>{g.name}</span><span className="num">{m(v)} / {m(g.target)}</span></p><Progress value={Math.min(99, (v / g.target) * 100)} /></div>; }) : <Empty text="Aucun objectif." />}</Card>
      <Card title="Échéances (30 jours) et alertes">
        <Rows items={due.map((d) => [`${dateFr(d.date)} · ${d.label}`, m(d.amount)])} />
        {!prefs.mutedAlerts && alerts(data, now).slice(0, 4).map((a, i) => <p key={i} className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{a.text}</p>)}
      </Card>
    </div>
  </>);
}
