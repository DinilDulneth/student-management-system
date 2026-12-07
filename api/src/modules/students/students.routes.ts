import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { paginationSchema } from '../../utils/pagination.js';
import { asyncHandler } from '../../utils/http.js';
import { writeAudit } from '../../utils/audit.js';
import {
  createStudent,
  deleteStudent,
  exportStudentsCsv,
  getStudent,
  listStudents,
  updateStudent
} from './students.service.js';

const optionalSearch = z.string().trim().max(100).optional().transform((value) => value || undefined);

const listStudentsSchema = paginationSchema.extend({
  search: optionalSearch,
  courseId: z.uuid().optional(),
  status: z.enum(['active', 'inactive']).optional(),
  sort: z.enum(['name', 'studentId', 'email', 'createdAt']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc')
});

const createStudentSchema = z.object({
  email: z.email().max(255),
  password: z.string().min(8).max(128),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  studentId: z.string().trim().min(3).max(50),
  phone: z.string().trim().max(30).optional(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  address: z.string().trim().max(500).optional(),
  status: z.enum(['active', 'inactive']).default('active')
});

const updateStudentSchema = z.object({
  email: z.email().max(255).optional(),
  password: z.string().min(8).max(128).optional(),
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
  studentId: z.string().trim().min(3).max(50).optional(),
  phone: z.string().trim().max(30).optional(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  address: z.string().trim().max(500).optional(),
  status: z.enum(['active', 'inactive']).optional()
}).refine((value) => Object.keys(value).length > 0, {
  message: 'At least one field must be provided'
});

const idSchema = z.object({ id: z.uuid() });

export const studentsRouter = Router();

studentsRouter.use(authenticate, requireRole('admin'));

studentsRouter.get(
  '/export.csv',
  asyncHandler(async (_req, res) => {
    const csv = await exportStudentsCsv();
    res
      .status(200)
      .type('text/csv')
      .set('Content-Disposition', 'attachment; filename="students.csv"')
      .send(csv);
  })
);

studentsRouter.get(
  '/',
  validate(listStudentsSchema, 'query'),
  asyncHandler(async (req, res) => {
    const result = await listStudents(req.query as never);
    res.json(result);
  })
);

studentsRouter.get(
  '/:id',
  validate(idSchema, 'params'),
  asyncHandler(async (req, res) => {
    const student = await getStudent(req.params.id);
    res.json({ student });
  })
);

studentsRouter.post(
  '/',
  validate(createStudentSchema),
  asyncHandler(async (req, res) => {
    const student = await createStudent(req.body);
    await writeAudit(req, 'create', 'student', student.id, { email: student.email, studentId: student.studentId });
    res.status(201).json({ student });
  })
);

studentsRouter.patch(
  '/:id',
  validate(idSchema, 'params'),
  validate(updateStudentSchema),
  asyncHandler(async (req, res) => {
    const student = await updateStudent(req.params.id, req.body);
    await writeAudit(req, 'update', 'student', student.id, { changes: Object.keys(req.body) });
    res.json({ student });
  })
);

studentsRouter.delete(
  '/:id',
  validate(idSchema, 'params'),
  asyncHandler(async (req, res) => {
    const student = await deleteStudent(req.params.id);
    await writeAudit(req, 'delete', 'student', req.params.id);
    res.status(204).end();
  })
);
