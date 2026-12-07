'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Pagination } from '@/components/Pagination';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, errorMessage } from '@/lib/api';
import type { Course, ListResponse, Student } from '@/lib/types';

interface StudentFormState {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  studentId: string;
  phone: string;
  dateOfBirth: string;
  address: string;
  status: 'active' | 'inactive';
}

const emptyForm: StudentFormState = {
  email: '',
  password: '',
  firstName: '',
  lastName: '',
  studentId: '',
  phone: '',
  dateOfBirth: '',
  address: '',
  status: 'active'
};

export default function StudentsPage() {
  const [data, setData] = useState<ListResponse<Student> | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [sort, setSort] = useState('createdAt');
  const [order, setOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<StudentFormState>(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [enrollTarget, setEnrollTarget] = useState<Student | null>(null);
  const [enrollCourse, setEnrollCourse] = useState('');
  const [enrollError, setEnrollError] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '10', sort, order });
    if (search) params.set('search', search);
    if (statusFilter) params.set('status', statusFilter);
    if (courseFilter) params.set('courseId', courseFilter);

    try {
      const result = await apiFetch<ListResponse<Student>>(`/students?${params.toString()}`);
      setData(result);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, courseFilter, sort, order]);

  useEffect(() => {
    const timer = setTimeout(loadStudents, 250);
    return () => clearTimeout(timer);
  }, [loadStudents]);

  useEffect(() => {
    apiFetch<ListResponse<Course>>('/courses?limit=100')
      .then((result) => setCourses(result.items))
      .catch(() => setCourses([]));
  }, []);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(student: Student) {
    setEditing(student);
    setForm({
      email: student.email,
      password: '',
      firstName: student.firstName,
      lastName: student.lastName,
      studentId: student.studentId,
      phone: student.phone ?? '',
      dateOfBirth: student.dateOfBirth ?? '',
      address: student.address ?? '',
      status: student.status
    });
    setFormError('');
    setFormOpen(true);
  }

  function updateField<K extends keyof StudentFormState>(key: K, value: StudentFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');

    if (!editing && form.password.length < 8) {
      setFormError('A password of at least 8 characters is required for a new student.');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        email: form.email,
        firstName: form.firstName,
        lastName: form.lastName,
        status: form.status
      };
      if (form.password) payload.password = form.password;
      if (form.studentId) payload.studentId = form.studentId;
      if (form.phone) payload.phone = form.phone;
      if (form.dateOfBirth) payload.dateOfBirth = form.dateOfBirth;
      if (form.address) payload.address = form.address;

      if (editing) {
        await apiFetch(`/students/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      } else {
        await apiFetch('/students', { method: 'POST', body: JSON.stringify(payload) });
      }

      setFormOpen(false);
      setNotice(editing ? 'Student updated successfully.' : 'Student created successfully.');
      await loadStudents();
    } catch (requestError) {
      setFormError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(student: Student) {
    if (!window.confirm(`Delete ${student.firstName} ${student.lastName}? This also removes their login and enrollments.`)) {
      return;
    }

    setBusyId(student.id);
    setError('');
    try {
      await apiFetch(`/students/${student.id}`, { method: 'DELETE' });
      setNotice('Student deleted.');
      await loadStudents();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  }

  async function handleEnroll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enrollTarget || !enrollCourse) {
      setEnrollError('Select a course to continue.');
      return;
    }

    setEnrolling(true);
    setEnrollError('');
    try {
      await apiFetch('/enrollments', {
        method: 'POST',
        body: JSON.stringify({ studentId: enrollTarget.id, courseId: enrollCourse })
      });
      setEnrollTarget(null);
      setEnrollCourse('');
      setNotice('Student enrolled successfully.');
      await loadStudents();
    } catch (requestError) {
      setEnrollError(errorMessage(requestError));
    } finally {
      setEnrolling(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <span className="eyebrow">People</span>
          <h1>Students</h1>
          <p>Create accounts, update details, enroll students and export records.</p>
        </div>
        <div className="actions">
          <a href="/api/students/export.csv" className="btn btn-soft">Export CSV</a>
          <button type="button" className="btn btn-primary" onClick={openCreate}>New student</button>
        </div>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="toolbar">
          <div className="field grow">
            <label htmlFor="student-search">Search</label>
            <input
              id="student-search"
              className="input"
              placeholder="Name, email or student ID"
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            />
          </div>
          <div className="field">
            <label htmlFor="student-status">Status</label>
            <select id="student-status" className="select" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="student-course">Course</label>
            <select id="student-course" className="select" value={courseFilter} onChange={(event) => { setCourseFilter(event.target.value); setPage(1); }}>
              <option value="">All courses</option>
              {courses.map((course) => <option key={course.id} value={course.id}>{course.code} · {course.title}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="student-sort">Sort</label>
            <select id="student-sort" className="select" value={`${sort}:${order}`} onChange={(event) => {
              const [nextSort, nextOrder] = event.target.value.split(':');
              setSort(nextSort);
              setOrder(nextOrder);
              setPage(1);
            }}>
              <option value="createdAt:desc">Newest first</option>
              <option value="name:asc">Name A–Z</option>
              <option value="studentId:asc">Student ID</option>
              <option value="email:asc">Email A–Z</option>
            </select>
          </div>
        </div>

        {loading && !data ? (
          <div className="state-panel"><div className="spinner" /><p>Loading students…</p></div>
        ) : data && data.items.length === 0 ? (
          <div className="empty-state"><strong>No students found</strong>Try clearing the filters or create a new student.</div>
        ) : data ? (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Student ID</th>
                    <th>Contact</th>
                    <th>Courses</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((student) => (
                    <tr key={student.id}>
                      <td>
                        <div className="cell-title">{student.firstName} {student.lastName}</div>
                        <div className="cell-sub">{student.email}</div>
                      </td>
                      <td>{student.studentId}</td>
                      <td>{student.phone || '—'}</td>
                      <td>{student.courseCount}</td>
                      <td><StatusBadge status={student.status} /></td>
                      <td>
                        <div className="actions">
                          <button type="button" className="btn btn-soft btn-sm" onClick={() => openEdit(student)}>Edit</button>
                          <button type="button" className="btn btn-soft btn-sm" onClick={() => { setEnrollTarget(student); setEnrollCourse(''); setEnrollError(''); }}>Enroll</button>
                          <button type="button" className="btn btn-danger btn-sm" disabled={busyId === student.id} onClick={() => handleDelete(student)}>
                            {busyId === student.id ? 'Deleting…' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={data.meta} onPageChange={setPage} />
          </>
        ) : null}
      </div>

      <Modal open={formOpen} title={editing ? 'Edit student' : 'New student'} onClose={() => setFormOpen(false)} wide>
        <form onSubmit={handleSubmit}>
          {formError && <div className="alert alert-error">{formError}</div>}
          <div className="form-grid">
            <div className="field"><label>First name</label><input className="input" value={form.firstName} onChange={(event) => updateField('firstName', event.target.value)} required /></div>
            <div className="field"><label>Last name</label><input className="input" value={form.lastName} onChange={(event) => updateField('lastName', event.target.value)} required /></div>
            <div className="field"><label>Email</label><input className="input" type="email" value={form.email} onChange={(event) => updateField('email', event.target.value)} required /></div>
            <div className="field"><label>Student ID</label><input className="input" value={form.studentId} onChange={(event) => updateField('studentId', event.target.value)} placeholder="STU-2026-006" required={!editing} /></div>
            <div className="field"><label>{editing ? 'New password (optional)' : 'Password'}</label><input className="input" type="password" value={form.password} onChange={(event) => updateField('password', event.target.value)} minLength={8} required={!editing} /></div>
            <div className="field"><label>Phone</label><input className="input" value={form.phone} onChange={(event) => updateField('phone', event.target.value)} /></div>
            <div className="field"><label>Date of birth</label><input className="input" type="date" value={form.dateOfBirth} onChange={(event) => updateField('dateOfBirth', event.target.value)} /></div>
            <div className="field"><label>Status</label><select className="select" value={form.status} onChange={(event) => updateField('status', event.target.value as StudentFormState['status'])}><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
            <div className="field full"><label>Address</label><textarea className="textarea" value={form.address} onChange={(event) => updateField('address', event.target.value)} /></div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-soft" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create student'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={enrollTarget !== null} title={`Enroll ${enrollTarget?.firstName ?? ''} ${enrollTarget?.lastName ?? ''}`} onClose={() => setEnrollTarget(null)}>
        <form onSubmit={handleEnroll}>
          {enrollError && <div className="alert alert-error">{enrollError}</div>}
          <div className="field">
            <label>Course</label>
            <select className="select" value={enrollCourse} onChange={(event) => setEnrollCourse(event.target.value)} required>
              <option value="">Select a course</option>
              {courses.map((course) => <option key={course.id} value={course.id}>{course.code} · {course.title} ({course.credits} credits)</option>)}
            </select>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-soft" onClick={() => setEnrollTarget(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={enrolling}>{enrolling ? 'Enrolling…' : 'Enroll student'}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
