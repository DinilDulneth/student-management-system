import { NextRequest, NextResponse } from 'next/server';
import { API_INTERNAL_URL, setAuthCookies } from '@/lib/server-auth';
import type { AuthResult } from '@/lib/types';

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: { code: 'INVALID_JSON', message: 'Invalid request body' } }, { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${API_INTERNAL_URL}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store'
    });
  } catch {
    return NextResponse.json(
      { error: { code: 'API_UNAVAILABLE', message: 'The API service is currently unavailable' } },
      { status: 502 }
    );
  }

  const data = (await upstream.json().catch(() => ({
    error: { code: 'UPSTREAM_ERROR', message: 'Login failed' }
  }))) as AuthResult;

  const response = NextResponse.json(data, { status: upstream.status });
  if (upstream.ok) {
    setAuthCookies(response, data.tokens);
  }
  return response;
}
