import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';

const app = createApp();

async function login(email: string, password: string) {
  const response = await request(app).post('/api/v1/auth/login').send({ email, password });
  assert.equal(response.status, 200);
  assert.equal(typeof response.body.tokens?.accessToken, 'string');
  assert.equal(typeof response.body.tokens?.refreshToken, 'string');
  return response.body as {
    user: { id: string; email: string; role: 'admin' | 'student' };
    tokens: { accessToken: string; refreshToken: string; expiresIn: number };
  };
}

function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

test('GET /health returns service status', async () => {
  const response = await request(app).get('/health');
  assert.equal(response.status, 200);
  assert.equal(response.body.status, 'ok');
  assert.equal(typeof response.body.timestamp, 'string');
});

test('POST /api/v1/auth/login rejects invalid credentials', async () => {
  const response = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@ymba.edu', password: 'wrong-password' });

  assert.equal(response.status, 401);
  assert.equal(response.body.error.code, 'INVALID_CREDENTIALS');
});

test('admin can access protected profile, stats and student list', async () => {
  const session = await login('admin@ymba.edu', 'Admin@123');

  const me = await request(app).get('/api/v1/auth/me').set(bearer(session.tokens.accessToken));
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, 'admin@ymba.edu');
  assert.equal(me.body.user.role, 'admin');

  const stats = await request(app).get('/api/v1/admin/stats').set(bearer(session.tokens.accessToken));
  assert.equal(stats.status, 200);
  assert.equal(stats.body.stats.students, 5);
  assert.equal(stats.body.stats.courses, 6);
  assert.equal(stats.body.stats.enrollments, 13);

  const students = await request(app)
    .get('/api/v1/students?page=1&limit=3')
    .set(bearer(session.tokens.accessToken));
  assert.equal(students.status, 200);
  assert.equal(students.body.items.length, 3);
  assert.equal(students.body.meta.total, 5);
  assert.equal(students.body.meta.totalPages, 2);
});

test('admin can list courses and export students CSV', async () => {
  const session = await login('admin@ymba.edu', 'Admin@123');

  const courses = await request(app)
    .get('/api/v1/courses?page=1&limit=10')
    .set(bearer(session.tokens.accessToken));
  assert.equal(courses.status, 200);
  assert.equal(courses.body.meta.total, 6);

  const csv = await request(app)
    .get('/api/v1/students/export.csv')
    .set(bearer(session.tokens.accessToken));
  assert.equal(csv.status, 200);
  assert.match(csv.headers['content-type'], /text\/csv/);
  assert.match(csv.text, /"Student ID","First Name","Last Name","Email"/);
  assert.match(csv.text, /"STU-2026-001","Nimal","Perera"/);
});

test('student can read own courses but cannot access admin endpoints', async () => {
  const session = await login('nimal@student.ymba.edu', 'Student@123');

  const courses = await request(app)
    .get('/api/v1/me/courses')
    .set(bearer(session.tokens.accessToken));
  assert.equal(courses.status, 200);
  assert.equal(courses.body.courses.length, 3);

  const stats = await request(app)
    .get('/api/v1/admin/stats')
    .set(bearer(session.tokens.accessToken));
  assert.equal(stats.status, 403);
  assert.equal(stats.body.error.code, 'FORBIDDEN');
});

test('refresh token rotates once and rejects reuse', async () => {
  const session = await login('admin@ymba.edu', 'Admin@123');

  const refreshed = await request(app)
    .post('/api/v1/auth/refresh')
    .send({ refreshToken: session.tokens.refreshToken });
  assert.equal(refreshed.status, 200);
  assert.notEqual(refreshed.body.tokens.refreshToken, session.tokens.refreshToken);

  const reused = await request(app)
    .post('/api/v1/auth/refresh')
    .send({ refreshToken: session.tokens.refreshToken });
  assert.equal(reused.status, 401);
  assert.equal(reused.body.error.code, 'INVALID_REFRESH_TOKEN');

  const me = await request(app)
    .get('/api/v1/auth/me')
    .set(bearer(refreshed.body.tokens.accessToken));
  assert.equal(me.status, 200);
});

test('logout revokes the refresh token', async () => {
  const session = await login('admin@ymba.edu', 'Admin@123');

  const logout = await request(app)
    .post('/api/v1/auth/logout')
    .send({ refreshToken: session.tokens.refreshToken });
  assert.equal(logout.status, 204);

  const refreshed = await request(app)
    .post('/api/v1/auth/refresh')
    .send({ refreshToken: session.tokens.refreshToken });
  assert.equal(refreshed.status, 401);
});

after(async () => {
  await pool.end();
});
