import type { Request } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const message = {
  error: {
    code: 'RATE_LIMITED',
    message: 'Too many requests. Please try again later.'
  }
};

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'test' ? 1000 : 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message,
  keyGenerator: (req: Request) => req.ip ?? 'unknown'
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'test' ? 1000 : 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message,
  keyGenerator: (req: Request) => req.ip ?? 'unknown'
});
