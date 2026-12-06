'use client';
import { Tabs } from '@/components/ui';
import { Backup, Security, Settings } from '@/components/views/settings';
import { Categories, Sources } from '@/components/views/planning';

export default function Page() {
  return <Tabs tabs={[
    { id: 'general', label: 'Général', render: () => <Settings /> },
    { id: 'categories', label: 'Catégories', render: () => <Categories /> }, { id: 'sources', label: 'Sources de revenus', render: () => <Sources /> },
    { id: 'securite', label: 'Sécurité', render: () => <Security /> }, { id: 'sauvegarde', label: 'Sauvegarde', render: () => <Backup /> },
  ]} />;
}
