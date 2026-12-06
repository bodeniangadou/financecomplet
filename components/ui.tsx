'use client';
// Composants de base, dans l'esprit shadcn/ui.
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createPortal } from 'react-dom';
import { Bell, Eye, EyeOff, Inbox, X } from 'lucide-react';
import { alerts } from '@/lib/finance';
import type { FormDef } from '@/lib/forms';
import { useStore } from '@/lib/store';
import { money } from '@/lib/format';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function Button({ variant = 'primary', className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'outline' | 'ghost' | 'danger' }) {
  const v = { primary: 'bg-emerald-700 text-white hover:bg-emerald-800', outline: 'border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50', ghost: 'text-emerald-700 hover:bg-emerald-50', danger: 'text-red-600 hover:bg-red-50' }[variant];
  return <button type="button" {...p} className={cx('inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50', v, className)} />;
}
export function Card({ title, action, children, className }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cx('fade min-w-0 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm sm:p-5', className)}>
      {(title || action) && <header className="mb-3 flex items-center justify-between gap-2"><h2 className="font-semibold">{title}</h2>{action}</header>}
      {children}
    </section>
  );
}
export function Stat({ label, value, hint, hero, big, id }: { label: string; value: number | string; hint?: React.ReactNode; hero?: boolean; big?: boolean; id?: string }) {
  const { prefs, setPrefs } = useStore();
  const hidden = !!id && prefs.masked.includes(id);
  const sub = hero ? 'text-emerald-100' : 'text-slate-500';
  return (
    <div className={cx('fade min-w-0 rounded-2xl border shadow-sm', big ? 'col-span-2 p-5 sm:p-7 xl:col-span-4' : 'p-4', hero ? 'border-emerald-800 bg-gradient-to-br from-emerald-900 to-emerald-600 text-white' : 'border-emerald-900/10 bg-white')}>
      <div className="flex items-start justify-between gap-2">
        <p className={cx('text-xs font-medium uppercase tracking-wide', sub)}>{label}</p>
        {id && <button type="button" aria-label={hidden ? `Afficher ${label}` : `Masquer ${label}`} onClick={() => setPrefs({ masked: hidden ? prefs.masked.filter((x) => x !== id) : [...prefs.masked, id] })} className={cx('-m-1 rounded p-1', sub)}>{hidden ? <EyeOff size={18} /> : <Eye size={18} />}</button>}
      </div>
      <p className={cx('num mt-1 break-words font-bold', big ? 'text-3xl sm:text-5xl' : 'text-lg sm:text-2xl')}>{hidden ? '• • • • •' : typeof value === 'number' ? money(value, prefs.currency) : value}</p>
      {hint && !hidden && <p className={cx('mt-1 text-xs', sub)}>{hint}</p>}
    </div>
  );
}
export const Grid = ({ children }: { children: React.ReactNode }) => <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{children}</div>;
export const Empty = ({ text, action }: { text: string; action?: React.ReactNode }) => (
  <div className="flex flex-col items-center gap-3 py-8 text-center text-sm text-slate-500"><Inbox className="text-emerald-600" size={32} /><p>{text}</p>{action}</div>
);
export const Progress = ({ value }: { value: number }) => (
  <div className="h-2.5 overflow-hidden rounded-full bg-emerald-50" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
    <div className={cx('h-full rounded-full', value >= 100 ? 'bg-red-500' : value >= 90 ? 'bg-amber-500' : 'bg-emerald-600')} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
  </div>
);
export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold">{title}</h1>{sub && <p className="text-sm text-slate-500">{sub}</p>}</div><div className="flex flex-wrap gap-2">{children}</div></div>;
}
export function Select({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: [string, string][]; label: string }) {
  return <label className="min-w-0 text-xs font-medium text-slate-500">{label}<select aria-label={label} className="field mt-1 text-slate-900" value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
}

/** Formulaire affiché directement dans la page (haut du contenu), sans fenêtre flottante. */
/** Formulaire affiché directement dans la page (haut du contenu), sans fenêtre flottante. */
/** Formulaire affiché directement dans la page (haut du contenu), sans fenêtre flottante. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const el = document.getElementById('form-slot');
    setSlot(el); el?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [onClose]);
  if (!slot) return null;
  return createPortal(
    <section role="form" aria-label={title} className="fade rounded-2xl border-2 border-emerald-600 bg-white p-4 shadow-md sm:p-5">
      <header className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-emerald-800">{title}</h2><button aria-label="Fermer" onClick={onClose}><X /></button></header>
      {children}
    </section>, slot);
}

/** Cloche : petite bulle qui s'ouvre au clic et se ferme en cliquant ailleurs. */
function AlertsBell() {
  const { data, now } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away); document.addEventListener('touchstart', away); addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('touchstart', away); removeEventListener('keydown', esc); };
  }, [open]);
  const list = alerts(data, now);
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" aria-label={`Alertes (${list.length})`} aria-expanded={open} onClick={() => setOpen(!open)} className="relative rounded-full border border-emerald-900/10 bg-white p-2 text-emerald-800"><Bell size={18} />{list.length > 0 && <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold text-white">{list.length}</span>}</button>
      {open && (
        <div role="dialog" aria-label="Alertes" className="fade absolute right-0 top-full z-30 mt-2 max-h-80 w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-emerald-900/10 bg-white p-3 shadow-xl">
          <p className="mb-2 text-sm font-semibold">Alertes</p>
          {!list.length ? <p className="py-3 text-center text-sm text-slate-500">Aucune alerte. Tout va bien.</p> : <ul className="space-y-2">{list.map((a, i) => <li key={i} className={cx('rounded-lg px-3 py-2 text-sm', a.level === 'danger' ? 'bg-red-50 text-red-800' : a.level === 'warn' ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-900')}>{a.text}</li>)}</ul>}
        </div>
      )}
    </div>
  );
}

export type TabDef = { id: string; label: string; render: () => React.ReactNode };
/** Onglets d'une page ; l'onglet actif est mémorisé dans l'adresse (#id). */
export function Tabs({ tabs }: { tabs: TabDef[] }) {
  const [id, setId] = useState(tabs[0].id);
  useEffect(() => {
    const read = () => { const h = location.hash.slice(1); if (tabs.some((t) => t.id === h)) setId(h); };
    read(); addEventListener('hashchange', read); return () => removeEventListener('hashchange', read);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const active = tabs.find((t) => t.id === id) || tabs[0];
  return (<>
    <div className="flex items-center gap-2">
      <div role="tablist" className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
        {tabs.map((t) => <button key={t.id} role="tab" aria-selected={t.id === active.id} onClick={() => { setId(t.id); history.replaceState(null, '', `#${t.id}`); }} className={cx('whitespace-nowrap rounded-full px-3 py-1.5 text-sm', t.id === active.id ? 'bg-emerald-700 font-semibold text-white' : 'border border-emerald-900/10 bg-white text-slate-600')}>{t.label}</button>)}
      </div>
      <AlertsBell />
    </div>
    <div id="form-slot" className="empty:hidden" />
    <div key={active.id} className="space-y-4">{active.render()}</div>
  </>);
}

export function EntityForm({ def, initial, onSubmit, extra }: { def: FormDef; initial?: object; onSubmit: (v: Record<string, unknown>) => Promise<unknown>; extra?: React.ReactNode }) {
  const values = { ...def.defaults, ...(initial as Record<string, unknown> | undefined) };
  // les champs vides de la base (null) deviennent des chaînes vides dans le formulaire
  const clean = Object.fromEntries(def.fields.map((f) => [f.name, values[f.name] ?? (f.type === 'checkbox' ? false : '')]));
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Record<string, unknown>>({ resolver: zodResolver(def.schema as never) as never, defaultValues: clean });
  const [more, setMore] = useState(false);
  const basic = def.fields.filter((f) => !f.adv), adv = def.fields.filter((f) => f.adv);
  const showAdv = more || adv.some((f) => errors[f.name]);
  const field = (f: FormDef['fields'][number]) => (
    <label key={f.name} className={cx('text-sm font-medium', (f.type === 'textarea' || f.type === 'checkbox' || f.name === 'description' || f.name === 'name') && 'col-span-2')}>
      {f.type === 'checkbox' ? <span className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-emerald-700" {...register(f.name)} />{f.label}</span> : (<>
        {f.label}
        {f.type === 'select' ? <select aria-label={f.label} className="field mt-1" {...register(f.name)}>{f.options!.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          : f.type === 'textarea' ? <textarea aria-label={f.label} className="field mt-1" rows={2} {...register(f.name)} />
          : <input aria-label={f.label} className="field mt-1" type={f.type || 'text'} inputMode={f.type === 'number' ? 'numeric' : undefined} {...register(f.name)} />}
      </>)}
      {errors[f.name] && <span role="alert" className="mt-1 block text-xs text-red-600">{String(errors[f.name]?.message)}</span>}
    </label>
  );
  return (
    <form onSubmit={handleSubmit(async (v) => { await onSubmit(v); })} className="grid grid-cols-2 gap-3" noValidate>
      {basic.map(field)}
      {adv.length > 0 && <button type="button" onClick={() => setMore(!more)} className="col-span-2 text-left text-sm font-medium text-emerald-700">{showAdv ? '− Moins d’options' : '+ Plus d’options'}</button>}
      {showAdv && <>{adv.map(field)}{extra}</>}
      <button disabled={isSubmitting} className="col-span-2 rounded-lg bg-emerald-700 py-2.5 font-semibold text-white disabled:opacity-50">{isSubmitting ? 'Enregistrement…' : 'Enregistrer'}</button>
    </form>
  );
}

/** Identifiant stable tant que le formulaire reste ouvert (anti-doublon). */
export function useDraft<T extends object>() {
  const [draft, setDraft] = useState<(Partial<T> & { id: string }) | null>(null);
  return { draft, open: (v?: Partial<T> & { id?: string }) => setDraft({ ...(v as Partial<T>), id: v?.id || crypto.randomUUID() }), close: () => setDraft(null) };
}
