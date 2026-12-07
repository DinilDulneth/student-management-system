export type Role = 'admin' | 'student';
export type UserStatus = 'active' | 'inactive';
export type EnrollmentStatus = 'active' | 'completed' | 'dropped';

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
}

export interface UserRow {
  id: string;
  email: string;
  role: Role;
  first_name: string;
  last_name: string;
  phone: string | null;
  status: UserStatus;
  created_at: Date;
  updated_at: Date;
}
