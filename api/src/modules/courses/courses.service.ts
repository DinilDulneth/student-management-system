import { randomUUID } from 'node:crypto';
import { pool } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import { paginationMeta, paginationOffset } from '../../utils/pagination.js';
import { buildSetClause } from '../../utils/sql.js';

export interface CourseRow {
  id: string;
  code: string;
  title: string;
  description: string;
  credits: number;
  instructor: string;
  category: string;
  status: 'active' | 'inactive';
  created_at: Date | string;
  updated_at: Date | string;
  enrollment_count: number;
}

export interface CourseDto {
  id: string;
  code: string;
  title: string;
  description: string;
  credits: number;
  instructor: string;
  category: string;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
  enrollmentCount: number;
}

export interface CourseListQuery {
  page: number;
  limit: number;
  search?: string;
  category?: string;
  status?: 'active' | 'inactive';
  sort?: 'code' | 'title' | 'credits' | 'createdAt' | 'enrollments';
  order?: 'asc' | 'desc';
}

export interface CreateCourseInput {
  code: string;
  title: string;
  description?: string;
  credits: number;
  instructor?: string;
  category?: string;
  status?: 'active' | 'inactive';
}

export interface UpdateCourseInput {
  code?: string;
  title?: string;
  description?: string;
  credits?: number;
  instructor?: string;
  category?: string;
  status?: 'active' | 'inactive';
}

const selectColumns = `
  c.id, c.code, c.title, c.description, c.credits, c.instructor, c.category, c.status,
  c.created_at, c.updated_at, COALESCE(ec.enrollment_count, 0)::int AS enrollment_count
`;

const selectJoins = `
  FROM courses c
  LEFT JOIN (
    SELECT course_id, COUNT(*)::int AS enrollment_count
    FROM enrollments
    GROUP BY course_id
  ) ec ON ec.course_id = c.id
`;

const sortColumns: Record<NonNullable<CourseListQuery['sort']>, string> = {
  code: 'c.code',
  title: 'c.title',
  credits: 'c.credits',
  createdAt: 'c.created_at',
  enrollments: 'ec.enrollment_count'
};

function toCourseDto(row: CourseRow): CourseDto {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description,
    credits: Number(row.credits),
    instructor: row.instructor,
    category: row.category,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    enrollmentCount: Number(row.enrollment_count)
  };
}

function buildFilters(query: CourseListQuery): { where: string; values: unknown[] } {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (query.search) {
    values.push(`%${query.search}%`);
    conditions.push(`(
      c.code ILIKE $${values.length}
      OR c.title ILIKE $${values.length}
      OR c.instructor ILIKE $${values.length}
      OR c.description ILIKE $${values.length}
    )`);
  }

  if (query.category) {
    values.push(query.category);
    conditions.push(`c.category = $${values.length}`);
  }

  if (query.status) {
    values.push(query.status);
    conditions.push(`c.status = $${values.length}`);
  }

  return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', values };
}

export async function listCourses(query: CourseListQuery) {
  const { where, values } = buildFilters(query);
  const counted = await pool.query<{ total: number }>(
    `SELECT COUNT(*)::int AS total ${selectJoins} ${where}`,
    values
  );

  const orderColumn = sortColumns[query.sort ?? 'createdAt'];
  const direction = query.order === 'asc' ? 'ASC' : 'DESC';
  const limitIndex = values.length + 1;
  const offsetIndex = values.length + 2;

  const result = await pool.query<CourseRow>(
    `SELECT ${selectColumns} ${selectJoins} ${where}
     ORDER BY ${orderColumn} ${direction}, c.id ASC
     LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
    [...values, query.limit, paginationOffset(query.page, query.limit)]
  );

  return {
    items: result.rows.map(toCourseDto),
    meta: paginationMeta(counted.rows[0]?.total ?? 0, query.page, query.limit)
  };
}

export async function getCourse(id: string): Promise<CourseDto> {
  const result = await pool.query<CourseRow>(`SELECT ${selectColumns} ${selectJoins} WHERE c.id = $1`, [id]);
  const course = result.rows[0];
  if (!course) {
    throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');
  }
  return toCourseDto(course);
}

export async function createCourse(input: CreateCourseInput): Promise<CourseDto> {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO courses (id, code, title, description, credits, instructor, category, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [
      randomUUID(),
      input.code.trim().toUpperCase(),
      input.title.trim(),
      input.description?.trim() ?? '',
      input.credits,
      input.instructor?.trim() ?? '',
      input.category?.trim() ?? 'General',
      input.status ?? 'active'
    ]
  );

  return getCourse(result.rows[0].id);
}

export async function updateCourse(id: string, input: UpdateCourseInput): Promise<CourseDto> {
  await getCourse(id);

  const values: Record<string, unknown> = {
    code: input.code?.trim().toUpperCase(),
    title: input.title?.trim(),
    description: input.description?.trim(),
    credits: input.credits,
    instructor: input.instructor?.trim(),
    category: input.category?.trim(),
    status: input.status
  };

  const update = buildSetClause(values, ['code', 'title', 'description', 'credits', 'instructor', 'category', 'status']);
  if (!update.clause) {
    throw new AppError(400, 'NO_UPDATES', 'At least one field must be provided');
  }

  await pool.query(
    `UPDATE courses SET ${update.clause}, updated_at = NOW() WHERE id = $${update.params.length + 1}`,
    [...update.params, id]
  );

  return getCourse(id);
}

export async function deleteCourse(id: string): Promise<void> {
  const result = await pool.query('DELETE FROM courses WHERE id = $1', [id]);
  if (!result.rowCount) {
    throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');
  }
}
