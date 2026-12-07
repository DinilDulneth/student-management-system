import { randomUUID } from 'node:crypto';
import { pool } from '../../db/pool.js';
import type { EnrollmentStatus } from '../../types/index.js';
import { AppError } from '../../utils/errors.js';
import { paginationMeta, paginationOffset } from '../../utils/pagination.js';

export interface EnrollmentRow {
  id: string;
  student_id: string;
  course_id: string;
  status: EnrollmentStatus;
  enrolled_at: Date | string;
  created_at: Date | string;
  updated_at: Date | string;
  student_code: string;
  first_name: string;
  last_name: string;
  email: string;
  course_code: string;
  course_title: string;
}

export interface EnrollmentDto {
  id: string;
  studentId: string;
  courseId: string;
  studentCode: string;
  studentName: string;
  studentEmail: string;
  courseCode: string;
  courseTitle: string;
  status: EnrollmentStatus;
  enrolledAt: string;
}

export interface EnrollmentListQuery {
  page: number;
  limit: number;
  search?: string;
  studentId?: string;
  courseId?: string;
  status?: EnrollmentStatus;
  sort?: 'enrolledAt' | 'student' | 'course' | 'status';
  order?: 'asc' | 'desc';
}

export interface CreateEnrollmentInput {
  studentId: string;
  courseId: string;
  status?: EnrollmentStatus;
}

const selectColumns = `
  e.id, e.student_id, e.course_id, e.status, e.enrolled_at, e.created_at, e.updated_at,
  s.student_id AS student_code, u.first_name, u.last_name, u.email,
  c.code AS course_code, c.title AS course_title
`;

const selectJoins = `
  FROM enrollments e
  JOIN students s ON s.id = e.student_id
  JOIN users u ON u.id = s.user_id
  JOIN courses c ON c.id = e.course_id
`;

const sortColumns: Record<NonNullable<EnrollmentListQuery['sort']>, string> = {
  enrolledAt: 'e.enrolled_at',
  student: 'u.first_name',
  course: 'c.code',
  status: 'e.status'
};

function toEnrollmentDto(row: EnrollmentRow): EnrollmentDto {
  return {
    id: row.id,
    studentId: row.student_id,
    courseId: row.course_id,
    studentCode: row.student_code,
    studentName: `${row.first_name} ${row.last_name}`,
    studentEmail: row.email,
    courseCode: row.course_code,
    courseTitle: row.course_title,
    status: row.status,
    enrolledAt: new Date(row.enrolled_at).toISOString()
  };
}

function buildFilters(query: EnrollmentListQuery): { where: string; values: unknown[] } {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (query.search) {
    values.push(`%${query.search}%`);
    conditions.push(`(
      u.first_name ILIKE $${values.length}
      OR u.last_name ILIKE $${values.length}
      OR u.email ILIKE $${values.length}
      OR s.student_id ILIKE $${values.length}
      OR c.code ILIKE $${values.length}
      OR c.title ILIKE $${values.length}
    )`);
  }

  if (query.studentId) {
    values.push(query.studentId);
    conditions.push(`e.student_id = $${values.length}`);
  }

  if (query.courseId) {
    values.push(query.courseId);
    conditions.push(`e.course_id = $${values.length}`);
  }

  if (query.status) {
    values.push(query.status);
    conditions.push(`e.status = $${values.length}`);
  }

  return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', values };
}

export async function listEnrollments(query: EnrollmentListQuery) {
  const { where, values } = buildFilters(query);
  const counted = await pool.query<{ total: number }>(
    `SELECT COUNT(*)::int AS total ${selectJoins} ${where}`,
    values
  );

  const orderColumn = sortColumns[query.sort ?? 'enrolledAt'];
  const direction = query.order === 'asc' ? 'ASC' : 'DESC';
  const limitIndex = values.length + 1;
  const offsetIndex = values.length + 2;

  const result = await pool.query<EnrollmentRow>(
    `SELECT ${selectColumns} ${selectJoins} ${where}
     ORDER BY ${orderColumn} ${direction}, e.id ASC
     LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
    [...values, query.limit, paginationOffset(query.page, query.limit)]
  );

  return {
    items: result.rows.map(toEnrollmentDto),
    meta: paginationMeta(counted.rows[0]?.total ?? 0, query.page, query.limit)
  };
}

export async function createEnrollment(input: CreateEnrollmentInput): Promise<EnrollmentDto> {
  const student = await pool.query('SELECT 1 FROM students WHERE id = $1', [input.studentId]);
  if (!student.rowCount) {
    throw new AppError(404, 'STUDENT_NOT_FOUND', 'Student not found');
  }

  const course = await pool.query('SELECT 1 FROM courses WHERE id = $1', [input.courseId]);
  if (!course.rowCount) {
    throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');
  }

  const duplicate = await pool.query(
    'SELECT 1 FROM enrollments WHERE student_id = $1 AND course_id = $2',
    [input.studentId, input.courseId]
  );
  if (duplicate.rowCount) {
    throw new AppError(409, 'ALREADY_ENROLLED', 'Student is already enrolled in this course');
  }

  const id = randomUUID();
  await pool.query(
    `INSERT INTO enrollments (id, student_id, course_id, status)
     VALUES ($1, $2, $3, $4)`,
    [id, input.studentId, input.courseId, input.status ?? 'active']
  );

  const result = await pool.query<EnrollmentRow>(`SELECT ${selectColumns} ${selectJoins} WHERE e.id = $1`, [id]);
  return toEnrollmentDto(result.rows[0]);
}

export async function deleteEnrollment(id: string): Promise<void> {
  const result = await pool.query('DELETE FROM enrollments WHERE id = $1', [id]);
  if (!result.rowCount) {
    throw new AppError(404, 'ENROLLMENT_NOT_FOUND', 'Enrollment not found');
  }
}

export async function getMyCourses(userId: string) {
  const result = await pool.query<{
    id: string;
    code: string;
    title: string;
    credits: number;
    instructor: string;
    category: string;
    status: 'active' | 'inactive';
    enrollment_status: EnrollmentStatus;
    enrolled_at: Date | string;
  }>(
    `SELECT c.id, c.code, c.title, c.credits, c.instructor, c.category, c.status,
            e.status AS enrollment_status, e.enrolled_at
     FROM enrollments e
     JOIN students s ON s.id = e.student_id
     JOIN courses c ON c.id = e.course_id
     WHERE s.user_id = $1
     ORDER BY c.code ASC`,
    [userId]
  );

  return result.rows.map((row) => ({
    id: row.id,
    code: row.code,
    title: row.title,
    credits: Number(row.credits),
    instructor: row.instructor,
    category: row.category,
    status: row.status,
    enrollmentStatus: row.enrollment_status,
    enrolledAt: new Date(row.enrolled_at).toISOString()
  }));
}
