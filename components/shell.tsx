'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as I from 'lucide-react';
import { StoreProvider, useStore } from '@/lib/store';

import { supabaseBrowser } from '@/lib/supabase/client';
import { cx, Button } from './ui';

const NAV: [string, string, I.LucideIcon][] = [
  ['/dashboard', 'Accueil', I.LayoutDashboard], ['/operations', 'Opérations', I.List], ['/accounts', 'Comptes', I.Wallet],
  ['/planning', 'Planification', I.Calendar], ['/analytics', 'Analyse', I.BarChart3], ['/settings', 'Paramètres', I.Settings],
];

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const { ready, error, toast, reload, prefs, email } = useStore();
  const who = prefs.name || email.split('@')[0] || 'Mon profil';
  const logout = async () => { await supabaseBrowser().auth.signOut(); location.assign('/login'); };
  const nav = (
    <nav className="flex-1 space-y-1 overflow-y-auto p-3">
      {NAV.map(([href, label, Icon]) => <Link key={href} href={href} onClick={() => setOpen(false)} className={cx('flex items-center gap-3 rounded-xl px-3 py-3 text-sm', path === href ? 'bg-white font-semibold text-emerald-900' : 'text-emerald-50 hover:bg-white/10')}><Icon size={19} />{label}</Link>)}
      <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-emerald-50 hover:bg-white/10"><I.LogOut size={19} />Déconnexion</button>
    </nav>
  );
  const profile = (
    <Link href="/settings" onClick={() => setOpen(false)} className="flex items-center gap-3 border-t border-white/10 p-4 text-white">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-600 font-bold uppercase">{who.charAt(0)}</span>
      <span className="min-w-0"><span className="block truncate text-sm font-semibold">{who}</span><span className="block truncate text-xs text-emerald-200">{email}</span></span>
    </Link>
  );
  const brand = <p className="flex items-center gap-2 p-4 font-bold tracking-wide text-white"><img src="/icons/icon-192.png" alt="" width={32} height={32} className="rounded-lg ring-1 ring-white/40" />MY FINANCE</p>;
  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col bg-emerald-950 lg:flex">{brand}{nav}{profile}</aside>
      {open && <div className="fixed inset-0 z-30 flex flex-col bg-emerald-950 lg:hidden"><div className="flex items-center justify-between">{brand}<button aria-label="Fermer le menu" className="p-4 text-white" onClick={() => setOpen(false)}><I.X /></button></div>{nav}{profile}</div>}

      <main className="mx-auto max-w-6xl space-y-4 p-4 pb-28 lg:p-6">
        {error ? <div className="rounded-xl bg-red-50 p-4 text-sm text-red-800"><p>Chargement impossible : {error}</p><Button variant="outline" className="mt-2" onClick={reload}>Réessayer</Button></div>
          : !ready ? <div className="animate-pulse space-y-3" aria-label="Chargement"><div className="h-8 w-48 rounded bg-emerald-100" /><div className="h-28 rounded-2xl bg-emerald-100" /><div className="h-64 rounded-2xl bg-emerald-100" /></div> : children}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-emerald-900/10 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {NAV.slice(0, 4).map(([href, label, Icon]) => <Link key={href} href={href} className={cx('flex flex-col items-center gap-1 py-2 text-[11px]', path === href ? 'font-semibold text-emerald-700' : 'text-slate-500')}><Icon size={20} />{label}</Link>)}
        <button onClick={() => setOpen(true)} className="flex flex-col items-center gap-1 py-2 text-[11px] text-slate-500"><I.Menu size={20} />Menu</button>
      </nav>
      {toast && <p role="status" className="fixed right-4 top-4 z-50 rounded-xl bg-slate-900 px-4 py-2 text-sm text-white shadow-lg">{toast}</p>}
    </div>
  );
}
export const Shell = ({ children }: { children: React.ReactNode }) => <StoreProvider><Frame>{children}</Frame></StoreProvider>;
