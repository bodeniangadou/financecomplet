const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const dev = process.env.NODE_ENV !== 'production';
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  `connect-src 'self' ${supabase} ${supabase.replace('https://', 'wss://')}${dev ? ' ws:' : ''}`,
  "worker-src 'self'", "manifest-src 'self'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
].join('; ');

export default {
  poweredByHeader: false,
  env: { NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA || String(Date.now()) },
  async redirects() {
    const to = (a, b) => ({ source: a, destination: b, permanent: false });
    return [to('/dashboard/:x+', '/dashboard'), to('/capital', '/accounts'), to('/accounts/:id', '/accounts'), ...['incomes', 'expenses', 'transactions', 'transfers', 'history'].map((x) => to('/' + x, '/operations')),
      ...['savings', 'budgets', 'debts', 'recurring', 'calendar'].map((x) => to('/' + x, '/planning')), to('/analytics/:x+', '/analytics'), to('/reports/:x+', '/analytics'), to('/exports', '/analytics'),
      to('/notifications', '/settings'), to('/settings/:x+', '/settings')];
  },
  async headers() {
    return [
      { source: '/(.*)', headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
      ] },
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }] },
    ];
  },
};
