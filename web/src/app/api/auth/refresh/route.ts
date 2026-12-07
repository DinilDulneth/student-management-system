import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { API_INTERNAL_URL, clearAuthCookies, setAuthCookies } from '@/lib/server-auth';
import type { AuthResult } from '@/lib/types';

export async function POST() {
  const refreshToken = (await cookies()).get('refreshToken')?.value;

  if (!refreshToken) {
    const response = NextResponse.json(
      { error: { code: 'NO_REFRESH_TOKEN', message: 'No refresh token found' } },
      { status: 401 }
    );
    clearAuthCookies(response);
    return response;
  }

  try {
    const upstream = await fetch(`${API_INTERNAL_URL}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store'
    });

    const data = (await upstream.json().catch(() => ({
      error: { code: 'REFRESH_FAILED', message: 'Token refresh failed' }
    }))) as AuthResult;

    const response = NextResponse.json(data, { status: upstream.status });
    if (upstream.ok) {
      setAuthCookies(response, data.tokens);
    } else {
      clearAuthCookies(response);
    }
    return response;
  } catch {
    const response = NextResponse.json(
      { error: { code: 'API_UNAVAILABLE', message: 'The API service is currently unavailable' } },
      { status: 502 }
    );
    clearAuthCookies(response);
    return response;
  }
}
