'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, errorMessage } from '@/lib/api';
import type { MyCourse, Profile, StatsResponse } from '@/lib/types';

function AdminDashboard() {
  const [data, setData] = useState<StatsResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<StatsResponse>('/admin/stats')
      .then(setData)
      .catch((requestError) => setError(errorMessage(requestError)));
  }, []);

  if (error) {
    return <div className="alert alert-error">{error}</div>;
  }

  if (!data) {
    return <div className="state-panel"><div className="spinner" /><p>Loading dashboard…</p></div>;
  }

  const maxCategory = Math.max(...data.enrollmentsByCategory.map((item) => item.count), 1);

  return (
    <>
      <div className="page-header">
        <div>
          <span className="eyebrow">Admin overview</span>
          <h1>Dashboard</h1>
          <p>A live snapshot of students, courses and enrollments.</p>
        </div>
        <Link href="/admin/students" className="btn btn-primary">Manage students</Link>
      </div>

      <div className="stat-grid">
        <div className="stat-card accent">
          <span>Students</span>
          <strong>{data.stats.students}</strong>
          <small>{data.stats.activeStudents} active accounts</small>
        </div>
        <div className="stat-card">
          <span>Courses</span>
          <strong>{data.stats.courses}</strong>
          <small>{data.stats.activeCourses} active courses</small>
        </div>
        <div className="stat-card">
          <span>Enrollments</span>
          <strong>{data.stats.enrollments}</strong>
          <small>{data.stats.activeEnrollments} currently active</small>
        </div>
        <div className="stat-card">
          <span>Completed</span>
          <strong>{data.stats.completedEnrollments}</strong>
          <small>{data.stats.admins} administrator account(s)</small>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="card card-pad">
          <div className="section-title">
            <h2>Enrollments by category</h2>
            <Link href="/admin/enrollments">View all</Link>
          </div>
          {data.enrollmentsByCategory.length === 0 ? (
            <div className="empty-state"><strong>No enrollments yet</strong>Enroll a student in a course to see category totals.</div>
          ) : (
            <div className="bar-list">
              {data.enrollmentsByCategory.map((item) => (
                <div className="bar-row" key={item.category}>
                  <span>{item.category}</span>
                  <div className="bar-track"><div className="bar-fill" style={{ width: `${(item.count / maxCategory) * 100}%` }} /></div>
                  <strong>{item.count}</strong>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card card-pad">
          <div className="section-title"><h2>Quick actions</h2></div>
          <div className="actions" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <Link href="/admin/students" className="btn btn-primary">Add or enroll a student</Link>
            <Link href="/admin/courses" className="btn btn-soft">Create a course</Link>
            <Link href="/admin/enrollments" className="btn btn-soft">Review enrollments</Link>
            <a href="/api/students/export.csv" className="btn btn-soft">Export students CSV</a>
          </div>
        </div>
      </div>
    </>
  );
}

function StudentDashboard() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [courses, setCourses] = useState<MyCourse[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([apiFetch<Profile>('/me'), apiFetch<{ courses: MyCourse[] }>('/me/courses')])
      .then(([profileResult, courseResult]) => {
        setProfile(profileResult);
        setCourses(courseResult.courses);
      })
      .catch((requestError) => setError(errorMessage(requestError)));
  }, []);

  if (error) {
    return <div className="alert alert-error">{error}</div>;
  }

  if (!profile) {
    return <div className="state-panel"><div className="spinner" /><p>Loading your dashboard…</p></div>;
  }

  const activeCourses = courses.filter((course) => course.enrollmentStatus === 'active');
  const totalCredits = courses.reduce((sum, course) => sum + course.credits, 0);

  return (
    <>
      <div className="page-header">
        <div>
          <span className="eyebrow">Student overview</span>
          <h1>Hello, {profile.user.firstName}</h1>
          <p>Your enrolled courses, credits and profile details in one place.</p>
        </div>
        <Link href="/profile" className="btn btn-primary">Update profile</Link>
      </div>

      <div className="stat-grid">
        <div className="stat-card accent">
          <span>Enrolled courses</span>
          <strong>{courses.length}</strong>
          <small>{activeCourses.length} active</small>
        </div>
        <div className="stat-card">
          <span>Total credits</span>
          <strong>{totalCredits}</strong>
          <small>Across all enrollments</small>
        </div>
        <div className="stat-card">
          <span>Student ID</span>
          <strong style={{ fontSize: '1.25rem' }}>{profile.student?.studentId ?? '—'}</strong>
          <small>Enrolled {profile.student?.enrolledAt ?? '—'}</small>
        </div>
        <div className="stat-card">
          <span>Account</span>
          <strong style={{ fontSize: '1.25rem' }}><StatusBadge status={profile.user.status} /></strong>
          <small>{profile.user.email}</small>
        </div>
      </div>

      <div className="card card-pad">
        <div className="section-title">
          <h2>Your courses</h2>
          <Link href="/my-courses">View all</Link>
        </div>
        {courses.length === 0 ? (
          <div className="empty-state"><strong>No courses yet</strong>Your administrator can enroll you in a course.</div>
        ) : (
          <div className="table-wrap">
            <table className="table" style={{ minWidth: 560 }}>
              <thead>
                <tr><th>Course</th><th>Instructor</th><th>Credits</th><th>Status</th></tr>
              </thead>
              <tbody>
                {courses.slice(0, 5).map((course) => (
                  <tr key={course.id}>
                    <td><div className="cell-title">{course.code} · {course.title}</div><div className="cell-sub">{course.category}</div></td>
                    <td>{course.instructor || '—'}</td>
                    <td>{course.credits}</td>
                    <td><StatusBadge status={course.enrollmentStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  return user?.role === 'admin' ? <AdminDashboard /> : <StudentDashboard />;
}
