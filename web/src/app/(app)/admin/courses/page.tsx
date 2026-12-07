'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Modal } from '@/components/Modal';
import { Pagination } from '@/components/Pagination';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, errorMessage } from '@/lib/api';
import type { Course, ListResponse } from '@/lib/types';

interface CourseFormState {
  code: string;
  title: string;
  description: string;
  credits: string;
  instructor: string;
  category: string;
  status: 'active' | 'inactive';
}

const emptyForm: CourseFormState = {
  code: '',
  title: '',
  description: '',
  credits: '3',
  instructor: '',
  category: 'General',
  status: 'active'
};

export default function CoursesPage() {
  const [data, setData] = useState<ListResponse<Course> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sort, setSort] = useState('createdAt');
  const [order, setOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const [form, setForm] = useState<CourseFormState>(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '10', sort, order });
    if (search) params.set('search', search);
    if (category) params.set('category', category);
    if (statusFilter) params.set('status', statusFilter);

    try {
      const result = await apiFetch<ListResponse<Course>>(`/courses?${params.toString()}`);
      setData(result);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [page, search, category, statusFilter, sort, order]);

  useEffect(() => {
    const timer = setTimeout(loadCourses, 250);
    return () => clearTimeout(timer);
  }, [loadCourses]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(course: Course) {
    setEditing(course);
    setForm({
      code: course.code,
      title: course.title,
      description: course.description,
      credits: String(course.credits),
      instructor: course.instructor,
      category: course.category,
      status: course.status
    });
    setFormError('');
    setFormOpen(true);
  }

  function updateField<K extends keyof CourseFormState>(key: K, value: CourseFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    setSaving(true);

    try {
      const payload = {
        code: form.code,
        title: form.title,
        description: form.description,
        credits: Number(form.credits),
        instructor: form.instructor,
        category: form.category,
        status: form.status
      };

      if (editing) {
        await apiFetch(`/courses/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      } else {
        await apiFetch('/courses', { method: 'POST', body: JSON.stringify(payload) });
      }

      setFormOpen(false);
      setNotice(editing ? 'Course updated successfully.' : 'Course created successfully.');
      await loadCourses();
    } catch (requestError) {
      setFormError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(course: Course) {
    if (!window.confirm(`Delete ${course.code} · ${course.title}? Enrollment records for this course will also be removed.`)) {
      return;
    }

    setBusyId(course.id);
    setError('');
    try {
      await apiFetch(`/courses/${course.id}`, { method: 'DELETE' });
      setNotice('Course deleted.');
      await loadCourses();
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
          <span className="eyebrow">Curriculum</span>
          <h1>Courses</h1>
          <p>Maintain the course catalogue used for student enrollment.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>New course</button>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="toolbar">
          <div className="field grow">
            <label htmlFor="course-search">Search</label>
            <input id="course-search" className="input" placeholder="Code, title, instructor" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
          </div>
          <div className="field">
            <label htmlFor="course-category">Category</label>
            <input id="course-category" className="input" placeholder="e.g. Computer Science" value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }} />
          </div>
          <div className="field">
            <label htmlFor="course-status">Status</label>
            <select id="course-status" className="select" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="course-sort">Sort</label>
            <select id="course-sort" className="select" value={`${sort}:${order}`} onChange={(event) => {
              const [nextSort, nextOrder] = event.target.value.split(':');
              setSort(nextSort);
              setOrder(nextOrder);
              setPage(1);
            }}>
              <option value="createdAt:desc">Newest first</option>
              <option value="code:asc">Code A–Z</option>
              <option value="title:asc">Title A–Z</option>
              <option value="credits:desc">Most credits</option>
              <option value="enrollments:desc">Most enrollments</option>
            </select>
          </div>
        </div>

        {loading && !data ? (
          <div className="state-panel"><div className="spinner" /><p>Loading courses…</p></div>
        ) : data && data.items.length === 0 ? (
          <div className="empty-state"><strong>No courses found</strong>Try clearing the filters or create a new course.</div>
        ) : data ? (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Course</th>
                    <th>Category</th>
                    <th>Instructor</th>
                    <th>Credits</th>
                    <th>Enrollments</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((course) => (
                    <tr key={course.id}>
                      <td>
                        <div className="cell-title">{course.code} · {course.title}</div>
                        <div className="cell-sub">{course.description || 'No description'}</div>
                      </td>
                      <td>{course.category}</td>
                      <td>{course.instructor || '—'}</td>
                      <td>{course.credits}</td>
                      <td>{course.enrollmentCount}</td>
                      <td><StatusBadge status={course.status} /></td>
                      <td>
                        <div className="actions">
                          <button type="button" className="btn btn-soft btn-sm" onClick={() => openEdit(course)}>Edit</button>
                          <button type="button" className="btn btn-danger btn-sm" disabled={busyId === course.id} onClick={() => handleDelete(course)}>
                            {busyId === course.id ? 'Deleting…' : 'Delete'}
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

      <Modal open={formOpen} title={editing ? 'Edit course' : 'New course'} onClose={() => setFormOpen(false)} wide>
        <form onSubmit={handleSubmit}>
          {formError && <div className="alert alert-error">{formError}</div>}
          <div className="form-grid">
            <div className="field"><label>Course code</label><input className="input" value={form.code} onChange={(event) => updateField('code', event.target.value)} placeholder="CS301" required /></div>
            <div className="field"><label>Credits</label><input className="input" type="number" min={1} max={12} value={form.credits} onChange={(event) => updateField('credits', event.target.value)} required /></div>
            <div className="field full"><label>Title</label><input className="input" value={form.title} onChange={(event) => updateField('title', event.target.value)} required /></div>
            <div className="field"><label>Instructor</label><input className="input" value={form.instructor} onChange={(event) => updateField('instructor', event.target.value)} /></div>
            <div className="field"><label>Category</label><input className="input" value={form.category} onChange={(event) => updateField('category', event.target.value)} required /></div>
            <div className="field"><label>Status</label><select className="select" value={form.status} onChange={(event) => updateField('status', event.target.value as CourseFormState['status'])}><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
            <div className="field full"><label>Description</label><textarea className="textarea" value={form.description} onChange={(event) => updateField('description', event.target.value)} /></div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-soft" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create course'}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
