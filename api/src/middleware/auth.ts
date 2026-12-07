import type { RequestHandler } from 'express';
import { pool } from '../db/pool.js';
import type { AuthUser, Role } from '../types/index.js';
import { AppError } from '../utils/errors.js';
import { asyncHandler } from '../utils/http.js';
import { verifyAccessToken } from '../utils/jwt.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authorization = req.header('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  let payload;
  try {
    payload = verifyAccessToken(authorization.slice(7).trim());
  } catch {
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid or expired access token');
  }

  const result = await pool.query(
    `SELECT id, email, role, first_name, last_name, status
     FROM users
     WHERE id = $1`,
    [payload.sub]
  );

  const user = result.rows[0];
  if (!user || user.status !== 'active') {
    throw new AppError(401, 'UNAUTHORIZED', 'Account is not active');
  }

  const authUser: AuthUser = {
    id: user.id,
    email: user.email,
    role: user.role as Role,
    firstName: user.first_name,
    lastName: user.last_name
  };

  req.user = authUser;
  next();
});

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action'));
      return;
    }

    next();
  };
