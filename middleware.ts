import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { AUTH_COOKIE_NAME } from '@/lib/auth';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isLoggedIn = request.cookies.get(AUTH_COOKIE_NAME)?.value === '1';

  // Allow auth API routes without redirect
  if (pathname.startsWith('/api/auth/')) {
    return NextResponse.next();
  }

  // Protect dashboard page: redirect to login if not authenticated
  if (pathname === '/') {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    return NextResponse.next();
  }

  // Protect API routes: return 401 if not authenticated
  if (pathname.startsWith('/api/faxes') || pathname.startsWith('/api/files')) {
    if (!isLoggedIn) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.next();
  }

  // Login page: redirect to dashboard if already logged in
  if (pathname === '/login') {
    if (isLoggedIn) {
      return NextResponse.redirect(new URL('/', request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/login', '/api/faxes/:path*', '/api/files/:path*', '/api/auth/:path*'],
};
