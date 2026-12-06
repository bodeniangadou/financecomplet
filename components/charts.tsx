'use client';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Empty } from './ui';
import { money } from '@/lib/format';
import { useStore } from '@/lib/store';

export const COLORS = ['#047857', '#10b981', '#0f172a', '#6ee7b7', '#64748b', '#065f46', '#a7f3d0', '#cbd5e1'];
const compact = (v: number) => new Intl.NumberFormat('fr-FR', { notation: 'compact' }).format(v);
type Serie = { key: string; label: string };

export function Series({ data, series, area }: { data: object[]; series: Serie[]; area?: boolean }) {
  const { prefs } = useStore();
  if (!data.length) return <Empty text="Pas encore de données." />;
  const Chart = area ? AreaChart : BarChart;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <Chart data={data} margin={{ left: -10, right: 4 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="month" fontSize={11} tickFormatter={(m: string) => `${m.slice(5)}/${m.slice(2, 4)}`} />
        <YAxis fontSize={11} tickFormatter={compact} />
        <Tooltip formatter={(v) => money(Number(v), prefs.currency)} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {series.map((s, i) => area
          ? <Area key={s.key} dataKey={s.key} name={s.label} stroke={COLORS[i]} fill={COLORS[i]} fillOpacity={0.12} strokeWidth={2} isAnimationActive={false} />
          : <Bar key={s.key} dataKey={s.key} name={s.label} fill={COLORS[i]} radius={[4, 4, 0, 0]} isAnimationActive={false} />)}
      </Chart>
    </ResponsiveContainer>
  );
}

export function Donut({ data }: { data: { name: string; value: number }[] }) {
  const { prefs } = useStore();
  const positive = data.filter((d) => d.value > 0);
  if (!positive.length) return <Empty text="Rien à répartir sur cette période." />;
  const rest = positive.slice(7).reduce((s, x) => s + x.value, 0);
  const shown = rest ? [...positive.slice(0, 7), { name: 'Autres', value: rest }] : positive;
  const total = positive.reduce((s, x) => s + x.value, 0);
  return (
    <div className="grid items-center gap-3 sm:grid-cols-2">
      <ResponsiveContainer width="100%" height={180}>
        <PieChart><Pie data={shown} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} isAnimationActive={false}>{shown.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}</Pie><Tooltip formatter={(v) => money(Number(v), prefs.currency)} /></PieChart>
      </ResponsiveContainer>
      <ul className="space-y-1 text-sm">{shown.map((x, i) => <li key={x.name} className="flex justify-between gap-2"><span className="flex items-center gap-2 truncate"><i className="size-2.5 shrink-0 rounded-full" style={{ background: COLORS[i] }} />{x.name}</span><span className="num text-slate-500">{Math.round((x.value / total) * 100)} %</span></li>)}</ul>
    </div>
  );
}
