'use client';
import { useState } from 'react';
import { Tabs } from '@/components/ui';
import { AccountDetail, Accounts } from '@/components/views/accounts';
import { Capital } from '@/components/views/capital';

function Mine() {
  const [id, setId] = useState<string | null>(null);
  return id ? <AccountDetail id={id} onBack={() => setId(null)} /> : <Accounts onOpen={setId} />;
}
export default function Page() {
  return <Tabs tabs={[{ id: 'comptes', label: 'Mes comptes', render: () => <Mine /> }, { id: 'capital', label: 'Capital et patrimoine', render: () => <Capital /> }]} />;
}
