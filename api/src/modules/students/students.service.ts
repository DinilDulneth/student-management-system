import { randomUUID } from 'node:crypto';
import { pool } from '../../db/pool.js';
import type { UserStatus } from '../../types/index.js';
import { AppError } from '../../utils/errors.js';
import { paginationMeta, paginationOffset } from '../../utils/pagination.js';
import { hashPassword } from '../../utils/password.js';
import { buildSetClause } from '../../utils/sql.js';

export interface StudentRow {
  id: string;
  user_id: string;
  student_id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  status: UserStatus;
  date_of_birth: Date | string | null;
  address: string | null;
  enrolled_at: Date | string;
  created_at: Date | string;
  updated_at: Date | string;
  course_count: number;
}

export interface StudentDto {
  id: string;
  userId: string;
  studentId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  status: UserStatus;
  dateOfBirth: string | null;
  address: string | null;
  enrolledAt: string;
  createdAt: string;
  updatedAt: string;
  courseCount: number;
}

export interface StudentListQuery {
  page: number;
  limit: number;
  search?: string;
  courseId?: string;
  status?: UserStatus;
  sort?: 'name' | 'studentId' | 'email' | 'createdAt';
  order?: 'asc' | 'desc';
}

export interface CreateStudentInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  studentId: string;
  phone?: string;
  dateOfBirth?: string;
  address?: string;
  status?: UserStatus;
}

export interface UpdateStudentInput {
  email?: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  studentId?: string;
  phone?: string;
  dateOfBirth?: string;
  address?: string;
  status?: UserStatus;
}

const selectColumns = `
  s.id, s.user_id, s.student_id, s.date_of_birth, s.address, s.enrolled_at, s.created_at, s.updated_at,
  u.email, u.first_name, u.last_name, u.phone, u.status,
  COALESCE(ec.course_count, 0)::int AS course_count
`;

const selectJoins = `
  FROM students s
  JOIN users u ON u.id = s.user_id
  LEFT JOIN (
    SELECT student_id, COUNT(*)::int AS course_count
    FROM enrollments
    GROUP BY student_id
  ) ec ON ec.student_id = s.id
`;

const sortColumns: Record<NonNullable<StudentListQuery['sort']>, string> = {
  name: 'u.first_name',
  studentId: 's.student_id',
  email: 'u.email',
  createdAt: 's.created_at'
};

function dateOnly(value: Date | string | null): string | null {
  if (!value) {
    return null;
  }
  return new Date(value).toISOString().slice(0, 10);
}

function timestamp(value: Date | string): string {
  return new Date(value).toISOString();
}

function toStudentDto(row: StudentRow): StudentDto {
  return {
    id: row.id,
    userId: row.user_id,
    studentId: row.student_id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    phone: row.phone,
    status: row.status,
    dateOfBirth: dateOnly(row.date_of_birth),
    address: row.address,
    enrolledAt: dateOnly(row.enrolled_at) ?? timestamp(row.enrolled_at),
    createdAt: timestamp(row.created_at),
    updatedAt: timestamp(row.updated_at),
    courseCount: Number(row.course_count)
  };
}

function buildFilters(query: StudentListQuery): { where: string; values: unknown[] } {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (query.search) {
    values.push(`%${query.search}%`);
    conditions.push(`(
      u.first_name ILIKE $${values.length}
      OR u.last_name ILIKE $${values.length}
      OR u.email ILIKE $${values.length}
      OR s.student_id ILIKE $${values.length}
    )`);
  }

  if (query.courseId) {
    values.push(query.courseId);
    conditions.push(`EXISTS (
      SELECT 1 FROM enrollments en
      WHERE en.student_id = s.id AND en.course_id = $${values.length}
    )`);
  }

  if (query.status) {
    values.push(query.status);
    conditions.push(`u.status = $${values.length}`);
  }

  return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', values };
}

export async function listStudents(query: StudentListQuery) {
  const { where, values } = buildFilters(query);
  const counted = await pool.query<{ total: number }>(
    `SELECT COUNT(*)::int AS total ${selectJoins} ${where}`,
    values
  );

  const orderColumn = sortColumns[query.sort ?? 'createdAt'];
  const direction = query.order === 'asc' ? 'ASC' : 'DESC';
  const limitIndex = values.length + 1;
  const offsetIndex = values.length + 2;

  const result = await pool.query<StudentRow>(
    `SELECT ${selectColumns} ${selectJoins} ${where}
     ORDER BY ${orderColumn} ${direction}, s.id ASC
     LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
    [...values, query.limit, paginationOffset(query.page, query.limit)]
  );

  return {
    items: result.rows.map(toStudentDto),
    meta: paginationMeta(counted.rows[0]?.total ?? 0, query.page, query.limit)
  };
}

export async function getStudent(id: string): Promise<StudentDto> {
  const result = await pool.query<StudentRow>(`SELECT ${selectColumns} ${selectJoins} WHERE s.id = $1`, [id]);
  const student = result.rows[0];
  if (!student) {
    throw new AppError(404, 'STUDENT_NOT_FOUND', 'Student not found');
  }
  return toStudentDto(student);
}

export async function createStudent(input: CreateStudentInput): Promise<StudentDto> {
  const client = await pool.connect();
  const studentId = randomUUID();

  try {
    await client.query('BEGIN');

    const userId = randomUUID();
    await client.query(
      `INSERT INTO users (id, email, password_hash, role, first_name, last_name, phone, status)
       VALUES ($1, $2, $3, 'student', $4, $5, $6, $7)`,
      [
        userId,
        input.email.trim().toLowerCase(),
        await hashPassword(input.password),
        input.firstName,
        input.lastName,
        input.phone ?? null,
        input.status ?? 'active'
      ]
    );

    await client.query(
      `INSERT INTO students (id, user_id, student_id, date_of_birth, address, enrolled_at)
       VALUES ($1, $2, $3, $4, $5, CURRENT_DATE)`,
      [studentId, userId, input.studentId.trim(), input.dateOfBirth ?? null, input.address ?? null]
    );

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  return getStudent(studentId);
}

export async function updateStudent(id: string, input: UpdateStudentInput): Promise<StudentDto> {
  const existing = await getStudent(id);

  const userValues: Record<string, unknown> = {
    email: input.email?.trim().toLowerCase(),
    first_name: input.firstName,
    last_name: input.lastName,
    phone: input.phone,
    status: input.status,
    password_hash: input.password ? await hashPassword(input.password) : undefined
  };

  const studentValues: Record<string, unknown> = {
    student_id: input.studentId?.trim(),
    date_of_birth: input.dateOfBirth,
    address: input.address
  };

  const userUpdate = buildSetClause(userValues, ['email', 'first_name', 'last_name', 'phone', 'status', 'password_hash']);
  const studentUpdate = buildSetClause(studentValues, ['student_id', 'date_of_birth', 'address']);

  if (!userUpdate.clause && !studentUpdate.clause) {
    throw new AppError(400, 'NO_UPDATES', 'At least one field must be provided');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (userUpdate.clause) {
      await client.query(
        `UPDATE users SET ${userUpdate.clause}, updated_at = NOW() WHERE id = $${userUpdate.params.length + 1}`,
        [...userUpdate.params, existing.userId]
      );
    }

    if (studentUpdate.clause) {
      await client.query(
        `UPDATE students SET ${studentUpdate.clause}, updated_at = NOW() WHERE id = $${studentUpdate.params.length + 1}`,
        [...studentUpdate.params, id]
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  return getStudent(id);
}

export async function deleteStudent(id: string): Promise<void> {
  const student = await getStudent(id);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM students WHERE id = $1', [id]);
    await client.query('DELETE FROM users WHERE id = $1', [student.userId]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export async function exportStudentsCsv(): Promise<string> {
  const result = await pool.query<StudentRow>(
    `SELECT ${selectColumns} ${selectJoins} ORDER BY s.student_id ASC`
  );

  const header = [
    'Student ID', 'First Name', 'Last Name', 'Email', 'Phone', 'Status',
    'Date of Birth', 'Address', 'Courses', 'Enrolled At'
  ].map(csvCell).join(',');

  const rows = result.rows.map((row) =>
    [
      row.student_id,
      row.first_name,
      row.last_name,
      row.email,
      row.phone,
      row.status,
      dateOnly(row.date_of_birth),
      row.address,
      row.course_count,
      dateOnly(row.enrolled_at)
    ].map(csvCell).join(',')
  );

  return [header, ...rows].join('\r\n');
}
