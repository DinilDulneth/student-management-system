import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { paginationSchema } from '../../utils/pagination.js';
import { asyncHandler } from '../../utils/http.js';
import { writeAudit } from '../../utils/audit.js';
import { createCourse, deleteCourse, getCourse, listCourses, updateCourse } from './courses.service.js';

const optionalSearch = z.string().trim().max(100).optional().transform((value) => value || undefined);

const listCoursesSchema = paginationSchema.extend({
  search: optionalSearch,
  category: z.string().trim().max(80).optional().transform((value) => value || undefined),
  status: z.enum(['active', 'inactive']).optional(),
  sort: z.enum(['code', 'title', 'credits', 'createdAt', 'enrollments']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc')
});

const createCourseSchema = z.object({
  code: z.string().trim().min(2).max(30),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional(),
  credits: z.coerce.number().int().min(1).max(12),
  instructor: z.string().trim().max(120).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  status: z.enum(['active', 'inactive']).default('active')
});

const updateCourseSchema = z.object({
  code: z.string().trim().min(2).max(30).optional(),
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  credits: z.coerce.number().int().min(1).max(12).optional(),
  instructor: z.string().trim().max(120).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  status: z.enum(['active', 'inactive']).optional()
}).refine((value) => Object.keys(value).length > 0, {
  message: 'At least one field must be provided'
});

const idSchema = z.object({ id: z.uuid() });

export const coursesRouter = Router();

coursesRouter.use(authenticate);

coursesRouter.get(
  '/',
  validate(listCoursesSchema, 'query'),
  asyncHandler(async (req, res) => {
    const result = await listCourses(req.query as never);
    res.json(result);
  })
);

coursesRouter.get(
  '/:id',
  validate(idSchema, 'params'),
  asyncHandler(async (req, res) => {
    const course = await getCourse(req.params.id);
    res.json({ course });
  })
);

coursesRouter.post(
  '/',
  requireRole('admin'),
  validate(createCourseSchema),
  asyncHandler(async (req, res) => {
    const course = await createCourse(req.body);
    await writeAudit(req, 'create', 'course', course.id, { code: course.code });
    res.status(201).json({ course });
  })
);

coursesRouter.patch(
  '/:id',
  requireRole('admin'),
  validate(idSchema, 'params'),
  validate(updateCourseSchema),
  asyncHandler(async (req, res) => {
    const course = await updateCourse(req.params.id, req.body);
    await writeAudit(req, 'update', 'course', course.id, { changes: Object.keys(req.body) });
    res.json({ course });
  })
);

coursesRouter.delete(
  '/:id',
  requireRole('admin'),
  validate(idSchema, 'params'),
  asyncHandler(async (req, res) => {
    await deleteCourse(req.params.id);
    await writeAudit(req, 'delete', 'course', req.params.id);
    res.status(204).end();
  })
);
