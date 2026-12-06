import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Pwa } from '@/components/pwa';

export const metadata: Metadata = {
  title: 'MY FINANCE', description: 'Gestion privée de mon patrimoine', applicationName: 'MY FINANCE',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'MY FINANCE', statusBarStyle: 'default' },
  icons: { icon: '/icons/favicon.png', apple: '/icons/apple-touch-icon.png' },
};
export const viewport: Viewport = { themeColor: '#047857', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="fr"><body>{children}<Pwa /></body></html>;
}
