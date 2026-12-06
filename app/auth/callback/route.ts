import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  if (code) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    // destination fixe : pas de redirection ouverte
    if (!error) return NextResponse.redirect(new URL('/reset-password', request.url));
  }
  return NextResponse.redirect(new URL('/login?erreur=lien', request.url));
}
