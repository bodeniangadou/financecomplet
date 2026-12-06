'use client';
import { Tabs } from '@/components/ui';
import { Analytics } from '@/components/views/analytics';
import { Closings, Exports } from '@/components/views/reports';

export default function Page() {
  return <Tabs tabs={[
    { id: 'general', label: 'Vue générale', render: () => <Analytics /> },
    { id: 'revenus', label: 'Revenus', render: () => <Analytics focus="incomes" /> },
    { id: 'depenses', label: 'Dépenses', render: () => <Analytics focus="expenses" /> },
    { id: 'patrimoine', label: 'Patrimoine', render: () => <Analytics focus="patrimony" /> },
    { id: 'rapports', label: 'Rapports et exports', render: () => <Exports /> },
    { id: 'clotures', label: 'Clôtures', render: () => <Closings /> },
  ]} />;
}
