import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/', name: 'MY FINANCE', short_name: 'MY FINANCE', description: 'Gestion privée de mon patrimoine et de mes finances',
    start_url: '/dashboard', scope: '/', display: 'standalone', lang: 'fr', background_color: '#ffffff', theme_color: '#047857',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
