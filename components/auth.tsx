'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { isConfigured } from '@/lib/supabase/config';

export function AuthForm({ mode }: { mode: 'login' | 'forgot' | 'reset' }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const title = { login: 'Connexion', forgot: 'Mot de passe oublié', reset: 'Nouveau mot de passe' }[mode];

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get('email') || ''), password = String(f.get('password') || '');
    setBusy(true); setMsg('');
    const sb = supabaseBrowser();
    if (mode === 'login') {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) {
        setMsg('Identifiants incorrects ou connexion impossible.');
      } else if (!data.session) {
        setMsg('Connexion non confirmée. Veuillez réessayer.');
      } else {
        setMsg('Connexion réussie.');
        router.replace('/dashboard');
        router.refresh();
      }
    } else if (mode === 'forgot') {
      await sb.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/callback` });
      setMsg('Si ce compte existe, un email de réinitialisation a été envoyé.');
    } else if (password.length < 12) setMsg('12 caractères minimum.');
    else {
      const { error } = await sb.auth.updateUser({ password });
      if (error) setMsg('Modification impossible : ' + error.message); else location.assign('/dashboard');
    }
    setBusy(false);
  }

  return (
    <main className="grid min-h-screen place-items-center bg-gradient-to-br from-emerald-900 to-emerald-600 p-4">
      <div className="fade w-full max-w-sm rounded-2xl bg-white p-7 shadow-2xl">
        <img src="/icons/icon-192.png" alt="" width={56} height={56} />
        <p className="mt-3 text-sm font-bold tracking-widest text-emerald-700">MY FINANCE</p>
        <h1 className="mb-5 text-2xl font-semibold">{title}</h1>
        {!isConfigured ? (
          <p className="text-sm text-red-700">Supabase n’est pas configuré. Configurez les variables d’environnement avant de démarrer l’application.</p>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {mode !== 'reset' && <label className="block text-sm">Email<input className="field mt-1" name="email" type="email" required autoComplete="email" /></label>}
            {mode !== 'forgot' && <label className="block text-sm">Mot de passe<input className="field mt-1" name="password" type="password" required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>}
            <button disabled={busy} className="w-full rounded-lg bg-emerald-700 py-2.5 font-semibold text-white disabled:opacity-50">{busy ? 'Patientez…' : 'Valider'}</button>
            {msg && <p role="status" className="text-sm text-amber-700">{msg}</p>}
            {mode === 'login' && <Link className="block text-sm text-emerald-700 underline" href="/forgot-password">Mot de passe oublié ?</Link>}
            {mode === 'forgot' && <Link className="block text-sm text-emerald-700 underline" href="/login">Retour à la connexion</Link>}
          </form>
        )}
      </div>
    </main>
  );
}
