import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/http.js';
import { getMyCourses } from '../enrollments/enrollments.service.js';
import { changePassword, getProfile, updateProfile } from './profile.service.js';

const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  studentId: z.string().trim().min(3).max(50).optional(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  address: z.string().trim().max(500).optional()
}).refine((value) => Object.keys(value).length > 0, {
  message: 'At least one field must be provided'
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(8).max(128),
  newPassword: z.string().min(8).max(128)
});

export const profileRouter = Router();

profileRouter.use(authenticate);

profileRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const profile = await getProfile(req.user!.id);
    res.json(profile);
  })
);

profileRouter.get(
  '/courses',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const courses = await getMyCourses(req.user!.id);
    res.json({ courses });
  })
);

profileRouter.patch(
  '/',
  validate(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const profile = await updateProfile(req.user!.id, req.body);
    res.json(profile);
  })
);

profileRouter.patch(
  '/password',
  validate(changePasswordSchema),
  asyncHandler(async (req, res) => {
    await changePassword(req.user!.id, req.body.currentPassword, req.body.newPassword);
    res.status(204).end();
  })
);
