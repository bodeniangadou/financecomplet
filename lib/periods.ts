import { iso, parse } from './format';

export type Range = { from: string; to: string };
export const PERIODS = {
  today: "Aujourd'hui", yesterday: 'Hier', week: 'Cette semaine', lastWeek: 'Semaine précédente', month: 'Ce mois', lastMonth: 'Mois précédent',
  m3: '3 derniers mois', m6: '6 derniers mois', year: 'Cette année', lastYear: 'Année précédente', all: 'Toutes les périodes', custom: 'Dates personnalisées',
} as const;
export type PeriodKey = keyof typeof PERIODS;

export function periodRange(key: PeriodKey, now: string, custom?: Partial<Range>): Range {
  const n = parse(now), y = n.getFullYear(), m = n.getMonth(), d = n.getDate();
  const r = (a: Date, b: Date) => ({ from: iso(a), to: iso(b) });
  const monday = d - ((n.getDay() + 6) % 7);
  switch (key) {
    case 'today': return r(n, n);
    case 'yesterday': return r(new Date(y, m, d - 1), new Date(y, m, d - 1));
    case 'week': return r(new Date(y, m, monday), new Date(y, m, monday + 6));
    case 'lastWeek': return r(new Date(y, m, monday - 7), new Date(y, m, monday - 1));
    case 'month': return r(new Date(y, m, 1), new Date(y, m + 1, 0));
    case 'lastMonth': return r(new Date(y, m - 1, 1), new Date(y, m, 0));
    case 'm3': return r(new Date(y, m - 2, 1), new Date(y, m + 1, 0));
    case 'm6': return r(new Date(y, m - 5, 1), new Date(y, m + 1, 0));
    case 'year': return r(new Date(y, 0, 1), new Date(y, 11, 31));
    case 'lastYear': return r(new Date(y - 1, 0, 1), new Date(y - 1, 11, 31));
    case 'custom': return { from: custom?.from || '0000-01-01', to: custom?.to || '9999-12-31' };
    default: return { from: '0000-01-01', to: '9999-12-31' };
  }
}

/** Période précédente de même nature (mois contre mois, année contre année…). */
export function previousRange(key: PeriodKey, range: Range): Range | null {
  if (key === 'all' || range.from.startsWith('0000') || range.to.startsWith('9999')) return null;
  const a = parse(range.from), b = parse(range.to);
  const months = ({ month: 1, lastMonth: 1, m3: 3, m6: 6, year: 12, lastYear: 12 } as Record<string, number>)[key];
  if (months) return { from: iso(new Date(a.getFullYear(), a.getMonth() - months, 1)), to: iso(new Date(a.getFullYear(), a.getMonth(), 0)) };
  const days = Math.round((b.getTime() - a.getTime()) / 86400000) + 1;
  return { from: iso(new Date(a.getFullYear(), a.getMonth(), a.getDate() - days)), to: iso(new Date(a.getFullYear(), a.getMonth(), a.getDate() - 1)) };
}
