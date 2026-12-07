'use client';

import { useEffect, useState } from 'react';
import { Protected } from '@/components/Protected';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, errorMessage } from '@/lib/api';
import type { MyCourse } from '@/lib/types';

function MyCoursesContent() {
  const [courses, setCourses] = useState<MyCourse[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ courses: MyCourse[] }>('/me/courses')
      .then((result) => setCourses(result.courses))
      .catch((requestError) => setError(errorMessage(requestError)));
  }, []);

  if (error) {
    return <div className="alert alert-error">{error}</div>;
  }

  if (!courses) {
    return <div className="state-panel"><div className="spinner" /><p>Loading courses…</p></div>;
  }

  const totalCredits = courses.reduce((sum, course) => sum + course.credits, 0);

  return (
    <>
      <div className="page-header">
        <div>
          <span className="eyebrow">Learning</span>
          <h1>My courses</h1>
          <p>{courses.length} course(s) · {totalCredits} total credits</p>
        </div>
      </div>

      {courses.length === 0 ? (
        <div className="card empty-state">
          <strong>No courses yet</strong>
          Your administrator can enroll you in courses from the admin panel.
        </div>
      ) : (
        <div className="course-grid">
          {courses.map((course) => (
            <article className="course-card" key={course.id}>
              <div className="course-card-head">
                <span className="course-code">{course.code}</span>
                <StatusBadge status={course.enrollmentStatus} />
              </div>
              <h3>{course.title}</h3>
              <p>{course.category} · {course.credits} credits</p>
              <div className="course-meta">
                <span>Instructor: {course.instructor || '—'}</span>
                <span>Enrolled: {new Date(course.enrolledAt).toLocaleDateString()}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

export default function MyCoursesPage() {
  return <Protected roles={['student']}><MyCoursesContent /></Protected>;
}
