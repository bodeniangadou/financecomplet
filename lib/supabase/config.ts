export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
export const isConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);
export const PUBLIC_PATHS = ['/login', '/forgot-password', '/auth/callback'];
export const isPublicPath = (p: string) => PUBLIC_PATHS.includes(p);
