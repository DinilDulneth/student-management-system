import { NextRequest, NextResponse } from 'next/server';
import type { Role } from './lib/types';

interface JwtPayload {
  role?: Role;
  exp?: number;
}

const protectedPrefixes = ['/dashboard', '/admin', '/profile', '/my-courses'];

function decodeToken(token: string): JwtPayload | null {
  const segment = token.split('.')[1];
  if (!segment) {
    return null;
  }

  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    return JSON.parse(atob(padded)) as JwtPayload;
  } catch {
    return null;
  }
}

function redirectToLogin(request: NextRequest): NextResponse {
  const url = request.nextUrl.clone();
  const destination = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  url.pathname = '/login';
  url.search = `?next=${encodeURIComponent(destination)}`;
  return NextResponse.redirect(url);
}

export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const isProtected = protectedPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  if (!isProtected) {
    return NextResponse.next();
  }

  const accessToken = request.cookies.get('accessToken')?.value;
  const refreshToken = request.cookies.get('refreshToken')?.value;

  if (!accessToken && !refreshToken) {
    return redirectToLogin(request);
  }

  const payload = accessToken ? decodeToken(accessToken) : null;
  const isExpired = Boolean(payload?.exp && payload.exp * 1000 <= Date.now());

  if ((!accessToken || isExpired) && !refreshToken) {
    return redirectToLogin(request);
  }

  if (pathname.startsWith('/admin') && payload?.role && payload.role !== 'admin') {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/admin/:path*', '/profile/:path*', '/my-courses/:path*']
};
