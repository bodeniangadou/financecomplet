'use client';
import { Tabs } from '@/components/ui';
import { Budgets, CalendarView, Debts, Recurring, Savings } from '@/components/views/planning';

export default function Page() {
  return <Tabs tabs={[
    { id: 'epargne', label: 'Épargne', render: () => <Savings /> }, { id: 'budgets', label: 'Budgets', render: () => <Budgets /> },
    { id: 'dettes', label: 'Dettes', render: () => <Debts /> }, { id: 'recurrences', label: 'Récurrences', render: () => <Recurring /> },
    { id: 'calendrier', label: 'Calendrier', render: () => <CalendarView /> },
  ]} />;
}
