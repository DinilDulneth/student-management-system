import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { Role } from '../types/index.js';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: Role;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  role: Role;
  type: 'refresh';
  jti: string;
}

type TokenUser = { id: string; email: string; role: Role };

export function signAccessToken(user: TokenUser): string {
  return jwt.sign(
    { email: user.email, role: user.role, type: 'access' },
    env.JWT_SECRET,
    {
      subject: user.id,
      expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions['expiresIn']
    }
  );
}

export function signRefreshToken(user: TokenUser): string {
  return jwt.sign(
    { role: user.role, type: 'refresh', jti: randomUUID() },
    env.JWT_REFRESH_SECRET,
    {
      subject: user.id,
      expiresIn: env.REFRESH_TOKEN_TTL as jwt.SignOptions['expiresIn']
    }
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (
    typeof decoded === 'string' ||
    decoded.type !== 'access' ||
    typeof decoded.sub !== 'string' ||
    typeof decoded.email !== 'string' ||
    (decoded.role !== 'admin' && decoded.role !== 'student')
  ) {
    throw new jwt.JsonWebTokenError('Unexpected access token payload');
  }

  return decoded as unknown as AccessTokenPayload;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);
  if (
    typeof decoded === 'string' ||
    decoded.type !== 'refresh' ||
    typeof decoded.sub !== 'string' ||
    typeof decoded.jti !== 'string' ||
    (decoded.role !== 'admin' && decoded.role !== 'student')
  ) {
    throw new jwt.JsonWebTokenError('Unexpected refresh token payload');
  }

  return decoded as unknown as RefreshTokenPayload;
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function tokenExpiration(token: string): Date {
  const decoded = jwt.decode(token);
  if (typeof decoded === 'object' && decoded && typeof decoded.exp === 'number') {
    return new Date(decoded.exp * 1000);
  }
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
}

export function tokenLifetimeSeconds(token: string): number {
  const decoded = jwt.decode(token);
  if (
    typeof decoded === 'object' &&
    decoded &&
    typeof decoded.exp === 'number' &&
    typeof decoded.iat === 'number'
  ) {
    return Math.max(decoded.exp - decoded.iat, 0);
  }
  return 15 * 60;
}
