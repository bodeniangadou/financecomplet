'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Button, Card, PageHeader } from '../ui';
import { useStore } from '@/lib/store';
import { makeBackup, readBackup } from '@/lib/backup';
import { download } from '@/lib/export';
import { isConfigured } from '@/lib/supabase/config';
import { supabaseBrowser } from '@/lib/supabase/client';
import { TABLES, type Data } from '@/lib/types';

export function Settings() {
  const { prefs, setPrefs, saveName } = useStore();
  return (<>
    <PageHeader title="Paramètres" />
    <Card title="Profil et préférences">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Votre nom<input key={prefs.name} className="field mt-1" maxLength={60} defaultValue={prefs.name} onBlur={(e) => e.target.value.trim() !== prefs.name && saveName(e.target.value.trim())} /></label>
        <label className="text-sm font-medium">Libellé de la devise<input className="field mt-1" maxLength={6} value={prefs.currency} onChange={(e) => setPrefs({ currency: e.target.value })} /></label>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" className="accent-emerald-700" checked={!prefs.mutedAlerts} onChange={(e) => setPrefs({ mutedAlerts: !e.target.checked })} />Afficher les alertes sur le tableau de bord (la cloche reste toujours disponible)</label>
      <p className="mt-2 text-xs text-slate-500">Changer le libellé ne convertit pas les montants. Les indicateurs visibles se choisissent sur le tableau de bord.</p>
    </Card>
  </>);
}

export function Security() {
  return (<>
    <PageHeader title="Sécurité" />
    <Card>
      {isConfigured ? <div className="space-y-3 text-sm">
        <p>Authentification Supabase active, accès réservé au compte propriétaire (RLS).</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/reset-password" className="rounded-lg bg-emerald-700 px-3 py-2 font-medium text-white">Changer le mot de passe</Link>
          <Button variant="outline" onClick={async () => { await supabaseBrowser().auth.signOut({ scope: 'global' }); location.assign('/login'); }}>Déconnecter tous les appareils</Button>
        </div>
      </div> : <p className="text-sm text-red-700">Supabase n’est pas configuré. Configurez l’authentification avant d’utiliser l’application.</p>}
    </Card>
  </>);
}

export function Backup() {
  const { data, restore, now, prefs } = useStore();
  const [pending, setPending] = useState<Data | null>(null);
  const [msg, setMsg] = useState('');
  const exportAll = async () => {
    download(`my-finance-sauvegarde-${now}.json`, await makeBackup(data), 'application/json');
  };
  return (<>
    <PageHeader title="Sauvegarde et restauration" sub={prefs.name} />
    <Card title="Sauvegarder"><Button onClick={exportAll}>Télécharger la sauvegarde complète</Button><p className="mt-2 text-xs text-slate-500">Les fichiers justificatifs ne sont pas inclus : téléchargez-les depuis Supabase Storage (bucket « attachments »).</p></Card>
    <Card title="Restaurer">
      <input type="file" accept="application/json" className="field" onChange={async (e) => {
        setPending(null); setMsg('');
        const file = e.target.files?.[0]; if (!file) return;
        try { setPending(await readBackup(await file.text())); } catch (err) { setMsg((err as Error).message); }
      }} />
      {pending && <div className="mt-3 text-sm">
        <p className="font-medium text-emerald-800">Intégrité vérifiée ✓</p>
        <p>{TABLES.filter((t) => pending[t].length).map((t) => `${t} : ${pending[t].length}`).join(' · ')}</p>
        <p className="my-2 text-amber-800">Les éléments de même identifiant seront mis à jour, les autres ajoutés. Rien n’est effacé.</p>
        <Button onClick={async () => { if (!confirm('Confirmer la restauration ?')) return; try { await restore(pending); setMsg('Restauration terminée ✓'); setPending(null); } catch (err) { setMsg('Échec, aucune donnée modifiée : ' + (err as Error).message); } }}>Restaurer</Button>
      </div>}
      {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}
    </Card>
  </>);
}
