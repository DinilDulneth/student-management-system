import { pool } from '../../db/pool.js';
import { getMe, type UserDto } from '../auth/auth.service.js';
import { AppError } from '../../utils/errors.js';
import { comparePassword, hashPassword } from '../../utils/password.js';
import { buildSetClause } from '../../utils/sql.js';

export interface StudentProfileDto {
  id: string;
  studentId: string;
  dateOfBirth: string | null;
  address: string | null;
  enrolledAt: string;
}

export interface ProfileDto {
  user: UserDto;
  student: StudentProfileDto | null;
}

export interface UpdateProfileInput {
  firstName?: string;
  lastName?: string;
  phone?: string;
  studentId?: string;
  dateOfBirth?: string;
  address?: string;
}

interface StudentProfileRow {
  id: string;
  student_id: string;
  date_of_birth: Date | string | null;
  address: string | null;
  enrolled_at: Date | string;
}

function toStudentProfile(row: StudentProfileRow): StudentProfileDto {
  return {
    id: row.id,
    studentId: row.student_id,
    dateOfBirth: row.date_of_birth ? new Date(row.date_of_birth).toISOString().slice(0, 10) : null,
    address: row.address,
    enrolledAt: new Date(row.enrolled_at).toISOString().slice(0, 10)
  };
}

export async function getProfile(userId: string): Promise<ProfileDto> {
  const user = await getMe(userId);
  const result = await pool.query<StudentProfileRow>(
    `SELECT id, student_id, date_of_birth, address, enrolled_at FROM students WHERE user_id = $1`,
    [userId]
  );

  return {
    user,
    student: result.rows[0] ? toStudentProfile(result.rows[0]) : null
  };
}

export async function updateProfile(userId: string, input: UpdateProfileInput): Promise<ProfileDto> {
  const userUpdate = buildSetClause(
    { first_name: input.firstName, last_name: input.lastName, phone: input.phone },
    ['first_name', 'last_name', 'phone']
  );
  const studentUpdate = buildSetClause(
    { student_id: input.studentId, date_of_birth: input.dateOfBirth, address: input.address },
    ['student_id', 'date_of_birth', 'address']
  );

  if (!userUpdate.clause && !studentUpdate.clause) {
    throw new AppError(400, 'NO_UPDATES', 'At least one field must be provided');
  }

  const student = await pool.query<{ id: string }>('SELECT id FROM students WHERE user_id = $1', [userId]);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (userUpdate.clause) {
      await client.query(
        `UPDATE users SET ${userUpdate.clause}, updated_at = NOW() WHERE id = $${userUpdate.params.length + 1}`,
        [...userUpdate.params, userId]
      );
    }

    if (studentUpdate.clause && student.rows[0]) {
      await client.query(
        `UPDATE students SET ${studentUpdate.clause}, updated_at = NOW() WHERE id = $${studentUpdate.params.length + 1}`,
        [...studentUpdate.params, student.rows[0].id]
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  return getProfile(userId);
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
  const result = await pool.query<{ password_hash: string }>(
    'SELECT password_hash FROM users WHERE id = $1',
    [userId]
  );

  const user = result.rows[0];
  if (!user || !(await comparePassword(currentPassword, user.password_hash))) {
    throw new AppError(401, 'INVALID_PASSWORD', 'Current password is incorrect');
  }

  await pool.query(
    `UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1`,
    [userId, await hashPassword(newPassword)]
  );
  await pool.query(
    `UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId]
  );
}
