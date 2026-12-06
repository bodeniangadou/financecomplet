'use client';
import { useEffect, useState } from 'react';

type InstallEvent = Event & { prompt: () => Promise<void> };

export function Pwa() {
  const [offline, setOffline] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [install, setInstall] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const net = () => setOffline(!navigator.onLine);
    const bip = (e: Event) => { e.preventDefault(); setInstall(e as InstallEvent); };
    net();
    addEventListener('online', net); addEventListener('offline', net); addEventListener('beforeinstallprompt', bip);
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}`).then((reg) => {
        if (reg.waiting) setWaiting(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const sw = reg.installing;
          sw?.addEventListener('statechange', () => { if (sw.state === 'installed' && navigator.serviceWorker.controller) setWaiting(sw); });
        });
      }).catch(() => {});
    }
    return () => { removeEventListener('online', net); removeEventListener('offline', net); removeEventListener('beforeinstallprompt', bip); };
  }, []);

  const update = () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    waiting?.postMessage('SKIP_WAITING');
  };
  const btn = 'rounded-lg bg-white px-3 py-1 font-semibold text-emerald-800';

  return (
    <div className="fixed inset-x-3 bottom-20 z-50 flex flex-col items-center gap-2 text-sm lg:bottom-4">
      {offline && <div role="alert" className="rounded-xl bg-amber-500 px-4 py-2 font-medium text-black shadow-lg">Hors ligne : les opérations sont désactivées.</div>}
      {waiting && <div className="flex items-center gap-3 rounded-xl bg-emerald-800 px-4 py-2 text-white shadow-lg">Nouvelle version disponible <button className={btn} onClick={update}>Mettre à jour</button></div>}
      {install && <div className="flex items-center gap-3 rounded-xl bg-emerald-800 px-4 py-2 text-white shadow-lg">Installer MY FINANCE
        <button className={btn} onClick={() => { install.prompt(); setInstall(null); }}>Installer</button>
        <button aria-label="Fermer" onClick={() => setInstall(null)}>✕</button></div>}
    </div>
  );
}
