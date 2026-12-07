import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import { pool } from '../db/pool.js';

export async function writeAudit(
  req: Request,
  action: string,
  entity: string,
  entityId?: string,
  details: Record<string, unknown> = {}
): Promise<void> {
  await pool.query(
    `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [randomUUID(), req.user?.id ?? null, action, entity, entityId ?? null, JSON.stringify(details)]
  );
}
