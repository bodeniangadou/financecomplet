'use client';
import { Tabs } from '@/components/ui';
import { TransactionList } from '@/components/transactions';

export default function Page() {
  return <Tabs tabs={[
    { id: 'toutes', label: 'Toutes', render: () => <TransactionList title="Toutes les opérations" add={['income', 'expense', 'transfer', 'adjustment']} /> },
    { id: 'revenus', label: 'Revenus', render: () => <TransactionList kinds={['income']} add={['income']} storageKey="incomes" title="Revenus" /> },
    { id: 'depenses', label: 'Dépenses', render: () => <TransactionList kinds={['expense']} add={['expense']} storageKey="expenses" title="Dépenses" /> },
    { id: 'transferts', label: 'Transferts', render: () => <TransactionList kinds={['transfer']} add={['transfer']} storageKey="transfers" title="Transferts (ni revenu ni dépense)" /> },
    { id: 'historique', label: 'Historique', render: () => <HistoryView /> },
  ]} />;
}
import { HistoryView } from '@/components/views/reports';
