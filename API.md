# API Documentation

Base URL: `http://localhost:4000`

All application endpoints are prefixed with `/api/v1`. Interactive OpenAPI documentation is available at `http://localhost:4000/api-docs`.

## Authentication

Protected endpoints require an access token:

```http
Authorization: Bearer <accessToken>
```

Access tokens expire after 15 minutes by default. When a request returns `401`, use the refresh token to obtain a new token pair. Refresh tokens are single-use and rotate on every refresh.

Roles:

- `admin` can manage students, courses and enrollments and see statistics and audit logs.
- `student` can read and update their own profile and list their enrolled courses.

## Error format

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request",
    "details": {
      "issues": []
    }
  }
}
```

Common status codes:

| Status | Meaning |
| --- | --- |
| `200` | Success |
| `201` | Created |
| `204` | No content |
| `400` | Validation or malformed request |
| `401` | Missing, invalid or expired token, or bad credentials |
| `403` | Authenticated but not allowed |
| `404` | Resource not found |
| `409` | Unique constraint or duplicate enrollment |
| `429` | Rate limit exceeded |
| `500` | Unexpected server error |

## Pagination

Paginated endpoints accept:

| Query | Default | Description |
| --- | --- | --- |
| `page` | `1` | Page number, minimum 1 |
| `limit` | `10` | Page size, 1–100 |

Paginated responses use:

```json
{
  "items": [],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 0,
    "totalPages": 1,
    "hasNext": false,
    "hasPrevious": false
  }
}
```

## System

### GET /health

Public health check.

Response `200`:

```json
{
  "status": "ok",
  "timestamp": "2026-12-07T10:00:00.000Z"
}
```

## Auth

### POST /api/v1/auth/login

Public. Authenticate with email and password.

Request:

```json
{
  "email": "admin@ymba.edu",
  "password": "Admin@123"
}
```

Response `200`:

```json
{
  "user": {
    "id": "uuid",
    "email": "admin@ymba.edu",
    "role": "admin",
    "firstName": "System",
    "lastName": "Administrator",
    "phone": "+94 11 000 0000",
    "status": "active",
    "createdAt": "2026-12-07T10:00:00.000Z",
    "updatedAt": "2026-12-07T10:00:00.000Z"
  },
  "tokens": {
    "accessToken": "jwt",
    "refreshToken": "jwt",
    "expiresIn": 900
  }
}
```

Errors: `400`, `401`, `429`.

The Next.js frontend stores the returned tokens in HTTP-only cookies through `/api/auth/login` and does not expose them to browser JavaScript.

### POST /api/v1/auth/refresh

Public. Rotate a refresh token.

Request:

```json
{
  "refreshToken": "jwt"
}
```

Response `200`: same shape as login.

The previous refresh token is revoked. Reusing a revoked token returns `401`.

### POST /api/v1/auth/logout

Public. Revoke a refresh token. The frontend also clears its cookies.

Request:

```json
{
  "refreshToken": "jwt"
}
```

Response `204`.

### GET /api/v1/auth/me

Authenticated. Return the current user.

Response `200`:

```json
{
  "user": {
    "id": "uuid",
    "email": "nimal@student.ymba.edu",
    "role": "student",
    "firstName": "Nimal",
    "lastName": "Perera",
    "phone": "+94 71 100 0001",
    "status": "active",
    "createdAt": "2026-12-07T10:00:00.000Z",
    "updatedAt": "2026-12-07T10:00:00.000Z"
  }
}
```

## Admin

Admin endpoints require `role = admin`.

### GET /api/v1/admin/stats

Dashboard statistics.

Response `200`:

```json
{
  "stats": {
    "students": 5,
    "activeStudents": 5,
    "courses": 6,
    "activeCourses": 6,
    "enrollments": 13,
    "activeEnrollments": 13,
    "completedEnrollments": 0,
    "admins": 1
  },
  "enrollmentsByCategory": [
    { "category": "Computer Science", "count": 8 },
    { "category": "Business", "count": 2 }
  ]
}
```

### GET /api/v1/admin/audit-logs

Paginated audit log entries. Accepts `page` and `limit`.

Response `200`:

```json
{
  "items": [
    {
      "id": "uuid",
      "userEmail": "admin@ymba.edu",
      "action": "create",
      "entity": "student",
      "entityId": "uuid",
      "details": { "email": "student@example.com" },
      "createdAt": "2026-12-07T10:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1,
    "hasNext": false,
    "hasPrevious": false
  }
}
```

## Students

All student endpoints require `role = admin`.

### GET /api/v1/students

List students.

Query parameters:

| Query | Description |
| --- | --- |
| `page`, `limit` | Pagination |
| `search` | Matches first name, last name, email or student ID |
| `courseId` | Only students enrolled in this course UUID |
| `status` | `active` or `inactive` |
| `sort` | `name`, `studentId`, `email` or `createdAt` |
| `order` | `asc` or `desc` |

Example:

```http
GET /api/v1/students?page=1&limit=10&search=nimal&status=active&sort=name&order=asc
```

Response `200`:

```json
{
  "items": [
    {
      "id": "student-profile-uuid",
      "userId": "user-uuid",
      "studentId": "STU-2026-001",
      "email": "nimal@student.ymba.edu",
      "firstName": "Nimal",
      "lastName": "Perera",
      "phone": "+94 71 100 0001",
      "status": "active",
      "dateOfBirth": null,
      "address": "Colombo, Sri Lanka",
      "enrolledAt": "2026-12-07",
      "createdAt": "2026-12-07T10:00:00.000Z",
      "updatedAt": "2026-12-07T10:00:00.000Z",
      "courseCount": 3
    }
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1,
    "hasNext": false,
    "hasPrevious": false
  }
}
```

### POST /api/v1/students

Create a student login and student profile.

Request:

```json
{
  "email": "new.student@ymba.edu",
  "password": "Student@123",
  "firstName": "New",
  "lastName": "Student",
  "studentId": "STU-2026-006",
  "phone": "+94 71 100 0006",
  "dateOfBirth": "2003-05-14",
  "address": "Malabe, Sri Lanka",
  "status": "active"
}
```

Required: `email`, `password`, `firstName`, `lastName`, `studentId`.

Response `201`:

```json
{
  "student": {
    "id": "uuid",
    "userId": "uuid",
    "studentId": "STU-2026-006",
    "email": "new.student@ymba.edu",
    "firstName": "New",
    "lastName": "Student",
    "phone": "+94 71 100 0006",
    "status": "active",
    "dateOfBirth": "2003-05-14",
    "address": "Malabe, Sri Lanka",
    "enrolledAt": "2026-12-07",
    "createdAt": "2026-12-07T10:00:00.000Z",
    "updatedAt": "2026-12-07T10:00:00.000Z",
    "courseCount": 0
  }
}
```

Errors: `400`, `409`, `403`.

### GET /api/v1/students/:id

Get one student by student profile UUID.

Response `200`:

```json
{
  "student": {
    "id": "uuid",
    "studentId": "STU-2026-001",
    "firstName": "Nimal",
    "lastName": "Perera",
    "courseCount": 3
  }
}
```

The example is abbreviated; the actual response includes every field shown in the list endpoint.

### PATCH /api/v1/students/:id

Update a student and its login account. All fields are optional, but at least one must be supplied.

```json
{
  "firstName": "Nimal",
  "lastName": "Perera",
  "phone": "+94 71 100 0099",
  "studentId": "STU-2026-001",
  "dateOfBirth": "2003-02-11",
  "address": "Kandy, Sri Lanka",
  "status": "active",
  "email": "nimal@student.ymba.edu",
  "password": "NewPassword@123"
}
```

Response `200`:

```json
{
  "student": {
    "id": "uuid",
    "firstName": "Nimal",
    "lastName": "Perera",
    "status": "active"
  }
}
```

The actual response includes all student fields.

### DELETE /api/v1/students/:id

Delete the student profile, login account, refresh tokens and enrollments.

Response `204`.

### GET /api/v1/students/export.csv

Download all students as CSV.

Response `200`:

```http
Content-Type: text/csv
Content-Disposition: attachment; filename="students.csv"
```

Columns: Student ID, First Name, Last Name, Email, Phone, Status, Date of Birth, Address, Courses, Enrolled At.

## Courses

Reading courses requires authentication (admin or student). Mutations require `role = admin`.

### GET /api/v1/courses

List courses.

Query parameters:

| Query | Description |
| --- | --- |
| `page`, `limit` | Pagination |
| `search` | Matches code, title, instructor or description |
| `category` | Exact category match |
| `status` | `active` or `inactive` |
| `sort` | `code`, `title`, `credits`, `createdAt` or `enrollments` |
| `order` | `asc` or `desc` |

Response `200`:

```json
{
  "items": [
    {
      "id": "uuid",
      "code": "CS101",
      "title": "Introduction to Computer Science",
      "description": "Foundations of programming and computing.",
      "credits": 3,
      "instructor": "Dr. Anusha Ray",
      "category": "Computer Science",
      "status": "active",
      "enrollmentCount": 4,
      "createdAt": "2026-12-07T10:00:00.000Z",
      "updatedAt": "2026-12-07T10:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1,
    "hasNext": false,
    "hasPrevious": false
  }
}
```

### POST /api/v1/courses

Create a course. Admin only.

Request:

```json
{
  "code": "CS301",
  "title": "Software Engineering",
  "description": "Requirements, design, testing and delivery.",
  "credits": 4,
  "instructor": "Dr. Anusha Ray",
  "category": "Computer Science",
  "status": "active"
}
```

Required: `code`, `title`, `credits`.

Response `201`:

```json
{
  "course": {
    "id": "uuid",
    "code": "CS301",
    "title": "Software Engineering",
    "credits": 4,
    "enrollmentCount": 0
  }
}
```

The actual response includes all course fields.

### GET /api/v1/courses/:id

Get one course.

Response `200`:

```json
{
  "course": {
    "id": "uuid",
    "code": "CS101",
    "title": "Introduction to Computer Science",
    "credits": 3,
    "enrollmentCount": 4
  }
}
```

The actual response includes all course fields.

### PATCH /api/v1/courses/:id

Update a course. Admin only. All fields optional.

```json
{
  "title": "Introduction to Computing",
  "credits": 3,
  "status": "active"
}
```

Response `200`:

```json
{
  "course": {
    "id": "uuid",
    "code": "CS101",
    "title": "Introduction to Computing",
    "credits": 3,
    "status": "active"
  }
}
```

### DELETE /api/v1/courses/:id

Delete a course and its enrollment records. Admin only.

Response `204`.

## Enrollments

All enrollment endpoints require `role = admin`.

### GET /api/v1/enrollments

List enrollments.

Query parameters:

| Query | Description |
| --- | --- |
| `page`, `limit` | Pagination |
| `search` | Matches student name, email, student ID, course code or title |
| `studentId` | Student profile UUID |
| `courseId` | Course UUID |
| `status` | `active`, `completed` or `dropped` |
| `sort` | `enrolledAt`, `student`, `course` or `status` |
| `order` | `asc` or `desc` |

Response `200`:

```json
{
  "items": [
    {
      "id": "uuid",
      "studentId": "student-uuid",
      "courseId": "course-uuid",
      "studentCode": "STU-2026-001",
      "studentName": "Nimal Perera",
      "studentEmail": "nimal@student.ymba.edu",
      "courseCode": "CS101",
      "courseTitle": "Introduction to Computer Science",
      "status": "active",
      "enrolledAt": "2026-12-07T10:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1,
    "hasNext": false,
    "hasPrevious": false
  }
}
```

### POST /api/v1/enrollments

Enroll a student in a course.

Request:

```json
{
  "studentId": "student-profile-uuid",
  "courseId": "course-uuid",
  "status": "active"
}
```

Required: `studentId`, `courseId`. `status` defaults to `active`.

Response `201`:

```json
{
  "enrollment": {
    "id": "uuid",
    "studentId": "student-profile-uuid",
    "courseId": "course-uuid",
    "studentCode": "STU-2026-001",
    "studentName": "Nimal Perera",
    "studentEmail": "nimal@student.ymba.edu",
    "courseCode": "CS101",
    "courseTitle": "Introduction to Computer Science",
    "status": "active",
    "enrolledAt": "2026-12-07T10:00:00.000Z"
  }
}
```

Errors: `404` if the student or course does not exist, `409` if the student is already enrolled.

### DELETE /api/v1/enrollments/:id

Remove an enrollment.

Response `204`.

## Profile

These endpoints require authentication.

### GET /api/v1/me

Get the current user and, for students, the student profile.

Response `200`:

```json
{
  "user": {
    "id": "user-uuid",
    "email": "nimal@student.ymba.edu",
    "role": "student",
    "firstName": "Nimal",
    "lastName": "Perera",
    "phone": "+94 71 100 0001",
    "status": "active",
    "createdAt": "2026-12-07T10:00:00.000Z",
    "updatedAt": "2026-12-07T10:00:00.000Z"
  },
  "student": {
    "id": "student-profile-uuid",
    "studentId": "STU-2026-001",
    "dateOfBirth": null,
    "address": "Colombo, Sri Lanka",
    "enrolledAt": "2026-12-07"
  }
}
```

For an admin, `student` is `null`.

### PATCH /api/v1/me

Update the current profile. All fields optional, but at least one must be supplied.

```json
{
  "firstName": "Nimal",
  "lastName": "Perera",
  "phone": "+94 71 100 0099",
  "studentId": "STU-2026-001",
  "dateOfBirth": "2003-02-11",
  "address": "Kandy, Sri Lanka"
}
```

Response `200`: same shape as `GET /api/v1/me`.

Student fields are ignored for administrators.

### PATCH /api/v1/me/password

Change the current password. Revokes all active refresh tokens for the user.

Request:

```json
{
  "currentPassword": "Student@123",
  "newPassword": "NewStudent@123"
}
```

Response `204`.

Errors: `401` if the current password is incorrect.

### GET /api/v1/me/courses

Student only. List the current student's enrolled courses.

Response `200`:

```json
{
  "courses": [
    {
      "id": "course-uuid",
      "code": "CS101",
      "title": "Introduction to Computer Science",
      "credits": 3,
      "instructor": "Dr. Anusha Ray",
      "category": "Computer Science",
      "status": "active",
      "enrollmentStatus": "active",
      "enrolledAt": "2026-12-07T10:00:00.000Z"
    }
  ]
}
```

## Example requests with curl

Login:

```bash
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@ymba.edu","password":"Admin@123"}'
```

List students:

```bash
curl "http://localhost:4000/api/v1/students?page=1&limit=10" \
  -H "Authorization: Bearer <accessToken>"
```

Create a course:

```bash
curl -X POST http://localhost:4000/api/v1/courses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <accessToken>" \
  -d '{"code":"CS301","title":"Software Engineering","credits":4,"category":"Computer Science"}'
```

Export students:

```bash
curl -L "http://localhost:4000/api/v1/students/export.csv" \
  -H "Authorization: Bearer <accessToken>" \
  -o students.csv
```
