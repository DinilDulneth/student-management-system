import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool } from './pool.js';
import { runMigrations } from './migrate.js';

const students = [
  { email: 'nimal@student.ymba.edu', firstName: 'Nimal', lastName: 'Perera', studentId: 'STU-2026-001', phone: '+94 71 100 0001', address: 'Colombo, Sri Lanka' },
  { email: 'sanduni@student.ymba.edu', firstName: 'Sanduni', lastName: 'Silva', studentId: 'STU-2026-002', phone: '+94 71 100 0002', address: 'Kandy, Sri Lanka' },
  { email: 'kavindu@student.ymba.edu', firstName: 'Kavindu', lastName: 'Fernando', studentId: 'STU-2026-003', phone: '+94 71 100 0003', address: 'Galle, Sri Lanka' },
  { email: 'ishara@student.ymba.edu', firstName: 'Ishara', lastName: 'Jayawardena', studentId: 'STU-2026-004', phone: '+94 71 100 0004', address: 'Kurunegala, Sri Lanka' },
  { email: 'dilan@student.ymba.edu', firstName: 'Dilan', lastName: 'Wickramasinghe', studentId: 'STU-2026-005', phone: '+94 71 100 0005', address: 'Negombo, Sri Lanka' }
];

const courses = [
  { code: 'CS101', title: 'Introduction to Computer Science', description: 'Foundations of programming and computing.', credits: 3, instructor: 'Dr. Anusha Ray', category: 'Computer Science' },
  { code: 'CS201', title: 'Data Structures and Algorithms', description: 'Linear and non-linear structures with complexity analysis.', credits: 4, instructor: 'Mr. Ruwan Pathirana', category: 'Computer Science' },
  { code: 'CS220', title: 'Database Systems', description: 'Relational design, SQL and transaction management.', credits: 4, instructor: 'Ms. Nethmi De Silva', category: 'Computer Science' },
  { code: 'BM105', title: 'Business Communication', description: 'Professional writing, presentations and teamwork.', credits: 2, instructor: 'Ms. Shanthi Fernando', category: 'Business' },
  { code: 'MATH120', title: 'Applied Mathematics', description: 'Calculus and statistics for computing students.', credits: 3, instructor: 'Dr. Sunil Jayasinghe', category: 'Mathematics' },
  { code: 'ENG110', title: 'Technical English', description: 'Technical reading, documentation and reporting.', credits: 2, instructor: 'Ms. Chalani Wickramasinghe', category: 'Languages' }
];

async function seed(): Promise<void> {
  await runMigrations();

  const adminHash = await bcrypt.hash('Admin@123', 12);
  const studentHash = await bcrypt.hash('Student@123', 12);

  await pool.query(
    `INSERT INTO users (id, email, password_hash, role, first_name, last_name, phone, status)
     VALUES ($1, $2, $3, 'admin', $4, $5, $6, 'active')
     ON CONFLICT (email) DO NOTHING`,
    [randomUUID(), 'admin@ymba.edu', adminHash, 'System', 'Administrator', '+94 11 000 0000']
  );

  for (const student of students) {
    await pool.query(
      `INSERT INTO users (id, email, password_hash, role, first_name, last_name, phone, status)
       VALUES ($1, $2, $3, 'student', $4, $5, $6, 'active')
       ON CONFLICT (email) DO NOTHING`,
      [randomUUID(), student.email, studentHash, student.firstName, student.lastName, student.phone]
    );

    const user = await pool.query<{ id: string }>('SELECT id FROM users WHERE email = $1', [student.email]);

    await pool.query(
      `INSERT INTO students (id, user_id, student_id, address, enrolled_at)
       VALUES ($1, $2, $3, $4, CURRENT_DATE)
       ON CONFLICT (user_id) DO NOTHING`,
      [randomUUID(), user.rows[0].id, student.studentId, student.address]
    );
  }

  for (const course of courses) {
    await pool.query(
      `INSERT INTO courses (id, code, title, description, credits, instructor, category, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'active')
       ON CONFLICT (code) DO NOTHING`,
      [randomUUID(), course.code, course.title, course.description, course.credits, course.instructor, course.category]
    );
  }

  const studentRows = await pool.query<{ id: string }>(
    `SELECT s.id FROM students s JOIN users u ON u.id = s.user_id ORDER BY s.student_id`
  );
  const courseRows = await pool.query<{ id: string }>('SELECT id FROM courses ORDER BY code');

  if (studentRows.rowCount && courseRows.rowCount) {
    const enrollments: Array<[number, number]> = [
      [0, 0], [0, 1], [0, 2],
      [1, 0], [1, 3], [1, 4],
      [2, 1], [2, 2], [2, 5],
      [3, 0], [3, 4],
      [4, 2], [4, 3]
    ];

    for (const [studentIndex, courseIndex] of enrollments) {
      const studentId = studentRows.rows[studentIndex]?.id;
      const courseId = courseRows.rows[courseIndex]?.id;
      if (!studentId || !courseId) {
        continue;
      }

      await pool.query(
        `INSERT INTO enrollments (id, student_id, course_id, status)
         VALUES ($1, $2, $3, 'active')
         ON CONFLICT (student_id, course_id) DO NOTHING`,
        [randomUUID(), studentId, courseId]
      );
    }
  }

  console.log('Seed complete. Demo accounts: admin@ymba.edu / Admin@123, nimal@student.ymba.edu / Student@123');
  await pool.end();
}

seed().catch((error) => {
  console.error('Seed failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
