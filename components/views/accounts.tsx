'use client';
import Link from 'next/link';
import { Pencil, Plus } from 'lucide-react';
import { Button, Card, Empty, EntityForm, Grid, Modal, PageHeader, Stat, useDraft } from '../ui';
import { Donut, Series } from '../charts';
import { TransactionList } from '../transactions';
import { useStore } from '@/lib/store';
import { balance, effect, monthly, position, realized } from '@/lib/finance';
import { accountForm } from '@/lib/forms';
import { ACCOUNT_TYPES, SPACES, type Account } from '@/lib/types';
import { dateFr, iso, money } from '@/lib/format';

function useAccountEditor() {
  const { data, save } = useStore();
  const { draft, open, close } = useDraft<Account>();
  const modal = draft && <Modal title="Compte" onClose={close}><EntityForm def={accountForm(data.transactions.filter((t) => !t.deleted_at && (t.account_id === draft.id || t.to_account_id === draft.id)).map((t) => t.date).sort()[0])} initial={draft} onSubmit={async (v) => { if (await save('accounts', { ...draft, ...v })) close(); }} /></Modal>;
  return { open, modal };
}

export function Accounts({ manage, onOpen }: { manage?: boolean; onOpen?: (id: string) => void }) {
  const { data, prefs } = useStore();
  const editor = useAccountEditor();
  const p = position(data);
  const list = [...data.accounts].sort((a, b) => Number(a.archived) - Number(b.archived));
  return (<>
    <PageHeader title={manage ? 'Gestion des comptes' : 'Comptes et portefeuilles'}><Button onClick={() => editor.open()}><Plus size={16} />Ajouter un compte</Button></PageHeader>
    {!manage && <Grid><Stat hero label="Total des comptes" value={p.assets} /><Stat label="Disponible" value={p.available} /><Stat label="Épargne" value={p.savings} /><Stat label="Protégé" value={p.protectedCapital} /></Grid>}
    {!list.length ? <Card><Empty text="Aucun compte. Ajoutez Espèces, Wave, Orange Money, votre banque…" /></Card> : (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((a) => (
          <Card key={a.id} className={a.archived ? 'opacity-60' : ''}>
            <div className="flex items-start justify-between">
              <button type="button" onClick={() => onOpen?.(a.id)} className="min-w-0 text-left">
                <p className="flex items-center gap-2 font-semibold"><i className="size-3 rounded-full" style={{ background: a.color }} />{a.name}</p>
                <p className="text-xs text-slate-500">{ACCOUNT_TYPES[a.type]} · {SPACES[a.space]}{a.protected && ' · Protégé'}{a.archived && ' · Archivé'}</p>
                <p className="num mt-2 text-2xl font-bold text-emerald-800">{money(balance(data, a.id), prefs.currency)}</p>
                <p className="text-xs text-slate-500">Initial {money(a.initial_balance, prefs.currency)} au {dateFr(a.initial_date)}</p>
              </button>
              <Button variant="ghost" aria-label="Modifier" onClick={() => editor.open(a)}><Pencil size={16} /></Button>
            </div>
          </Card>
        ))}
      </div>
    )}
    {!manage && <Card title="Répartition globale"><Donut data={data.accounts.map((a) => ({ name: a.name, value: balance(data, a.id) }))} /></Card>}
    {editor.modal}
  </>);
}

export function AccountDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const { data, now, prefs } = useStore();
  const editor = useAccountEditor();
  const a = data.accounts.find((x) => x.id === id);
  if (!a) return <Card><Empty text="Compte introuvable." action={<Button variant="outline" onClick={onBack}>Retour</Button>} /></Card>;
  const tx = realized(data).filter((t) => t.date >= a.initial_date);
  const inflow = tx.reduce((s, t) => s + Math.max(0, effect(t, id)), 0), outflow = tx.reduce((s, t) => s - Math.min(0, effect(t, id)), 0);
  const history = monthly(data, 'all', now, 24).map(({ month }) => { const [y, m] = month.split('-').map(Number); return { month, balance: balance(data, id, iso(new Date(y, m, 0))) }; });
  return (<>
    <Button variant="ghost" onClick={onBack}>← Tous les comptes</Button>
    <PageHeader title={a.name} sub={`${ACCOUNT_TYPES[a.type]} · ${a.description || SPACES[a.space]}`}><Button variant="outline" onClick={() => editor.open(a)}>Modifier / archiver</Button></PageHeader>
    <Grid><Stat hero label="Solde actuel" value={balance(data, id)} hint={prefs.currency} /><Stat label="Solde initial" value={a.initial_balance} /><Stat label="Entrées" value={inflow} /><Stat label="Sorties" value={outflow} /></Grid>
    <Card title="Évolution du solde"><Series area data={history} series={[{ key: 'balance', label: 'Solde' }]} /></Card>
    <p className="text-xs text-slate-500">Dépôt ou retrait entre vos comptes : utilisez « Transfert ». Argent ajouté ou sorti de votre patrimoine : « Apport » ou « Retrait de capital ».</p>
    <TransactionList accountId={id} storageKey={`account-${id}`} title="Transactions du compte" add={['transfer', 'capital_in', 'capital_out', 'adjustment']} />
    {editor.modal}
  </>);
}
