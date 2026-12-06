'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isConfigured } from './supabase/config';
import { supabaseBrowser } from './supabase/client';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, TABLES, emptyData, type Data, type TableName } from './types';
import { today } from './format';

type Row = { id: string; [k: string]: unknown };
export type Log = { at: string; table_name: string; action: string; row_id: string; old_data?: unknown; new_data?: unknown };
export type Prefs = { currency: string; name: string; hidden: string[]; masked: string[]; mutedAlerts: boolean };
const defaultPrefs: Prefs = { currency: 'FCFA', name: '', hidden: [], masked: [], mutedAlerts: false };

type Store = {
  email: string; saveName: (name: string) => Promise<void>;
  data: Data; ready: boolean; error: string; toast: string; prefs: Prefs; now: string;
  save: (t: TableName, row: object) => Promise<boolean>;
  remove: (t: TableName, id: string) => Promise<boolean>;
  restore: (d: Data) => Promise<void>;
  setPrefs: (p: Partial<Prefs>) => void;
  history: () => Promise<Log[]>;
  reload: () => Promise<void>;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;



function defaultCategories() {
  const stamp = new Date().toISOString();
  return [...INCOME_CATEGORIES.map((name) => ({ name, kind: 'income' as const })), ...EXPENSE_CATEGORIES.map((name) => ({ name, kind: 'expense' as const }))]
    .map((c) => ({ ...c, id: crypto.randomUUID(), created_at: stamp, updated_at: stamp }));
}

async function loadRemote(): Promise<Data> {
  const sb = supabaseBrowser(), data = emptyData() as unknown as Record<string, Row[]>;
  await Promise.all(TABLES.map(async (t) => {
    for (let from = 0; ; from += 1000) { // PostgREST limite chaque réponse
      const { data: rows, error } = await sb.from(t).select('*').order('id').range(from, from + 999);
      if (error) throw new Error(error.message);
      data[t].push(...(rows as Row[]));
      if (rows.length < 1000) break;
    }
  }));
  return data as unknown as Data;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data>(emptyData);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [prefs, setP] = useState<Prefs>(defaultPrefs);
  const [account, setAccount] = useState({ email: '', name: '' });
  const notify = (m: string) => { setToast(m); setTimeout(() => setToast(''), 3500); };

  const reload = useCallback(async () => {
    try {
      if (!isConfigured) throw new Error('Supabase n’est pas configuré. Ajoutez les variables NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY.');
      let d = await loadRemote();
      if (!d.transaction_categories.length) {
        const { error } = await supabaseBrowser().from('transaction_categories').upsert(defaultCategories(), { onConflict: 'name,kind', ignoreDuplicates: true });
        if (error) throw new Error("Accès refusé : vérifiez que ce compte est inscrit dans app_owner (docs/SUPABASE.md).");
        d = await loadRemote();
      }
      setData(d); setError('');
    } catch (e) { setError((e as Error).message); }
    setReady(true);
  }, []);

  useEffect(() => {
    reload();
    if (isConfigured) supabaseBrowser().auth.getUser().then(({ data }) => {
      const user = data.user;
      setAccount({ email: user?.email || '', name: String(user?.user_metadata?.full_name || '') });
      setP({ ...defaultPrefs, ...(typeof user?.user_metadata?.prefs === 'object' ? user.user_metadata.prefs as Partial<Prefs> : {}) });
    });
    addEventListener('online', reload);
    return () => removeEventListener('online', reload);
  }, [reload]);

  async function mutate(t: TableName, id: string, row: Row | null): Promise<boolean> {
    if (!isConfigured) { notify('Supabase n’est pas configuré.'); return false; }
    if (!navigator.onLine) { notify('Hors ligne : opération non enregistrée.'); return false; }
    try {
      const q = supabaseBrowser().from(t);
      const { error } = row ? await q.upsert(row, t === 'monthly_closings' ? { ignoreDuplicates: true } : undefined) : await q.delete().eq('id', id);
      if (error) throw new Error(error.code === '23503' ? 'Élément utilisé par des opérations : suppression impossible.' : error.code === '23505' ? 'Cet élément existe déjà.' : error.message);
      await reload();
      notify('Enregistré ✓');
      return true;
    } catch (e) { notify((e as Error).message); return false; }
  }

  const store: Store = {
    data, ready, error, toast, now: today(), reload,
    prefs: isConfigured ? { ...prefs, name: account.name } : prefs,
    email: account.email,
    saveName: async (name) => {
      if (!isConfigured) { notify('Supabase n’est pas configuré.'); return; }
      const { error } = await supabaseBrowser().auth.updateUser({ data: { full_name: name } });
      if (error) return notify('Nom non enregistré : ' + error.message);
      setAccount((a) => ({ ...a, name }));
      notify('Nom enregistré ✓');
    },
    save: (t, row) => mutate(t, (row as Row).id, row as Row),
    remove: (t, id) => mutate(t, id, null),
    restore: async (d) => {
      if (!isConfigured) throw new Error('Supabase n’est pas configuré.');
      const { error } = await supabaseBrowser().rpc('restore_backup', { payload: d });
      if (error) throw new Error(error.message);
      await reload();
    },
    setPrefs: (p) => { setP((old) => { const next = { ...old, ...p }; if (isConfigured) void supabaseBrowser().auth.updateUser({ data: { prefs: next } }); return next; }); },
    history: async () => {
      if (!isConfigured) throw new Error('Supabase n’est pas configuré.');
      const { data, error } = await supabaseBrowser().from('audit_logs').select('*').order('id', { ascending: false }).limit(500);
      if (error) throw new Error(error.message);
      return data as Log[];
    },
  };
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
