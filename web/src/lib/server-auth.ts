import type { NextResponse } from 'next/server';
import type { TokenPair } from './types';

export const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';

const refreshMaxAge = 7 * 24 * 60 * 60;

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === 'true',
    sameSite: 'lax' as const,
    path: '/',
    maxAge
  };
}

export function setAuthCookies(response: NextResponse, tokens: TokenPair): void {
  response.cookies.set('accessToken', tokens.accessToken, cookieOptions(tokens.expiresIn));
  response.cookies.set('refreshToken', tokens.refreshToken, cookieOptions(refreshMaxAge));
}

export function clearAuthCookies(response: NextResponse): void {
  response.cookies.set('accessToken', '', cookieOptions(0));
  response.cookies.set('refreshToken', '', cookieOptions(0));
}
