const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

const jsonBody = (schema: unknown, required = true) => ({
  required,
  content: { 'application/json': { schema } }
});

const jsonResponse = (description: string, schema?: unknown) => ({
  description,
  ...(schema ? { content: { 'application/json': { schema } } } : {})
});

const errorResponse = jsonResponse('Error response', ref('Error'));

const idParam = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string', format: 'uuid' }
};

const paginationParams = [
  { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
  { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 10 } }
];

export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'Student Management System API',
    version: '1.0.0',
    description: 'JWT-authenticated REST API for managing students, courses and enrollments.'
  },
  servers: [{ url: '/' }],
  tags: [
    { name: 'System', description: 'Health and documentation' },
    { name: 'Auth', description: 'Login, token rotation and logout' },
    { name: 'Admin', description: 'Administrative statistics and audit logs' },
    { name: 'Students', description: 'Student management' },
    { name: 'Courses', description: 'Course management' },
    { name: 'Enrollments', description: 'Student enrollment management' },
    { name: 'Profile', description: 'Authenticated user profile' }
  ],
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Service health check',
        security: [],
        responses: { '200': jsonResponse('Service is healthy') }
      }
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Sign in with email and password',
        security: [],
        requestBody: jsonBody(ref('LoginRequest')),
        responses: {
          '200': jsonResponse('Authenticated', ref('AuthResult')),
          '400': errorResponse,
          '401': errorResponse,
          '429': errorResponse
        }
      }
    },
    '/api/v1/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate the refresh token and receive a new token pair',
        security: [],
        requestBody: jsonBody(ref('RefreshRequest')),
        responses: {
          '200': jsonResponse('New token pair', ref('AuthResult')),
          '400': errorResponse,
          '401': errorResponse,
          '429': errorResponse
        }
      }
    },
    '/api/v1/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke a refresh token',
        security: [],
        requestBody: jsonBody(ref('RefreshRequest'), false),
        responses: { '204': { description: 'Logged out' }, '400': errorResponse }
      }
    },
    '/api/v1/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get the authenticated user record',
        responses: { '200': jsonResponse('Current user', ref('UserEnvelope')), '401': errorResponse }
      }
    },
    '/api/v1/admin/stats': {
      get: {
        tags: ['Admin'],
        summary: 'Get dashboard statistics',
        responses: { '200': jsonResponse('Statistics', ref('StatsResponse')), '401': errorResponse, '403': errorResponse }
      }
    },
    '/api/v1/admin/audit-logs': {
      get: {
        tags: ['Admin'],
        summary: 'List audit log entries',
        parameters: paginationParams,
        responses: { '200': jsonResponse('Audit log page', ref('AuditLogList')), '401': errorResponse, '403': errorResponse }
      }
    },
    '/api/v1/students': {
      get: {
        tags: ['Students'],
        summary: 'List students with search, filters, sorting and pagination',
        parameters: [
          ...paginationParams,
          { name: 'search', in: 'query', schema: { type: 'string', maxLength: 100 } },
          { name: 'courseId', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['active', 'inactive'] } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['name', 'studentId', 'email', 'createdAt'], default: 'createdAt' } },
          { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'desc' } }
        ],
        responses: { '200': jsonResponse('Student page', ref('StudentList')), '401': errorResponse, '403': errorResponse }
      },
      post: {
        tags: ['Students'],
        summary: 'Create a student and its login account',
        requestBody: jsonBody(ref('CreateStudentRequest')),
        responses: {
          '201': jsonResponse('Created student', ref('StudentEnvelope')),
          '400': errorResponse,
          '409': errorResponse,
          '401': errorResponse,
          '403': errorResponse
        }
      }
    },
    '/api/v1/students/export.csv': {
      get: {
        tags: ['Students'],
        summary: 'Export all students as CSV',
        responses: {
          '200': {
            description: 'CSV file',
            content: { 'text/csv': { schema: { type: 'string' } } }
          },
          '401': errorResponse,
          '403': errorResponse
        }
      }
    },
    '/api/v1/students/{id}': {
      parameters: [idParam],
      get: {
        tags: ['Students'],
        summary: 'Get a student by id',
        responses: { '200': jsonResponse('Student', ref('StudentEnvelope')), '404': errorResponse, '401': errorResponse, '403': errorResponse }
      },
      patch: {
        tags: ['Students'],
        summary: 'Update a student and its account',
        requestBody: jsonBody(ref('UpdateStudentRequest')),
        responses: { '200': jsonResponse('Updated student', ref('StudentEnvelope')), '400': errorResponse, '404': errorResponse, '409': errorResponse }
      },
      delete: {
        tags: ['Students'],
        summary: 'Delete a student and its account',
        responses: { '204': { description: 'Deleted' }, '404': errorResponse }
      }
    },
    '/api/v1/courses': {
      get: {
        tags: ['Courses'],
        summary: 'List courses with search, filters, sorting and pagination',
        parameters: [
          ...paginationParams,
          { name: 'search', in: 'query', schema: { type: 'string', maxLength: 100 } },
          { name: 'category', in: 'query', schema: { type: 'string', maxLength: 80 } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['active', 'inactive'] } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['code', 'title', 'credits', 'createdAt', 'enrollments'], default: 'createdAt' } },
          { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'desc' } }
        ],
        responses: { '200': jsonResponse('Course page', ref('CourseList')), '401': errorResponse }
      },
      post: {
        tags: ['Courses'],
        summary: 'Create a course',
        requestBody: jsonBody(ref('CreateCourseRequest')),
        responses: {
          '201': jsonResponse('Created course', ref('CourseEnvelope')),
          '400': errorResponse,
          '409': errorResponse,
          '401': errorResponse,
          '403': errorResponse
        }
      }
    },
    '/api/v1/courses/{id}': {
      parameters: [idParam],
      get: {
        tags: ['Courses'],
        summary: 'Get a course by id',
        responses: { '200': jsonResponse('Course', ref('CourseEnvelope')), '404': errorResponse, '401': errorResponse }
      },
      patch: {
        tags: ['Courses'],
        summary: 'Update a course',
        requestBody: jsonBody(ref('UpdateCourseRequest')),
        responses: { '200': jsonResponse('Updated course', ref('CourseEnvelope')), '400': errorResponse, '404': errorResponse, '403': errorResponse }
      },
      delete: {
        tags: ['Courses'],
        summary: 'Delete a course',
        responses: { '204': { description: 'Deleted' }, '404': errorResponse, '403': errorResponse }
      }
    },
    '/api/v1/enrollments': {
      get: {
        tags: ['Enrollments'],
        summary: 'List enrollments with search, filters and pagination',
        parameters: [
          ...paginationParams,
          { name: 'search', in: 'query', schema: { type: 'string', maxLength: 100 } },
          { name: 'studentId', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'courseId', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['active', 'completed', 'dropped'] } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['enrolledAt', 'student', 'course', 'status'], default: 'enrolledAt' } },
          { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'desc' } }
        ],
        responses: { '200': jsonResponse('Enrollment page', ref('EnrollmentList')), '401': errorResponse, '403': errorResponse }
      },
      post: {
        tags: ['Enrollments'],
        summary: 'Enroll a student in a course',
        requestBody: jsonBody(ref('CreateEnrollmentRequest')),
        responses: {
          '201': jsonResponse('Created enrollment', ref('EnrollmentEnvelope')),
          '400': errorResponse,
          '404': errorResponse,
          '409': errorResponse,
          '403': errorResponse
        }
      }
    },
    '/api/v1/enrollments/{id}': {
      parameters: [idParam],
      delete: {
        tags: ['Enrollments'],
        summary: 'Remove an enrollment',
        responses: { '204': { description: 'Deleted' }, '404': errorResponse, '403': errorResponse }
      }
    },
    '/api/v1/me': {
      get: {
        tags: ['Profile'],
        summary: 'Get the current user profile including student details',
        responses: { '200': jsonResponse('Profile', ref('Profile')), '401': errorResponse }
      },
      patch: {
        tags: ['Profile'],
        summary: 'Update the current user profile',
        requestBody: jsonBody(ref('UpdateProfileRequest')),
        responses: { '200': jsonResponse('Updated profile', ref('Profile')), '400': errorResponse, '401': errorResponse, '409': errorResponse }
      }
    },
    '/api/v1/me/password': {
      patch: {
        tags: ['Profile'],
        summary: 'Change the current user password and revoke refresh tokens',
        requestBody: jsonBody(ref('ChangePasswordRequest')),
        responses: { '204': { description: 'Password changed' }, '400': errorResponse, '401': errorResponse }
      }
    },
    '/api/v1/me/courses': {
      get: {
        tags: ['Profile'],
        summary: 'List courses enrolled by the current student',
        responses: { '200': jsonResponse('Student courses', ref('MyCoursesResponse')), '401': errorResponse, '403': errorResponse }
      }
    }
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              details: { type: 'object' }
            },
            required: ['code', 'message']
          }
        }
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', format: 'password' }
        }
      },
      RefreshRequest: {
        type: 'object',
        properties: { refreshToken: { type: 'string' } }
      },
      TokenPair: {
        type: 'object',
        properties: {
          accessToken: { type: 'string' },
          refreshToken: { type: 'string' },
          expiresIn: { type: 'integer' }
        }
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          email: { type: 'string', format: 'email' },
          role: { type: 'string', enum: ['admin', 'student'] },
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          phone: { type: 'string', nullable: true },
          status: { type: 'string', enum: ['active', 'inactive'] },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' }
        }
      },
      AuthResult: {
        type: 'object',
        properties: { user: ref('User'), tokens: ref('TokenPair') }
      },
      UserEnvelope: {
        type: 'object',
        properties: { user: ref('User') }
      },
      Student: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          userId: { type: 'string', format: 'uuid' },
          studentId: { type: 'string' },
          email: { type: 'string', format: 'email' },
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          phone: { type: 'string', nullable: true },
          status: { type: 'string', enum: ['active', 'inactive'] },
          dateOfBirth: { type: 'string', format: 'date', nullable: true },
          address: { type: 'string', nullable: true },
          enrolledAt: { type: 'string', format: 'date' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          courseCount: { type: 'integer' }
        }
      },
      StudentEnvelope: {
        type: 'object',
        properties: { student: ref('Student') }
      },
      CreateStudentRequest: {
        type: 'object',
        required: ['email', 'password', 'firstName', 'lastName', 'studentId'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', format: 'password', minLength: 8 },
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          studentId: { type: 'string' },
          phone: { type: 'string' },
          dateOfBirth: { type: 'string', format: 'date' },
          address: { type: 'string' },
          status: { type: 'string', enum: ['active', 'inactive'], default: 'active' }
        }
      },
      UpdateStudentRequest: {
        type: 'object',
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', format: 'password', minLength: 8 },
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          studentId: { type: 'string' },
          phone: { type: 'string' },
          dateOfBirth: { type: 'string', format: 'date' },
          address: { type: 'string' },
          status: { type: 'string', enum: ['active', 'inactive'] }
        }
      },
      Course: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          code: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          credits: { type: 'integer' },
          instructor: { type: 'string' },
          category: { type: 'string' },
          status: { type: 'string', enum: ['active', 'inactive'] },
          enrollmentCount: { type: 'integer' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' }
        }
      },
      CourseEnvelope: {
        type: 'object',
        properties: { course: ref('Course') }
      },
      CreateCourseRequest: {
        type: 'object',
        required: ['code', 'title', 'credits'],
        properties: {
          code: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          credits: { type: 'integer', minimum: 1, maximum: 12 },
          instructor: { type: 'string' },
          category: { type: 'string' },
          status: { type: 'string', enum: ['active', 'inactive'], default: 'active' }
        }
      },
      UpdateCourseRequest: {
        type: 'object',
        properties: {
          code: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          credits: { type: 'integer', minimum: 1, maximum: 12 },
          instructor: { type: 'string' },
          category: { type: 'string' },
          status: { type: 'string', enum: ['active', 'inactive'] }
        }
      },
      Enrollment: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          studentId: { type: 'string', format: 'uuid' },
          courseId: { type: 'string', format: 'uuid' },
          studentCode: { type: 'string' },
          studentName: { type: 'string' },
          studentEmail: { type: 'string' },
          courseCode: { type: 'string' },
          courseTitle: { type: 'string' },
          status: { type: 'string', enum: ['active', 'completed', 'dropped'] },
          enrolledAt: { type: 'string', format: 'date-time' }
        }
      },
      EnrollmentEnvelope: {
        type: 'object',
        properties: { enrollment: ref('Enrollment') }
      },
      CreateEnrollmentRequest: {
        type: 'object',
        required: ['studentId', 'courseId'],
        properties: {
          studentId: { type: 'string', format: 'uuid' },
          courseId: { type: 'string', format: 'uuid' },
          status: { type: 'string', enum: ['active', 'completed', 'dropped'], default: 'active' }
        }
      },
      PaginationMeta: {
        type: 'object',
        properties: {
          page: { type: 'integer' },
          limit: { type: 'integer' },
          total: { type: 'integer' },
          totalPages: { type: 'integer' },
          hasNext: { type: 'boolean' },
          hasPrevious: { type: 'boolean' }
        }
      },
      StudentList: {
        type: 'object',
        properties: {
          items: { type: 'array', items: ref('Student') },
          meta: ref('PaginationMeta')
        }
      },
      CourseList: {
        type: 'object',
        properties: {
          items: { type: 'array', items: ref('Course') },
          meta: ref('PaginationMeta')
        }
      },
      EnrollmentList: {
        type: 'object',
        properties: {
          items: { type: 'array', items: ref('Enrollment') },
          meta: ref('PaginationMeta')
        }
      },
      StatsResponse: {
        type: 'object',
        properties: {
          stats: {
            type: 'object',
            properties: {
              students: { type: 'integer' },
              activeStudents: { type: 'integer' },
              courses: { type: 'integer' },
              activeCourses: { type: 'integer' },
              enrollments: { type: 'integer' },
              activeEnrollments: { type: 'integer' },
              completedEnrollments: { type: 'integer' },
              admins: { type: 'integer' }
            }
          },
          enrollmentsByCategory: {
            type: 'array',
            items: {
              type: 'object',
              properties: { category: { type: 'string' }, count: { type: 'integer' } }
            }
          }
        }
      },
      AuditLogList: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                userEmail: { type: 'string', nullable: true },
                action: { type: 'string' },
                entity: { type: 'string' },
                entityId: { type: 'string', nullable: true },
                details: { type: 'object' },
                createdAt: { type: 'string', format: 'date-time' }
              }
            }
          },
          meta: ref('PaginationMeta')
        }
      },
      StudentProfile: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          studentId: { type: 'string' },
          dateOfBirth: { type: 'string', format: 'date', nullable: true },
          address: { type: 'string', nullable: true },
          enrolledAt: { type: 'string', format: 'date' }
        }
      },
      Profile: {
        type: 'object',
        properties: {
          user: ref('User'),
          student: { allOf: [ref('StudentProfile')], nullable: true }
        }
      },
      UpdateProfileRequest: {
        type: 'object',
        properties: {
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          phone: { type: 'string' },
          studentId: { type: 'string' },
          dateOfBirth: { type: 'string', format: 'date' },
          address: { type: 'string' }
        }
      },
      ChangePasswordRequest: {
        type: 'object',
        required: ['currentPassword', 'newPassword'],
        properties: {
          currentPassword: { type: 'string', format: 'password' },
          newPassword: { type: 'string', format: 'password', minLength: 8 }
        }
      },
      MyCourse: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          code: { type: 'string' },
          title: { type: 'string' },
          credits: { type: 'integer' },
          instructor: { type: 'string' },
          category: { type: 'string' },
          status: { type: 'string', enum: ['active', 'inactive'] },
          enrollmentStatus: { type: 'string', enum: ['active', 'completed', 'dropped'] },
          enrolledAt: { type: 'string', format: 'date-time' }
        }
      },
      MyCoursesResponse: {
        type: 'object',
        properties: { courses: { type: 'array', items: ref('MyCourse') } }
      }
    }
  }
};
