'use client';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, Card, Empty, EntityForm, Grid, Modal, PageHeader, Progress, Stat, cx, useDraft } from '../ui';
import { TransactionList, useTransactionEditor } from '../transactions';
import { Series } from '../charts';
import { useStore } from '@/lib/store';
import { alerts, budgetUsage, debtRemaining, goalSaved, live, monthly, position, upcoming } from '@/lib/finance';
import { budgetForm, categoryForm, debtForm, goalForm, recurringForm, sourceForm, type FormDef } from '@/lib/forms';
import { dateFr, iso, money, parse } from '@/lib/format';
import { KINDS, type Data, type TableName } from '@/lib/types';

type Item = { id: string; [k: string]: unknown };
/** Liste en cartes avec création, modification et suppression. */
export function Crud<T extends { id: string }>({ table, title, form, render, empty, onSaved }: { table: TableName; title: string; form: (d: Data, editing: boolean) => FormDef; render: (x: T) => React.ReactNode; empty: string; onSaved?: (row: Item, v: Record<string, unknown>) => Promise<void> }) {
  const { data, save, remove } = useStore();
  const { draft, open, close } = useDraft<Item>();
  const list = data[table] as unknown as T[];
  const editing = !!draft && list.some((x) => x.id === draft.id);
  return (<>
    <Card title={title} action={<Button onClick={() => open()}><Plus size={16} />Ajouter</Button>}>
      {!list.length ? <Empty text={empty} /> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((x) => (
            <article key={x.id} className="rounded-xl border border-emerald-900/10 p-4">
              {render(x)}
              <div className="mt-2 flex justify-end">
                <Button variant="ghost" aria-label="Modifier" onClick={() => open(x as unknown as Item)}><Pencil size={15} /></Button>
                <Button variant="danger" aria-label="Supprimer" onClick={() => confirm('Confirmer la suppression ?') && remove(table, x.id)}><Trash2 size={15} /></Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </Card>
    {draft && <Modal title={title} onClose={close}><EntityForm def={form(data, editing)} initial={draft} onSubmit={async (v) => {
      const { account_id, ...rest } = v;
      const row = { ...draft, ...(table === 'debts' ? rest : v) };
      if (await save(table, row)) { if (!editing && account_id && onSaved) await onSaved(row, v); close(); }
    }} /></Modal>}
  </>);
}

export function Savings() {
  const { data, now, prefs } = useStore();
  const editor = useTransactionEditor();
  const p = position(data), m = (v: number) => money(v, prefs.currency);
  const total = data.savings_goals.reduce((s, g) => s + goalSaved(data, g.id), 0);
  const savingsAccount = data.accounts.find((a) => a.type === 'savings' && !a.archived);
  return (<>
    <PageHeader title="Épargne et capital protégé" sub="Un versement est un transfert vers un compte de type « Épargne » : ce n'est jamais un revenu.">
      <Button onClick={() => editor.create('transfer', { to_account_id: savingsAccount?.id })}>Verser</Button>
      <Button variant="outline" onClick={() => editor.create('transfer', { account_id: savingsAccount?.id })}>Retirer</Button>
    </PageHeader>
    <Grid><Stat hero label="Épargne totale" value={p.savings} /><Stat label="Capital protégé / urgence" value={p.protectedCapital} /><Stat label="Argent disponible" value={p.available} /><Stat label="Affecté aux objectifs" value={total} /></Grid>
    {!savingsAccount && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Créez un compte de type « Épargne » (menu Comptes) pour enregistrer des versements.</p>}
    <Crud<Data['savings_goals'][number]> table="savings_goals" title="Objectifs d'épargne" form={() => goalForm()} empty="Aucun objectif." render={(g) => {
      const v = goalSaved(data, g.id);
      return <><p className="font-semibold">{g.name}</p><p className="num text-sm">{m(v)} sur {m(g.target)} · {Math.round((v / g.target) * 100)} %</p><div className="my-2"><Progress value={Math.min(99, (v / g.target) * 100)} /></div><p className="text-xs text-slate-500">Reste {m(Math.max(0, g.target - v))}{g.deadline && ` · avant le ${dateFr(g.deadline)}`}</p><Button variant="outline" className="mt-2" disabled={!savingsAccount} onClick={() => editor.create('transfer', { to_account_id: savingsAccount?.id, goal_id: g.id })}>Verser sur cet objectif</Button></>;
    }} />
    <Card title="Évolution de l'épargne"><Series area data={monthly(data, 'all', now, 24)} series={[{ key: 'savings', label: 'Épargne' }]} /></Card>
    <TransactionList kinds={['transfer']} title="Historique des transferts" storageKey="savings" />
    {editor.modal}
  </>);
}

export function Budgets() {
  const { data, now, prefs } = useStore();
  const periods = { day: 'Quotidien', week: 'Hebdomadaire', month: 'Mensuel', year: 'Annuel' };
  return (<>
    <PageHeader title="Budgets et limites" />
    <Crud<Data['budgets'][number]> table="budgets" title="Budgets" form={(d) => budgetForm(d)} empty="Aucun budget défini." render={(b) => {
      const u = budgetUsage(data, b, now), m = (v: number) => money(v, prefs.currency);
      return <><p className="font-semibold">{b.name}</p><p className="text-xs text-slate-500">{periods[b.period]} · {b.category || 'Toutes catégories'}</p><p className="num mt-1 text-sm">{m(u.used)} / {m(b.amount)} · {Math.round(u.percent)} %</p><div className="my-2"><Progress value={u.percent} /></div><p className={cx('text-xs', u.remaining < 0 ? 'text-red-600' : 'text-slate-500')}>{u.remaining < 0 ? `Dépassé de ${m(-u.remaining)}` : `Reste ${m(u.remaining)}`}</p></>;
    }} />
  </>);
}

export function Debts() {
  const { data, save, prefs } = useStore();
  const editor = useTransactionEditor();
  const p = position(data), m = (v: number) => money(v, prefs.currency);
  return (<>
    <PageHeader title="Dettes et créances" />
    <Grid><Stat label="Dettes restantes" value={p.debts} /><Stat label="Créances à recevoir" value={p.receivables} /></Grid>
    <Crud<Data['debts'][number]> table="debts" title="Dettes et prêts" form={debtForm} empty="Aucune dette ni créance."
      onSaved={async (row, v) => {
        const a = data.accounts.find((x) => x.id === v.account_id)!;
        await save('transactions', { id: crypto.randomUUID(), kind: v.direction === 'i_owe' ? 'loan_in' : 'loan_out', amount: v.principal, fee: 0, date: v.date, account_id: a.id, space: a.space, status: 'realized', debt_id: row.id, description: String(v.person), to_account_id: null, deleted_at: null });
      }}
      render={(x) => {
        const rest = debtRemaining(data, x), mine = x.direction === 'i_owe';
        return <><p className="font-semibold">{x.person}</p><p className="text-xs text-slate-500">{mine ? 'Je dois' : 'On me doit'} · depuis le {dateFr(x.date)}{x.due_date && ` · échéance ${dateFr(x.due_date)}`}</p><p className="num mt-1 text-sm">Initial {m(x.principal)} · remboursé {m(x.principal - rest)}</p><p className="num text-lg font-bold">Reste {m(rest)}</p><Progress value={Math.min(99, ((x.principal - rest) / x.principal) * 100)} />{rest > 0 && <Button variant="outline" className="mt-2" onClick={() => editor.create(mine ? 'repay_out' : 'repay_in', { debt_id: x.id })}>Enregistrer un remboursement</Button>}</>;
      }} />
    <TransactionList kinds={['loan_in', 'loan_out', 'repay_in', 'repay_out']} title="Mouvements liés" storageKey="debts" />
    {editor.modal}
  </>);
}

export function Recurring() {
  const { data, save, now, prefs } = useStore();
  const n = parse(now);
  const due = upcoming(data, { from: '0000-01-01', to: iso(new Date(n.getFullYear(), n.getMonth() + 1, n.getDate())) }).filter((d) => d.recurring);
  return (<>
    <PageHeader title="Opérations récurrentes" sub="Une échéance ne compte dans vos finances qu'une fois confirmée." />
    <Card title="Échéances à confirmer">
      {!due.length ? <Empty text="Aucune échéance en attente." /> : <ul className="divide-y divide-slate-100">{due.slice(0, 30).map((d) => {
        const r = d.recurring!, a = data.accounts.find((x) => x.id === r.account_id)!;
        return <li key={r.id + d.date} className="flex flex-wrap items-center gap-2 py-2 text-sm"><span className="flex-1">{dateFr(d.date)} · {d.label}</span><span className="num font-medium">{money(d.amount, prefs.currency)}</span>
          <Button variant="outline" disabled={d.date > now || d.date < a.initial_date} onClick={() => save('transactions', { id: crypto.randomUUID(), kind: r.kind, amount: r.amount, fee: 0, date: d.date, account_id: a.id, space: a.space, status: 'realized', category: r.category, description: r.name, recurring_id: r.id, to_account_id: null, deleted_at: null })}>Confirmer</Button></li>;
      })}</ul>}
    </Card>
    <Crud<Data['recurring_operations'][number]> table="recurring_operations" title="Programmations" form={(d) => recurringForm(d)} empty="Aucune opération programmée." render={(r) => <><p className="font-semibold">{r.name}</p><p className="num text-sm">{KINDS[r.kind]} · {money(r.amount, prefs.currency)}</p><p className="text-xs text-slate-500">Depuis le {dateFr(r.start_date)}{!r.active && ' · suspendue'}</p></>} />
  </>);
}

export function CalendarView() {
  const { data, now, prefs } = useStore();
  const [month, setMonth] = useState(now.slice(0, 7));
  const [day, setDay] = useState(now);
  const [y, mo] = month.split('-').map(Number);
  const first = new Date(y, mo - 1, 1), count = new Date(y, mo, 0).getDate(), offset = (first.getDay() + 6) % 7;
  const range = { from: `${month}-01`, to: `${month}-${count}` };
  const planned = upcoming(data, range).map((u) => ({ date: u.date, label: u.label, amount: u.amount, done: false }));
  const done = live(data).filter((t) => t.status === 'realized' && t.date >= range.from && t.date <= range.to).map((t) => ({ date: t.date, label: t.description || t.category || KINDS[t.kind], amount: t.amount, done: true }));
  const events = [...planned, ...done];
  const move = (n: number) => { const d = new Date(y, mo - 1 + n, 1); setMonth(iso(d).slice(0, 7)); setDay(iso(d)); };
  const selected = events.filter((e) => e.date === day);
  return (<>
    <PageHeader title="Calendrier financier" />
    <Card title={first.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })} action={<div><Button variant="ghost" aria-label="Mois précédent" onClick={() => move(-1)}><ChevronLeft /></Button><Button variant="ghost" aria-label="Mois suivant" onClick={() => move(1)}><ChevronRight /></Button></div>}>
      <div className="grid grid-cols-7 gap-1 text-center text-sm">
        {['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'].map((d) => <b key={d} className="text-xs text-slate-500">{d}</b>)}
        {Array.from({ length: offset }, (_, i) => <span key={`x${i}`} />)}
        {Array.from({ length: count }, (_, i) => {
          const date = `${month}-${String(i + 1).padStart(2, '0')}`, ev = events.filter((e) => e.date === date);
          return <button key={date} onClick={() => setDay(date)} className={cx('h-14 rounded-lg border', date === day ? 'border-emerald-700 bg-emerald-50' : 'border-slate-100', date === now && 'font-bold text-emerald-700')}>{i + 1}<span className="mt-1 flex justify-center gap-1">{ev.some((e) => e.done) && <i className="size-1.5 rounded-full bg-emerald-600" />}{ev.some((e) => !e.done) && <i className="size-1.5 rounded-full bg-amber-500" />}</span></button>;
        })}
      </div>
      <p className="mt-2 text-xs text-slate-500">● vert : réalisé · ● orange : prévu</p>
    </Card>
    <Card title={`Détail du ${dateFr(day)}`}>{!selected.length ? <Empty text="Rien ce jour-là." /> : <ul className="divide-y divide-slate-100 text-sm">{selected.map((e, i) => <li key={i} className="flex justify-between gap-2 py-2"><span>{e.done ? 'Réalisé' : 'Prévu'} · {e.label}</span><span className="num">{money(e.amount, prefs.currency)}</span></li>)}</ul>}</Card>
  </>);
}

export function Notifications() {
  const { data, now, prefs, setPrefs } = useStore();
  const list = alerts(data, now);
  return (<>
    <PageHeader title="Notifications et alertes" sub="Calculées à l'ouverture de l'application (pas de notification push)." />
    <Card>{!list.length ? <Empty text="Aucune alerte. Tout va bien." /> : <ul className="space-y-2">{list.map((a, i) => <li key={i} className={cx('rounded-lg px-3 py-2 text-sm', a.level === 'danger' ? 'bg-red-50 text-red-800' : a.level === 'warn' ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-900')}>{a.text}</li>)}</ul>}</Card>
    <Card title="Réglages"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!prefs.mutedAlerts} onChange={(e) => setPrefs({ mutedAlerts: !e.target.checked })} />Afficher les alertes sur le tableau de bord</label><p className="mt-2 text-sm text-slate-500">Seuils de budget : menu Budgets. Solde faible : fiche de chaque compte.</p></Card>
  </>);
}

export function Sources() {
  return <Crud<Data['income_sources'][number]> table="income_sources" title="Sources de revenus" form={() => sourceForm()} empty="Ajoutez vos activités (elles servent d'origine aux revenus)." render={(s) => <><p className="font-semibold">{s.name}</p><p className="text-sm text-slate-500">{s.description}</p></>} />;
}
export function Categories() {
  return <Crud<Data['transaction_categories'][number]> table="transaction_categories" title="Catégories" form={() => categoryForm()} empty="Aucune catégorie." render={(c) => <><p className="font-semibold">{c.name}</p><p className="text-xs text-slate-500">{c.kind === 'income' ? 'Revenu' : 'Dépense'}</p></>} />;
}
