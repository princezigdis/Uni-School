import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

type CookieToSet = { name: string; value: string; options: CookieOptions };
const PUBLIC = ['/login', '/forbidden'];

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!,
    {
      cookieOptions: { name: '__admin_session', sameSite: 'strict', secure: process.env.NODE_ENV === 'production', maxAge: 60 * 60 * 8 },
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list: CookieToSet[]) => {
          list.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    },
  );
  const { data } = await supabase.auth.getUser();
  if (!data.user && !PUBLIC.includes(req.nextUrl.pathname)) {
    const url = req.nextUrl.clone(); url.pathname = '/login'; url.search = '';
    return NextResponse.redirect(url);
  }
  // Optional IP allowlist for the control room
  const allow = process.env.ADMIN_IP_ALLOWLIST?.split(',').map((s) => s.trim()).filter(Boolean);
  if (allow?.length) {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '';
    if (!allow.includes(ip)) return new NextResponse('Forbidden', { status: 403 });
  }
  return res;
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt).*)'] };
