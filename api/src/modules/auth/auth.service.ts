import { randomUUID } from 'node:crypto';
import { pool } from '../../db/pool.js';
import type { Role, UserRow } from '../../types/index.js';
import { AppError } from '../../utils/errors.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  tokenExpiration,
  tokenLifetimeSeconds,
  verifyRefreshToken
} from '../../utils/jwt.js';
import { comparePassword } from '../../utils/password.js';

export interface UserDto {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
  phone: string | null;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResult {
  user: UserDto;
  tokens: TokenPair;
}

export function toUserDto(row: UserRow): UserDto {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    firstName: row.first_name,
    lastName: row.last_name,
    phone: row.phone,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString()
  };
}

async function issueTokens(user: UserRow): Promise<AuthResult> {
  const tokenUser = { id: user.id, email: user.email, role: user.role };
  const accessToken = signAccessToken(tokenUser);
  const refreshToken = signRefreshToken(tokenUser);

  await pool.query(
    `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [randomUUID(), user.id, hashToken(refreshToken), tokenExpiration(refreshToken)]
  );

  return {
    user: toUserDto(user),
    tokens: {
      accessToken,
      refreshToken,
      expiresIn: tokenLifetimeSeconds(accessToken)
    }
  };
}

export async function login(email: string, password: string): Promise<AuthResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const result = await pool.query<UserRow & { password_hash: string }>(
    `SELECT id, email, password_hash, role, first_name, last_name, phone, status, created_at, updated_at
     FROM users
     WHERE email = $1`,
    [normalizedEmail]
  );

  const user = result.rows[0];
  if (!user || !(await comparePassword(password, user.password_hash))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (user.status !== 'active') {
    throw new AppError(403, 'ACCOUNT_INACTIVE', 'This account is inactive');
  }

  return issueTokens(user);
}

export async function refreshSession(token: string): Promise<AuthResult> {
  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Invalid or expired refresh token');
  }

  const hashed = hashToken(token);
  const stored = await pool.query<{ id: string; user_id: string; expires_at: Date; revoked_at: Date | null }>(
    `SELECT id, user_id, expires_at, revoked_at
     FROM refresh_tokens
     WHERE token_hash = $1`,
    [hashed]
  );

  const record = stored.rows[0];
  if (!record || record.revoked_at || new Date(record.expires_at).getTime() <= Date.now()) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is no longer valid');
  }

  const revoked = await pool.query(
    `UPDATE refresh_tokens
     SET revoked_at = NOW()
     WHERE id = $1 AND revoked_at IS NULL`,
    [record.id]
  );

  if (!revoked.rowCount) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token has already been used');
  }

  const result = await pool.query<UserRow>(
    `SELECT id, email, role, first_name, last_name, phone, status, created_at, updated_at
     FROM users
     WHERE id = $1`,
    [payload.sub]
  );

  const user = result.rows[0];
  if (!user || user.status !== 'active') {
    throw new AppError(401, 'UNAUTHORIZED', 'Account is not active');
  }

  return issueTokens(user);
}

export async function logout(token: string): Promise<void> {
  await pool.query(
    `UPDATE refresh_tokens
     SET revoked_at = NOW()
     WHERE token_hash = $1 AND revoked_at IS NULL`,
    [hashToken(token)]
  );
}

export async function getMe(userId: string): Promise<UserDto> {
  const result = await pool.query<UserRow>(
    `SELECT id, email, role, first_name, last_name, phone, status, created_at, updated_at
     FROM users
     WHERE id = $1`,
    [userId]
  );

  const user = result.rows[0];
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }

  return toUserDto(user);
}
