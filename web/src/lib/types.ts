export type Role = 'admin' | 'student';
export type Status = 'active' | 'inactive';

export interface User {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
  phone: string | null;
  status: Status;
  createdAt: string;
  updatedAt: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResult {
  user: User;
  tokens: TokenPair;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface ListResponse<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface Student {
  id: string;
  userId: string;
  studentId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  status: Status;
  dateOfBirth: string | null;
  address: string | null;
  enrolledAt: string;
  createdAt: string;
  updatedAt: string;
  courseCount: number;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  description: string;
  credits: number;
  instructor: string;
  category: string;
  status: Status;
  enrollmentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Enrollment {
  id: string;
  studentId: string;
  courseId: string;
  studentCode: string;
  studentName: string;
  studentEmail: string;
  courseCode: string;
  courseTitle: string;
  status: 'active' | 'completed' | 'dropped';
  enrolledAt: string;
}

export interface StudentProfile {
  id: string;
  studentId: string;
  dateOfBirth: string | null;
  address: string | null;
  enrolledAt: string;
}

export interface Profile {
  user: User;
  student: StudentProfile | null;
}

export interface MyCourse {
  id: string;
  code: string;
  title: string;
  credits: number;
  instructor: string;
  category: string;
  status: Status;
  enrollmentStatus: 'active' | 'completed' | 'dropped';
  enrolledAt: string;
}

export interface StatsResponse {
  stats: {
    students: number;
    activeStudents: number;
    courses: number;
    activeCourses: number;
    enrollments: number;
    activeEnrollments: number;
    completedEnrollments: number;
    admins: number;
  };
  enrollmentsByCategory: Array<{ category: string; count: number }>;
}
