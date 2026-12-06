import { redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { isConfigured } from '@/lib/supabase/config';
import { supabaseServer } from '@/lib/supabase/server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // seconde vérification côté serveur, en plus du middleware
  if (!isConfigured) return <p className="p-8 text-center">Supabase n’est pas configuré. Ajoutez les variables d’environnement.</p>;
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');
  const { data: owner } = await sb.rpc('is_owner');
  if (owner !== true) return <p className="p-8 text-center">Compte non autorisé. Voir docs/SUPABASE.md (table app_owner).</p>;
  return <Shell>{children}</Shell>;
}
