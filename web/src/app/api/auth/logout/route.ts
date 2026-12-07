import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { API_INTERNAL_URL, clearAuthCookies } from '@/lib/server-auth';

export async function POST() {
  const refreshToken = (await cookies()).get('refreshToken')?.value;

  if (refreshToken) {
    try {
      await fetch(`${API_INTERNAL_URL}/api/v1/auth/logout`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
        cache: 'no-store'
      });
    } catch {
      return NextResponse.json(
        { error: { code: 'API_UNAVAILABLE', message: 'Could not reach the API service' } },
        { status: 502 }
      );
    }
  }

  const response = NextResponse.json({ success: true });
  clearAuthCookies(response);
  return response;
}
