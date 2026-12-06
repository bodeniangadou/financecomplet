'use client';
import { useState } from 'react';
import { Card, Empty, Grid, PageHeader, Select, Stat } from '../ui';
import { Donut, Series } from '../charts';
import { useStore } from '@/lib/store';
import { accountsIn, balance, breakdown, firstDate, flows, monthly, position, variation, type SpaceView } from '@/lib/finance';
import { PERIODS, periodRange, previousRange, type PeriodKey, type Range } from '@/lib/periods';
import { money, pct } from '@/lib/format';

const SPACE_OPTS: [string, string][] = [['all', 'Tous'], ['personal', 'Personnel'], ['activity', 'Activités']];
const yearly = (rows: ReturnType<typeof monthly>) => [...new Set(rows.map((r) => r.month.slice(0, 4)))].map((year) => {
  const list = rows.filter((r) => r.month.startsWith(year));
  return { year, income: list.reduce((s, r) => s + r.income, 0), expense: list.reduce((s, r) => s + r.expense, 0), netWorth: list[list.length - 1].netWorth };
});

function DateRange({ value, onChange, label }: { value: Range; onChange: (r: Range) => void; label: string }) {
  return <div className="text-sm"><p className="font-medium">{label}</p><div className="mt-1 flex gap-2">{(['from', 'to'] as const).map((k) => <input key={k} aria-label={`${label} ${k}`} type="date" className="field" value={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.value })} />)}</div></div>;
}

export function Analytics({ focus }: { focus?: 'incomes' | 'expenses' | 'patrimony' }) {
  const { data, now, prefs } = useStore();
  const [space, setSpace] = useState<SpaceView>('all');
  const [period, setPeriod] = useState<PeriodKey>('year');
  const [a, setA] = useState<Range>(periodRange('lastMonth', now));
  const [b, setB] = useState<Range>(periodRange('month', now));
  const range = periodRange(period, now);
  const f = flows(data, range, space), p = position(data, space), all = flows(data, periodRange('all', now), space);
  const series = monthly(data, space, now, 1200);
  const months = Math.max(1, series.length);
  const m = (v: number) => money(v, prefs.currency);
  const best = (k: 'income' | 'expense' | 'net') => {
    const val = (r: (typeof series)[number]) => (k === 'net' ? r.income - r.expense : r[k]);
    const top = [...series].sort((x, y) => val(y) - val(x))[0];
    return top && val(top) > 0 ? `${top.month.slice(5)}/${top.month.slice(0, 4)}` : '—';
  };
  const cur = flows(data, range, space), prevR = previousRange(period, range);
  const fa = flows(data, a, space), fb = flows(data, b, space);
  const pa = position(data, space, a.to || now), pb = position(data, space, b.to || now);
  const rows: [string, number, number][] = [['Revenus', fa.income, fb.income], ['Dépenses', fa.expense, fb.expense], ['Résultat net', fa.net, fb.net], ['Épargne nette', fa.netSaved, fb.netSaved], ['Patrimoine net (fin)', pa.netWorth, pb.netWorth]];
  const title = { incomes: 'Analyse des revenus', expenses: 'Analyse des dépenses', patrimony: 'Analyse du patrimoine' }[focus!] || 'Statistiques et analyses';
  const kind = focus === 'incomes' ? 'income' : 'expense';

  return (<>
    <PageHeader title={title} sub={`Depuis le ${firstDate(data, now).split('-').reverse().join('/')}`}>
      <Select label="Espace" value={space} onChange={(v) => setSpace(v as SpaceView)} options={SPACE_OPTS} />
      <Select label="Période" value={period} onChange={(v) => setPeriod(v as PeriodKey)} options={Object.entries(PERIODS).filter(([k]) => k !== 'custom')} />
    </PageHeader>

    {(focus === 'incomes' || focus === 'expenses') && (<>
      <Grid>
        {([['Du jour', 'today'], ['Du mois', 'month'], ['De l’année', 'year'], ['Depuis le lancement', 'all']] as [string, PeriodKey][]).map(([l, k]) => <Stat key={k} label={l} value={flows(data, periodRange(k, now), space)[kind]} />)}
      </Grid>
      <Card title="Évolution mensuelle"><Series data={series.slice(-24)} series={[{ key: kind, label: kind === 'income' ? 'Revenus' : 'Dépenses' }]} /></Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Par catégorie"><Donut data={breakdown(data, range, space, kind, 'category')} /></Card>
        <Card title={kind === 'income' ? 'Par source' : 'Par activité associée'}><Donut data={breakdown(data, range, space, kind, 'source')} /></Card>
      </div>
      <Card title={kind === 'income' ? 'Meilleurs mois' : 'Mois les plus dépensiers'}>
        {series.every((r) => !r[kind]) ? <Empty text="Pas encore de données." /> : <ol className="text-sm">{[...series].sort((x, y) => y[kind] - x[kind]).slice(0, 5).filter((r) => r[kind]).map((r) => <li key={r.month} className="flex justify-between py-1"><span>{r.month.slice(5)}/{r.month.slice(0, 4)}</span><span className="num">{m(r[kind])}</span></li>)}</ol>}
      </Card>
    </>)}

    {focus === 'patrimony' && (<>
      <Grid><Stat hero label="Patrimoine net" value={p.netWorth} /><Stat label="Patrimoine actuel (actifs)" value={p.assets} /><Stat label="Capital initial" value={p.initialCapital} /><Stat label="Variation depuis le début" value={p.netWorth - p.initialCapital} /><Stat label="Entrées cumulées" value={all.income} /><Stat label="Sorties cumulées" value={all.expense} /></Grid>
      <Card title="Évolution mensuelle"><Series area data={series.slice(-36)} series={[{ key: 'netWorth', label: 'Patrimoine net' }, { key: 'assets', label: 'Actifs' }]} /></Card>
      <Card title="Évolution annuelle"><Series data={yearly(series).map((y) => ({ month: `${y.year}-12`, netWorth: y.netWorth }))} series={[{ key: 'netWorth', label: 'Patrimoine net en fin d’année' }]} /></Card>
      <Card title="Répartition des actifs"><Donut data={accountsIn(data, space).map((x) => ({ name: x.name, value: balance(data, x.id) }))} /></Card>
    </>)}

    {!focus && (<>
      <Card title="Analyse automatique" >
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Patrimoine net actuel : <b>{m(p.netWorth)}</b>, dont {m(p.available)} disponibles.</li>
          <li>Sur la période : {m(cur.income)} de revenus, {m(cur.expense)} de dépenses, soit un résultat net de <b>{m(cur.net)}</b>{cur.net < 0 ? ' : la situation se dégrade.' : cur.net > 0 ? ' : la situation s’améliore.' : '.'}</li>
          {prevR && <li>Dépenses par rapport à la période précédente : {pct(variation(cur.expense, flows(data, prevR, space).expense))}.</li>}
          {breakdown(data, range, space, 'expense', 'category')[0] && <li>Premier poste de dépense : {breakdown(data, range, space, 'expense', 'category')[0].name} ({m(breakdown(data, range, space, 'expense', 'category')[0].value)}).</li>}
        </ul>
        <p className="mt-2 text-xs text-slate-500">Règles de calcul appliquées à vos seules données. Aucune intelligence artificielle n’est connectée.</p>
      </Card>
      <Grid>
        <Stat label="Revenus depuis le lancement" value={all.income} /><Stat label="Dépenses depuis le lancement" value={all.expense} />
        <Stat label="Épargne constituée" value={all.saved} /><Stat label="Transferts internes" value={all.transfers} />
        <Stat label="Variation du patrimoine" value={p.netWorth - p.initialCapital} /><Stat label="Capacité d’épargne mensuelle" value={Math.round(all.net / months)} hint="Résultat net moyen" />
        <Stat label="Taux d’épargne" value={all.savingsRate === null ? '—' : `${all.savingsRate.toFixed(1).replace('.', ',')} %`} /><Stat label="Meilleur mois (flux net)" value={best('net')} />
      </Grid>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Catégories les plus coûteuses"><Donut data={breakdown(data, range, space, 'expense', 'category')} /></Card>
        <Card title="Sources de revenus principales"><Donut data={breakdown(data, range, space, 'income', 'source')} /></Card>
      </div>
      <Card title="Comparaison annuelle"><Series data={yearly(series).map((y) => ({ month: `${y.year}-12`, income: y.income, expense: y.expense }))} series={[{ key: 'income', label: 'Revenus' }, { key: 'expense', label: 'Dépenses' }]} /></Card>
    </>)}

    <Card title="Comparer deux périodes (mois, trimestre, année ou libre)">
      <div className="grid gap-3 sm:grid-cols-2"><DateRange label="Période A" value={a} onChange={setA} /><DateRange label="Période B" value={b} onChange={setB} /></div>
      <div className="mt-3 overflow-x-auto"><table className="num w-full text-sm"><thead className="text-left text-slate-500"><tr><th>Indicateur</th><th>A</th><th>B</th><th>Écart</th><th>%</th></tr></thead>
        <tbody>{rows.map(([l, x, y]) => <tr key={l} className="border-t border-slate-100"><td className="py-2">{l}</td><td>{m(x)}</td><td>{m(y)}</td><td>{m(y - x)}</td><td>{pct(variation(y, x))}</td></tr>)}</tbody></table></div>
    </Card>
  </>);
}

export function useCapital() {
  const { data, now } = useStore();
  const done = data.transactions.filter((t) => !t.deleted_at && t.status === 'realized');
  const total = (k: string) => done.filter((t) => t.kind === k).reduce((s, t) => s + t.amount, 0);
  return { p: position(data), all: flows(data, periodRange('all', now)), total };
}
