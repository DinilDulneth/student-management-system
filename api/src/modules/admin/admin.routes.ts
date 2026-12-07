import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/http.js';
import { pool } from '../../db/pool.js';
import { paginationSchema } from '../../utils/pagination.js';
import { validate } from '../../middleware/validate.js';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole('admin'));

adminRouter.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const result = await pool.query<{
      students: number;
      active_students: number;
      courses: number;
      active_courses: number;
      enrollments: number;
      active_enrollments: number;
      completed_enrollments: number;
      admins: number;
    }>(`
      SELECT
        (SELECT COUNT(*)::int FROM students) AS students,
        (SELECT COUNT(*)::int FROM users WHERE role = 'student' AND status = 'active') AS active_students,
        (SELECT COUNT(*)::int FROM courses) AS courses,
        (SELECT COUNT(*)::int FROM courses WHERE status = 'active') AS active_courses,
        (SELECT COUNT(*)::int FROM enrollments) AS enrollments,
        (SELECT COUNT(*)::int FROM enrollments WHERE status = 'active') AS active_enrollments,
        (SELECT COUNT(*)::int FROM enrollments WHERE status = 'completed') AS completed_enrollments,
        (SELECT COUNT(*)::int FROM users WHERE role = 'admin') AS admins
    `);

    const categories = await pool.query<{ category: string; count: number }>(`
      SELECT c.category, COUNT(*)::int AS count
      FROM enrollments e
      JOIN courses c ON c.id = e.course_id
      WHERE e.status = 'active'
      GROUP BY c.category
      ORDER BY count DESC, c.category ASC
    `);

    const row = result.rows[0];
    res.json({
      stats: {
        students: row.students,
        activeStudents: row.active_students,
        courses: row.courses,
        activeCourses: row.active_courses,
        enrollments: row.enrollments,
        activeEnrollments: row.active_enrollments,
        completedEnrollments: row.completed_enrollments,
        admins: row.admins
      },
      enrollmentsByCategory: categories.rows.map((item) => ({
        category: item.category,
        count: Number(item.count)
      }))
    });
  })
);

adminRouter.get(
  '/audit-logs',
  validate(paginationSchema, 'query'),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page);
    const limit = Number(req.query.limit);
    const offset = (page - 1) * limit;

    const counted = await pool.query<{ total: number }>('SELECT COUNT(*)::int AS total FROM audit_logs');
    const result = await pool.query<{
      id: string;
      user_email: string | null;
      action: string;
      entity: string;
      entity_id: string | null;
      details: Record<string, unknown>;
      created_at: Date | string;
    }>(
      `SELECT a.id, u.email AS user_email, a.action, a.entity, a.entity_id, a.details, a.created_at
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    const total = counted.rows[0]?.total ?? 0;
    res.json({
      items: result.rows.map((row) => ({
        id: row.id,
        userEmail: row.user_email,
        action: row.action,
        entity: row.entity,
        entityId: row.entity_id,
        details: row.details,
        createdAt: new Date(row.created_at).toISOString()
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        hasNext: page * limit < total,
        hasPrevious: page > 1
      }
    });
  })
);
