'use client';
import { useEffect, useRef, useState } from 'react';
import { Copy, Check, Paperclip, Pencil, Plus, Trash2, Download, RotateCcw } from 'lucide-react';
import { Button, Card, Empty, EntityForm, Modal, Select, cx, useDraft } from './ui';
import { useStore } from '@/lib/store';
import { applyFilters, defaultFilters, type Filters } from '@/lib/filters';
import { PERIODS } from '@/lib/periods';
import { KINDS, SPACES, STATUSES, type Transaction, type TxKind } from '@/lib/types';
import { dateFr, money } from '@/lib/format';
import { transactionForm } from '@/lib/forms';
import { download, toCsv, toPdf, toXlsx, type Report } from '@/lib/export';
import { isConfigured } from '@/lib/supabase/config';
import { supabaseBrowser } from '@/lib/supabase/client';

export function useTransactionEditor() {
  const { data, save } = useStore();
  const { draft, open, close } = useDraft<Transaction>();
  const [file, setFile] = useState<File | null>(null);
  const modal = draft && (
    <Modal title={KINDS[draft.kind as TxKind]} onClose={close}>
      {!data.accounts.length ? <p className="text-sm">Créez d'abord un compte (menu Comptes).</p> : (
        <EntityForm def={transactionForm({ ...data, transactions: data.transactions.filter((t) => t.id !== draft.id) }, draft.kind!)} initial={draft}
          extra={isConfigured && <label className="text-sm font-medium col-span-2">Justificatif (image ou PDF, 5 Mo max)<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="field mt-1" onChange={(e) => setFile(e.target.files?.[0] || null)} /></label>}
          onSubmit={async (v) => {
            const account = data.accounts.find((a) => a.id === v.account_id)!;
            let attachment_path = draft.attachment_path ?? null;
            if (file) {
              const path = `${draft.id}/${crypto.randomUUID()}.${file.type.split('/')[1]}`;
              const { error } = await supabaseBrowser().storage.from('attachments').upload(path, file);
              if (error) return alert('Envoi du justificatif impossible : ' + error.message);
              attachment_path = path;
            }
            // seuls les champs affichés écrasent l'opération : les liens (dette, objectif) sont préservés
            const shown = new Set(transactionForm(data, draft.kind!).fields.map((f) => f.name));
            const values = Object.fromEntries(Object.entries(v).filter(([k]) => shown.has(k)));
            const base = { recurring_id: null, deleted_at: null, to_account_id: null, fee: 0, status: 'realized', ...draft };
            const row = { ...base, ...values, attachment_path, space: account.space };
            if (await save('transactions', row)) { setFile(null); close(); }
          }} />
      )}
    </Modal>
  );
  return { modal, create: (kind: TxKind, preset?: Partial<Transaction>) => open({ ...preset, kind }), edit: (t: Transaction) => open(t) };
}

const PAGE_SIZES = ['10', '25', '50', '100'];

export function TransactionList({ kinds, accountId, title = 'Opérations', storageKey = 'all', add = [], showDeleted }: { kinds?: TxKind[]; accountId?: string; title?: string; storageKey?: string; add?: TxKind[]; showDeleted?: boolean }) {
  const { data, save, now, prefs } = useStore();
  const [f, setF] = useState<Filters>(defaultFilters);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(25);
  const [more, setMore] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const editor = useTransactionEditor();
  const loaded = useRef(false);
  const key = `myfinance:filters:${storageKey}`;
  // filtres conservés pendant la navigation
  useEffect(() => { try { const s = sessionStorage.getItem(key); if (s) setF({ ...defaultFilters, ...JSON.parse(s) }); } catch {} loaded.current = true; }, [key]);
  const set = (p: Partial<Filters>) => { const next = { ...f, ...p }; setF(next); setPage(0); if (loaded.current) try { sessionStorage.setItem(key, JSON.stringify(next)); } catch {} };

  const base = data.transactions.filter((t) => (deleted ? t.deleted_at : !t.deleted_at) && (!kinds || kinds.includes(t.kind)) && (!accountId || t.account_id === accountId || t.to_account_id === accountId));
  const list = applyFilters(data, base, f, now);
  const pages = Math.max(1, Math.ceil(list.length / size));
  const current = Math.min(page, pages - 1);
  const total = list.filter((t) => t.status === 'realized').reduce((s, t) => s + t.amount, 0);
  const name = (id?: string | null) => data.accounts.find((a) => a.id === id)?.name || '—';
  const opts = (o: Record<string, string>, all = 'Tous'): [string, string][] => [['', all], ...Object.entries(o)];
  const cats = Object.fromEntries(data.transaction_categories.map((c) => [c.name, c.name]));

  async function exportAs(fmt: 'pdf' | 'xlsx') {
    setBusy(true);
    try {
      const sum = [...new Set(list.map((t) => t.kind))].map((k) => [`Total ${KINDS[k]}`, list.filter((t) => t.kind === k && t.status === 'realized').reduce((s, t) => s + t.amount, 0)] as [string, number]);
      const report: Report = { title, period: PERIODS[f.period], currency: prefs.currency, summary: sum, transactions: list };
      if (fmt === 'pdf') download('my-finance-operations.pdf', await toPdf(data, report), 'application/pdf');
      else download('my-finance-operations.xlsx', await toXlsx(data, report), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    } catch (e) { alert('Export impossible : ' + (e as Error).message); }
    setBusy(false);
  }
  async function openAttachment(path: string) {
    const { data: url, error } = await supabaseBrowser().storage.from('attachments').createSignedUrl(path, 60);
    if (error) alert(error.message); else window.open(url.signedUrl, '_blank', 'noopener');
  }
  const input = (k: 'from' | 'to' | 'min' | 'max' | 'subcategory' | 'created', label: string, type = 'text') => <label className="text-xs font-medium text-slate-500">{label}<input type={type} className="field mt-1 text-slate-900" value={f[k]} onChange={(e) => set({ [k]: e.target.value })} /></label>;

  return (
    <Card title={title} action={<div className="flex flex-wrap justify-end gap-2">
      {add.map((k) => <Button key={k} onClick={() => editor.create(k, accountId ? { account_id: accountId } : undefined)}><Plus size={16} />{KINDS[k]}</Button>)}
      <Button variant="outline" disabled={!list.length} onClick={() => download('my-finance-operations.csv', toCsv(data, list), 'text/csv;charset=utf-8')}><Download size={16} />CSV</Button>
      <Button variant="outline" disabled={!list.length || busy} onClick={() => exportAs('pdf')}>PDF</Button>
      <Button variant="outline" disabled={!list.length || busy} onClick={() => exportAs('xlsx')}>Excel</Button>
    </div>}>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <label className="col-span-2 text-xs font-medium text-slate-500">Recherche<input className="field mt-1 text-slate-900" placeholder="Mot-clé…" value={f.q} onChange={(e) => set({ q: e.target.value })} /></label>
        <Select label="Période" value={f.period} onChange={(v) => set({ period: v as Filters['period'] })} options={Object.entries(PERIODS)} />
        <Select label="Compte / portefeuille" value={f.account} onChange={(v) => set({ account: v })} options={[['', 'Tous'], ...data.accounts.map((a) => [a.id, a.name] as [string, string])]} />
        {f.period === 'custom' && <>{input('from', 'Du', 'date')}{input('to', 'Au', 'date')}</>}
        {more && <>
          <Select label="Type" value={f.kind} onChange={(v) => set({ kind: v })} options={opts(kinds ? Object.fromEntries(kinds.map((k) => [k, KINDS[k]])) : KINDS)} />
          <Select label="Catégorie" value={f.category} onChange={(v) => set({ category: v })} options={opts(cats, 'Toutes')} />
          {input('subcategory', 'Sous-catégorie')}
          <Select label="Espace" value={f.space} onChange={(v) => set({ space: v })} options={opts(SPACES)} />
          <Select label="Source de revenu" value={f.source} onChange={(v) => set({ source: v })} options={[['', 'Toutes'], ...data.income_sources.map((s) => [s.id, s.name] as [string, string])]} />
          <Select label="Statut" value={f.status} onChange={(v) => set({ status: v })} options={opts(STATUSES)} />
          {input('min', 'Montant min', 'number')}{input('max', 'Montant max', 'number')}{input('created', 'Date de création', 'date')}
          <Select label="Trier par" value={f.sort} onChange={(v) => set({ sort: v as Filters['sort'] })} options={[['date', 'Date'], ['amount', 'Montant'], ['category', 'Catégorie'], ['account', 'Compte']]} />
          <Select label="Ordre" value={f.dir} onChange={(v) => set({ dir: v as Filters['dir'] })} options={[['desc', 'Décroissant'], ['asc', 'Croissant']]} />
          <Select label="Lignes par page" value={String(size)} onChange={(v) => { setSize(Number(v)); setPage(0); }} options={PAGE_SIZES.map((s) => [s, s])} />
        </>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        <Button variant="ghost" onClick={() => setMore(!more)}>{more ? 'Moins de filtres' : 'Plus de filtres'}</Button>
        <Button variant="ghost" onClick={() => set(defaultFilters)}>Réinitialiser</Button>
        {showDeleted && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={deleted} onChange={(e) => setDeleted(e.target.checked)} />Opérations supprimées</label>}
        <p className="num ml-auto text-sm text-slate-500">{list.length} résultat(s) · cumul réalisé {money(total, prefs.currency)}</p>
      </div>

      {!list.length ? <Empty text="Aucune opération ne correspond." /> : (
        <ul className="mt-3 divide-y divide-slate-100">
          {list.slice(current * size, (current + 1) * size).map((t) => {
            const plus = ['income', 'loan_in', 'repay_in', 'capital_in'].includes(t.kind) || (t.kind === 'adjustment' && t.amount > 0);
            const neutral = t.kind === 'transfer';
            return (
              <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{t.description || t.category || KINDS[t.kind]}</p>
                  <p className="text-xs text-slate-500">{dateFr(t.date)} {t.time} · {KINDS[t.kind]} · {name(t.account_id)}{t.to_account_id && ` → ${name(t.to_account_id)}`}{t.category && ` · ${t.category}`}{t.status === 'planned' && <span className="ml-1 rounded bg-amber-100 px-1.5 text-amber-800">Prévu</span>}</p>
                </div>
                <p className={cx('num font-semibold', neutral ? 'text-slate-700' : plus ? 'text-emerald-700' : 'text-red-600')}>{neutral ? '' : plus ? '+' : '−'}{money(Math.abs(t.amount), prefs.currency)}{t.fee > 0 && <span className="block text-right text-xs font-normal text-slate-500">frais {money(t.fee, prefs.currency)}</span>}</p>
                <div className="flex">
                  {t.attachment_path && <Button variant="ghost" aria-label="Justificatif" onClick={() => openAttachment(t.attachment_path!)}><Paperclip size={16} /></Button>}
                  {deleted ? <Button variant="ghost" aria-label="Rétablir" onClick={() => save('transactions', { ...t, deleted_at: null })}><RotateCcw size={16} /></Button> : <>
                    {t.status === 'planned' && <Button variant="ghost" aria-label="Marquer réalisé" disabled={t.date > now} onClick={() => save('transactions', { ...t, status: 'realized' })}><Check size={16} /></Button>}
                    <Button variant="ghost" aria-label="Modifier" onClick={() => editor.edit(t)}><Pencil size={16} /></Button>
                    <Button variant="ghost" aria-label="Dupliquer" onClick={() => editor.create(t.kind, { ...t, id: undefined, created_at: undefined, recurring_id: null, attachment_path: null, date: now })}><Copy size={16} /></Button>
                    <Button variant="danger" aria-label="Supprimer" onClick={() => confirm('Supprimer cette opération ? Elle reste consultable dans l’historique.') && save('transactions', { ...t, deleted_at: new Date().toISOString() })}><Trash2 size={16} /></Button>
                  </>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {pages > 1 && <div className="mt-3 flex items-center justify-center gap-3 text-sm"><Button variant="outline" disabled={!current} onClick={() => setPage(current - 1)}>Précédent</Button>Page {current + 1} / {pages}<Button variant="outline" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Suivant</Button></div>}
      {editor.modal}
    </Card>
  );
}
