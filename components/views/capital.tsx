'use client';
import { useState } from 'react';
import { Card, Grid, PageHeader, Stat } from '../ui';
import { Series } from '../charts';
import { TransactionList } from '../transactions';
import { useCapital } from './analytics';
import { useStore } from '@/lib/store';
import { firstDate, monthly, position, variation } from '@/lib/finance';
import { dateFr, money, pct } from '@/lib/format';

export function Capital() {
  const { data, now, prefs } = useStore();
  const { p, all, total } = useCapital();
  const [d1, setD1] = useState('');
  const [d2, setD2] = useState('');
  const start = firstDate(data, now), a = d1 || start, b = d2 || now;
  const x = position(data, 'all', a), y = position(data, 'all', b), m = (v: number) => money(v, prefs.currency);
  const rows: [string, number, number][] = [['Actifs financiers', x.assets, y.assets], ['Créances', x.receivables, y.receivables], ['Dettes', x.debts, y.debts], ['Patrimoine net', x.netWorth, y.netWorth]];
  return (<>
    <PageHeader title="Capital et patrimoine" sub={`Date de départ : ${dateFr(start)}. Le capital initial est la somme des soldes initiaux de vos comptes.`} />
    <Grid>
      <Stat hero label="Patrimoine net" value={p.netWorth} /><Stat label="Capital actuel (actifs)" value={p.assets} /><Stat label="Capital initial" value={p.initialCapital} /><Stat label="Disponible" value={p.available} />
      <Stat label="Capital protégé" value={p.protectedCapital} /><Stat label="Épargne totale" value={p.savings} /><Stat label="Total des revenus" value={all.income} /><Stat label="Total des dépenses" value={all.expense} />
      <Stat label="Transferts internes" value={all.transfers} /><Stat label="Apports de capital" value={total('capital_in')} /><Stat label="Retraits de capital" value={total('capital_out')} /><Stat label="Dettes restantes" value={p.debts} />
      <Stat label="Créances" value={p.receivables} />
    </Grid>
    <Card title="Évolution historique"><Series area data={monthly(data, 'all', now, 60)} series={[{ key: 'netWorth', label: 'Patrimoine net' }, { key: 'assets', label: 'Capital' }]} /></Card>
    <Card title="Comparer entre deux dates">
      <div className="flex flex-wrap gap-2"><input aria-label="Première date" type="date" className="field !w-auto" value={a} onChange={(e) => setD1(e.target.value)} /><input aria-label="Seconde date" type="date" className="field !w-auto" value={b} onChange={(e) => setD2(e.target.value)} /></div>
      <div className="mt-3 overflow-x-auto"><table className="num w-full text-sm"><thead className="text-left text-slate-500"><tr><th>Poste</th><th>{dateFr(a)}</th><th>{dateFr(b)}</th><th>Variation</th></tr></thead>
        <tbody>{rows.map(([l, u, v]) => <tr key={l} className="border-t border-slate-100"><td className="py-2">{l}</td><td>{m(u)}</td><td>{m(v)}</td><td>{m(v - u)} ({pct(variation(v, u))})</td></tr>)}</tbody></table></div>
    </Card>
    <TransactionList kinds={['capital_in', 'capital_out', 'adjustment']} add={['capital_in', 'capital_out']} title="Apports, retraits et ajustements" storageKey="capital" />
  </>);
}
