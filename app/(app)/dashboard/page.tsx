'use client';
import { Tabs } from '@/components/ui';
import { Dashboard } from '@/components/views/dashboard';
import { Sources } from '@/components/views/planning';
import { TransactionList } from '@/components/transactions';

export default function Page() {
  return <Tabs tabs={[
    { id: 'tout', label: 'Tout', render: () => <Dashboard title="Tableau de bord" /> },
    { id: 'personnel', label: 'Personnel', render: () => <Dashboard space="personal" title="Finances personnelles" /> },
    { id: 'activites', label: 'Activités', render: () => <><Dashboard space="activity" title="Revenus d’activités" /><Sources /><TransactionList kinds={['income', 'expense']} add={['income', 'expense']} storageKey="activities" title="Revenus et dépenses associées" /></> },
  ]} />;
}
