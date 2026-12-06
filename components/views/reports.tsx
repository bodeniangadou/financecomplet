'use client';
import { useEffect, useState } from 'react';
import { FileSpreadsheet, FileText, FileDown, Printer } from 'lucide-react';
import { Button, Card, Empty, Grid, PageHeader, Select, Stat } from '../ui';
import { TransactionList } from '../transactions';
import { useStore, type Log } from '@/lib/store';
import { accountsIn, breakdown, closingSnapshot, flows, position, firstDate, type SpaceView } from '@/lib/finance';
import { PERIODS, periodRange, type PeriodKey } from '@/lib/periods';
import { applyFilters, defaultFilters } from '@/lib/filters';
import { KINDS, type TxKind } from '@/lib/types';
import { dateFr, iso, money } from '@/lib/format';
import { download, toCsv, toPdf, toXlsx, type Report } from '@/lib/export';
import { makeBackup } from '@/lib/backup';

const TYPES: Record<string, { label: string; kinds?: TxKind[] }> = {
  consolidated: { label: 'Rapport consolidé' }, patrimony: { label: 'Rapport de patrimoine' }, incomes: { label: 'Rapport des revenus', kinds: ['income'] },
  expenses: { label: 'Rapport des dépenses', kinds: ['expense'] }, savings: { label: "Rapport d'épargne", kinds: ['transfer'] }, debts: { label: 'Rapport des dettes', kinds: ['loan_in', 'loan_out', 'repay_in', 'repay_out'] },
};

export function Reports({ preset = 'month', title = 'Centre de rapports' }: { preset?: PeriodKey; title?: string }) {
  const { data, now, prefs } = useStore();
  const [type, setType] = useState('consolidated');
  const [period, setPeriod] = useState<PeriodKey>(preset);
  const [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [space, setSpace] = useState<SpaceView>('all');
  const [account, setAccount] = useState(''), [category, setCategory] = useState(''), [kind, setKind] = useState(''), [source, setSource] = useState('');
  const [busy, setBusy] = useState(false);
  const range = periodRange(period, now, { from, to });
  const ids = new Set(accountsIn(data, space).map((a) => a.id));
  const base = data.transactions.filter((t) => !t.deleted_at && (ids.has(t.account_id) || ids.has(t.to_account_id || '')) && (!TYPES[type].kinds || TYPES[type].kinds!.includes(t.kind)));
  const list = applyFilters(data, base, { ...defaultFilters, period, from, to, account, category, kind, source, dir: 'asc' }, now);
  const filtered = Boolean(account || category || kind || source || TYPES[type].kinds);
  const f = flows(data, range, space), p = position(data, space, range.to < now ? range.to : now);
  const sumOf = (k: TxKind) => list.filter((t) => t.kind === k && t.status === 'realized').reduce((s, t) => s + t.amount, 0);
  // avec des filtres, les totaux portent exactement sur les lignes affichées
  const summary: [string, number][] = filtered
    ? [...new Set(list.map((t) => t.kind))].map((k) => [`Total ${KINDS[k]}`, sumOf(k)])
    : [['Revenus', f.income], ['Dépenses (frais inclus)', f.expense], ['Résultat net', f.net], ['Épargne nette', f.netSaved], ['Actifs financiers', p.assets], ['Créances', p.receivables], ['Dettes', p.debts], ['Patrimoine net', p.netWorth]];
  const periodLabel = period === 'all' ? `Depuis le ${dateFr(firstDate(data, now))}` : `${PERIODS[period]} (${dateFr(range.from.startsWith('0000') ? '' : range.from)} au ${dateFr(range.to.startsWith('9999') ? '' : range.to)})`;
  const byCat = new Map<string, number>();
  list.filter((t) => t.kind === 'expense' && t.status === 'realized').forEach((t) => byCat.set(t.category || 'Sans catégorie', (byCat.get(t.category || 'Sans catégorie') || 0) + t.amount));
  const report: Report = { title: TYPES[type].label, period: periodLabel, currency: prefs.currency, summary, transactions: list, chart: filtered ? [...byCat].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value) : breakdown(data, range, space, 'expense', 'category') };
  const run = async (fmt: 'pdf' | 'xlsx' | 'csv') => {
    setBusy(true);
    try {
      const name = `my-finance-${type}-${now}.${fmt}`;
      if (fmt === 'pdf') download(name, await toPdf(data, report), 'application/pdf');
      else if (fmt === 'xlsx') download(name, await toXlsx(data, report), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      else download(name, toCsv(data, list), 'text/csv;charset=utf-8');
    } catch (e) { alert('Export impossible : ' + (e as Error).message); }
    setBusy(false);
  };
  const opts = (list: [string, string][]): [string, string][] => [['', 'Tous'], ...list];
  return (<>
    <PageHeader title={title}>
      <Button disabled={busy} onClick={() => run('pdf')}><FileText size={16} />PDF</Button>
      <Button disabled={busy} variant="outline" onClick={() => run('xlsx')}><FileSpreadsheet size={16} />Excel</Button>
      <Button disabled={busy} variant="outline" onClick={() => run('csv')}><FileDown size={16} />CSV</Button>
      <Button variant="ghost" onClick={() => print()}><Printer size={16} />Imprimer</Button>
    </PageHeader>
    <Card>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Select label="Rapport" value={type} onChange={setType} options={Object.entries(TYPES).map(([k, v]) => [k, v.label])} />
        <Select label="Période" value={period} onChange={(v) => setPeriod(v as PeriodKey)} options={Object.entries(PERIODS)} />
        <Select label="Espace" value={space} onChange={(v) => setSpace(v as SpaceView)} options={[['all', 'Tous'], ['personal', 'Personnel'], ['activity', 'Activités']]} />
        <Select label="Compte" value={account} onChange={setAccount} options={opts(data.accounts.map((a) => [a.id, a.name]))} />
        <Select label="Catégorie" value={category} onChange={setCategory} options={opts(data.transaction_categories.map((c) => [c.name, c.name]))} />
        <Select label="Type d'opération" value={kind} onChange={setKind} options={opts(Object.entries(KINDS))} />
        <Select label="Source de revenu" value={source} onChange={setSource} options={opts(data.income_sources.map((s) => [s.id, s.name]))} />
        {period === 'custom' && <><label className="text-xs">Du<input type="date" className="field mt-1" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label className="text-xs">Au<input type="date" className="field mt-1" value={to} onChange={(e) => setTo(e.target.value)} /></label></>}
      </div>
      <p className="mt-3 text-sm text-slate-500">{report.title} · {periodLabel} · {list.length} opération(s)</p>
    </Card>
    {summary.length ? <Grid>{summary.map(([l, v]) => <Stat key={l} label={l} value={v} />)}</Grid> : <Card><Empty text="Aucune donnée pour ces critères." /></Card>}
  </>);
}

export function Closings() {
  const { data, save, now, prefs } = useStore();
  const lastMonth = periodRange('lastMonth', now).from.slice(0, 7);
  const [month, setMonth] = useState(lastMonth);
  const closed = data.monthly_closings.find((c) => c.month === month);
  const s = (closed?.snapshot ?? closingSnapshot(data, month)) as ReturnType<typeof closingSnapshot>;
  const m = (v: number) => money(v, prefs.currency);
  const lines: [string, number][] = [['Patrimoine d’ouverture', s.opening_net_worth], ['Revenus', s.income], ['Dépenses (frais inclus)', s.expense], ['dont frais', s.fees], ['Transferts internes', s.transfers], ['Versements d’épargne', s.saved], ['Retraits d’épargne', s.withdrawn], ['Soldes initiaux ouverts ce mois', s.new_capital], ['Dettes', s.debts], ['Créances', s.receivables], ['Patrimoine de clôture', s.closing_net_worth], ['Variation', s.variation]];
  const past = [...data.monthly_closings].sort((a, b) => b.month.localeCompare(a.month));
  return (<>
    <PageHeader title="Clôtures mensuelles" sub="Une clôture est une photographie : elle n'est jamais écrasée.">
      <input aria-label="Mois" type="month" className="field !w-auto" value={month} max={now.slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} />
      <Button disabled={!!closed || month >= now.slice(0, 7)} onClick={() => save('monthly_closings', { id: crypto.randomUUID(), month, snapshot: closingSnapshot(data, month) })}>{closed ? 'Mois clôturé ✓' : 'Clôturer ce mois'}</Button>
    </PageHeader>
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title={closed ? 'Bilan enregistré' : 'Aperçu (non clôturé)'}><dl className="text-sm">{lines.map(([l, v]) => <div key={l} className="flex justify-between border-b border-slate-100 py-1.5"><dt>{l}</dt><dd className="num font-medium">{m(v)}</dd></div>)}</dl></Card>
      <Card title="Soldes par compte"><table className="num w-full text-sm"><thead className="text-left text-slate-500"><tr><th>Compte</th><th>Ouverture</th><th>Clôture</th></tr></thead><tbody>{s.accounts.map((a) => <tr key={a.name} className="border-t border-slate-100"><td className="py-1.5">{a.name}</td><td>{m(a.opening)}</td><td>{m(a.closing)}</td></tr>)}</tbody></table></Card>
    </div>
    <Card title="Comparer les clôtures">{!past.length ? <Empty text="Aucune clôture enregistrée." /> : <div className="overflow-x-auto"><table className="num w-full text-sm"><thead className="text-left text-slate-500"><tr><th>Mois</th><th>Revenus</th><th>Dépenses</th><th>Patrimoine</th><th>Variation</th></tr></thead><tbody>{past.map((c) => { const x = c.snapshot as typeof s; return <tr key={c.id} className="cursor-pointer border-t border-slate-100 hover:bg-emerald-50" onClick={() => setMonth(c.month)}><td className="py-2">{c.month}</td><td>{m(x.income)}</td><td>{m(x.expense)}</td><td>{m(x.closing_net_worth)}</td><td>{m(x.variation)}</td></tr>; })}</tbody></table></div>}</Card>
  </>);
}

export function Exports() {
  const { data, now } = useStore();
  return (<>
    <Reports preset="all" title="Exports" />
    <Card title="Archive complète">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => download(`my-finance-historique-${now}.csv`, toCsv(data, data.transactions.filter((t) => !t.deleted_at)), 'text/csv;charset=utf-8')}>Historique complet (CSV)</Button>
        <Button variant="outline" onClick={async () => download(`my-finance-sauvegarde-${iso(new Date())}.json`, await makeBackup(data), 'application/json')}>Toutes les données (JSON)</Button>
      </div>
    </Card>
  </>);
}

export function HistoryView() {
  const { history, data } = useStore();
  const [logs, setLogs] = useState<Log[]>([]);
  const [error, setError] = useState('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { history().then(setLogs).catch((e) => setError(e.message)); }, [data]);
  const actions: Record<string, string> = { INSERT: 'Création', UPDATE: 'Modification', DELETE: 'Suppression' };
  return (<>
    <PageHeader title="Historique intégral" sub="Toutes les opérations depuis le lancement, y compris les supprimées." />
    <TransactionList title="Chronologie" storageKey="history" showDeleted />
    <Card title="Journal des modifications (500 dernières)">
      {error ? <p className="text-sm text-red-600">{error}</p> : !logs.length ? <Empty text="Aucune modification enregistrée." /> : <ul className="max-h-96 divide-y divide-slate-100 overflow-auto text-sm">{logs.map((l, i) => <li key={i} className="py-2"><details><summary>{new Date(l.at).toLocaleString('fr-FR')} · {actions[l.action]} · {l.table_name}</summary><pre className="mt-1 overflow-auto rounded bg-slate-50 p-2 text-xs">{JSON.stringify({ avant: l.old_data, après: l.new_data }, null, 2)}</pre></details></li>)}</ul>}
    </Card>
  </>);
}
