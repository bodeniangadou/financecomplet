'use client';

import { supabaseBrowser } from '@/lib/supabase/client';

export function AccessDenied() {
  async function logout() {
    await supabaseBrowser().auth.signOut({ scope: 'global' });
    location.assign('/login');
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-4">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-red-100 text-xl font-bold text-red-700">!</div>
        <h1 className="mt-5 text-xl font-semibold text-slate-900">Accès non autorisé</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">Ce compte ne peut pas accéder à cette application.</p>
        <button onClick={logout} className="mt-6 w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white">Se déconnecter</button>
      </section>
    </main>
  );
}
