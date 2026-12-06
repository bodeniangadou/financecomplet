const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
// espaces normales : les polices PDF ne gèrent pas l'espace fine insécable
export const money = (n: number, currency = 'FCFA') => `${nf.format(n).replace(/[  ]/g, ' ')} ${currency}`;
export const pct = (n: number | null) => (n === null ? '—' : `${n > 0 ? '+' : ''}${n.toFixed(1).replace('.', ',')} %`);
export const dateFr = (d?: string | null) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '—');
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
