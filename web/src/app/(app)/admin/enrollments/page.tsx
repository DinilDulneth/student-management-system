'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Modal } from '@/components/Modal';
import { Pagination } from '@/components/Pagination';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, errorMessage } from '@/lib/api';
import type { Course, Enrollment, ListResponse, Student } from '@/lib/types';

export default function EnrollmentsPage() {
  const [data, setData] = useState<ListResponse<Enrollment> | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadEnrollments = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '10', sort: 'enrolledAt', order: 'desc' });
    if (search) params.set('search', search);
    if (statusFilter) params.set('status', statusFilter);

    try {
      const result = await apiFetch<ListResponse<Enrollment>>(`/enrollments?${params.toString()}`);
      setData(result);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(loadEnrollments, 250);
    return () => clearTimeout(timer);
  }, [loadEnrollments]);

  useEffect(() => {
    Promise.all([
      apiFetch<ListResponse<Student>>('/students?limit=100&sort=name&order=asc'),
      apiFetch<ListResponse<Course>>('/courses?limit=100&sort=code&order=asc')
    ])
      .then(([studentResult, courseResult]) => {
        setStudents(studentResult.items);
        setCourses(courseResult.items);
      })
      .catch(() => {
        setStudents([]);
        setCourses([]);
      });
  }, []);

  function openCreate() {
    setStudentId('');
    setCourseId('');
    setFormError('');
    setFormOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    setSaving(true);

    try {
      await apiFetch('/enrollments', {
        method: 'POST',
        body: JSON.stringify({ studentId, courseId })
      });
      setFormOpen(false);
      setNotice('Enrollment created successfully.');
      await loadEnrollments();
    } catch (requestError) {
      setFormError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(enrollment: Enrollment) {
    if (!window.confirm(`Remove ${enrollment.studentName} from ${enrollment.courseCode}?`)) {
      return;
    }

    setBusyId(enrollment.id);
    setError('');
    try {
      await apiFetch(`/enrollments/${enrollment.id}`, { method: 'DELETE' });
      setNotice('Enrollment removed.');
      await loadEnrollments();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <span className="eyebrow">Registrations</span>
          <h1>Enrollments</h1>
          <p>Review, add and remove student course registrations.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>New enrollment</button>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="toolbar">
          <div className="field grow">
            <label htmlFor="enrollment-search">Search</label>
            <input
              id="enrollment-search"
              className="input"
              placeholder="Student, email, course code or title"
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            />
          </div>
          <div className="field">
            <label htmlFor="enrollment-status">Status</label>
            <select id="enrollment-status" className="select" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="dropped">Dropped</option>
            </select>
          </div>
        </div>

        {loading && !data ? (
          <div className="state-panel"><div className="spinner" /><p>Loading enrollments…</p></div>
        ) : data && data.items.length === 0 ? (
          <div className="empty-state"><strong>No enrollments found</strong>Add a new enrollment or clear the filters.</div>
        ) : data ? (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Student</th><th>Course</th><th>Status</th><th>Enrolled at</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {data.items.map((enrollment) => (
                    <tr key={enrollment.id}>
                      <td>
                        <div className="cell-title">{enrollment.studentName}</div>
                        <div className="cell-sub">{enrollment.studentCode} · {enrollment.studentEmail}</div>
                      </td>
                      <td>
                        <div className="cell-title">{enrollment.courseCode}</div>
                        <div className="cell-sub">{enrollment.courseTitle}</div>
                      </td>
                      <td><StatusBadge status={enrollment.status} /></td>
                      <td>{new Date(enrollment.enrolledAt).toLocaleDateString()}</td>
                      <td>
                        <button type="button" className="btn btn-danger btn-sm" disabled={busyId === enrollment.id} onClick={() => handleDelete(enrollment)}>
                          {busyId === enrollment.id ? 'Removing…' : 'Remove'}
                        </button>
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

      <Modal open={formOpen} title="New enrollment" onClose={() => setFormOpen(false)}>
        <form onSubmit={handleSubmit}>
          {formError && <div className="alert alert-error">{formError}</div>}
          <div className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
            <div className="field">
              <label>Student</label>
              <select className="select" value={studentId} onChange={(event) => setStudentId(event.target.value)} required>
                <option value="">Select a student</option>
                {students.map((student) => <option key={student.id} value={student.id}>{student.studentId} · {student.firstName} {student.lastName}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Course</label>
              <select className="select" value={courseId} onChange={(event) => setCourseId(event.target.value)} required>
                <option value="">Select a course</option>
                {courses.map((course) => <option key={course.id} value={course.id}>{course.code} · {course.title}</option>)}
              </select>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-soft" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Enrolling…' : 'Create enrollment'}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
