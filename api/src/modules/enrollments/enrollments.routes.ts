import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { paginationSchema } from '../../utils/pagination.js';
import { asyncHandler } from '../../utils/http.js';
import { writeAudit } from '../../utils/audit.js';
import { createEnrollment, deleteEnrollment, listEnrollments } from './enrollments.service.js';

const optionalSearch = z.string().trim().max(100).optional().transform((value) => value || undefined);

const listEnrollmentsSchema = paginationSchema.extend({
  search: optionalSearch,
  studentId: z.uuid().optional(),
  courseId: z.uuid().optional(),
  status: z.enum(['active', 'completed', 'dropped']).optional(),
  sort: z.enum(['enrolledAt', 'student', 'course', 'status']).default('enrolledAt'),
  order: z.enum(['asc', 'desc']).default('desc')
});

const createEnrollmentSchema = z.object({
  studentId: z.uuid(),
  courseId: z.uuid(),
  status: z.enum(['active', 'completed', 'dropped']).default('active')
});

const idSchema = z.object({ id: z.uuid() });

export const enrollmentsRouter = Router();

enrollmentsRouter.use(authenticate, requireRole('admin'));

enrollmentsRouter.get(
  '/',
  validate(listEnrollmentsSchema, 'query'),
  asyncHandler(async (req, res) => {
    const result = await listEnrollments(req.query as never);
    res.json(result);
  })
);

enrollmentsRouter.post(
  '/',
  validate(createEnrollmentSchema),
  asyncHandler(async (req, res) => {
    const enrollment = await createEnrollment(req.body);
    await writeAudit(req, 'create', 'enrollment', enrollment.id, {
      studentId: req.body.studentId,
      courseId: req.body.courseId
    });
    res.status(201).json({ enrollment });
  })
);

enrollmentsRouter.delete(
  '/:id',
  validate(idSchema, 'params'),
  asyncHandler(async (req, res) => {
    await deleteEnrollment(req.params.id);
    await writeAudit(req, 'delete', 'enrollment', req.params.id);
    res.status(204).end();
  })
);
