import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SUPABASE_KEY, SUPABASE_URL, isConfigured, isPublicPath } from '@/lib/supabase/config';

export async function middleware(request: NextRequest) {
  if (!isConfigured) return NextResponse.redirect(new URL('/login', request.url));
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser(); // vérification réelle auprès de Supabase
  const path = request.nextUrl.pathname;
  const go = (to: string) => {
    const r = NextResponse.redirect(new URL(to, request.url));
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };
  if (!user && !isPublicPath(path)) return go('/login');
  if (user && path === '/login') return go('/dashboard');
  return response;
}
export const config = { matcher: ['/((?!_next/static|_next/image|icons/|sw.js|offline.html|manifest.webmanifest).*)'] };
