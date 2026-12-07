import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { API_INTERNAL_URL, clearAuthCookies, setAuthCookies } from './server-auth';
import type { AuthResult } from './types';

const noRefreshPaths = new Set(['auth/login', 'auth/refresh', 'auth/logout']);

async function toNextResponse(upstream: Response): Promise<NextResponse> {
  const headers = new Headers();
  const contentType = upstream.headers.get('content-type');
  const disposition = upstream.headers.get('content-disposition');

  if (contentType) {
    headers.set('content-type', contentType);
  }
  if (disposition) {
    headers.set('content-disposition', disposition);
  }

  if (upstream.status === 204) {
    return new NextResponse(null, { status: 204, headers });
  }

  return new NextResponse(await upstream.arrayBuffer(), { status: upstream.status, headers });
}

async function rotateTokens(refreshToken: string): Promise<AuthResult | null> {
  try {
    const response = await fetch(`${API_INTERNAL_URL}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store'
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as AuthResult;
  } catch {
    return null;
  }
}

export async function proxyRequest(request: NextRequest, segments: string[]): Promise<NextResponse> {
  const path = segments.map((segment) => encodeURIComponent(segment)).join('/');
  const target = `${API_INTERNAL_URL}/api/v1/${path}${request.nextUrl.search}`;
  const cookieStore = await cookies();
  const accessToken = cookieStore.get('accessToken')?.value;
  const refreshToken = cookieStore.get('refreshToken')?.value;

  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) {
    headers.set('content-type', contentType);
  }
  if (accessToken) {
    headers.set('authorization', `Bearer ${accessToken}`);
  }

  const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer();

  let upstream: Response;
  try {
    upstream = await fetch(target, { method: request.method, headers, body, cache: 'no-store' });
  } catch {
    return NextResponse.json(
      { error: { code: 'API_UNAVAILABLE', message: 'The API service is currently unavailable' } },
      { status: 502 }
    );
  }

  let response = await toNextResponse(upstream);

  if (upstream.status === 401 && refreshToken && !noRefreshPaths.has(path)) {
    const rotated = await rotateTokens(refreshToken);

    if (rotated) {
      const retryHeaders = new Headers(headers);
      retryHeaders.set('authorization', `Bearer ${rotated.tokens.accessToken}`);

      try {
        upstream = await fetch(target, { method: request.method, headers: retryHeaders, body, cache: 'no-store' });
        response = await toNextResponse(upstream);
        setAuthCookies(response, rotated.tokens);
        return response;
      } catch {
        return NextResponse.json(
          { error: { code: 'API_UNAVAILABLE', message: 'The API service is currently unavailable' } },
          { status: 502 }
        );
      }
    }

    clearAuthCookies(response);
  }

  return response;
}
