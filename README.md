# Student Management System

A full-stack student and course management application built for the YMBA FutureGen technical assessment.

Users sign in with JWT authentication. Administrators manage students, courses and enrollments from a responsive admin panel. Students can view and update their profile and see their enrolled courses.

## Live application

Live URL: not deployed yet. The repository is Docker-ready and can be deployed to a platform that supports containers.

## Features

- Next.js App Router frontend with TypeScript and a responsive UI
- JWT login with short-lived access tokens and rotating refresh tokens
- Passwords hashed with bcrypt
- HTTP-only cookie session handled through Next.js route handlers
- Role-based access control for `admin` and `student`, enforced by the API
- Admin dashboard with student, course and enrollment statistics
- Student and course CRUD with search, filters, sorting and pagination
- Student enrollment management
- Student profile editing and password change
- CSV export for students
- Audit log for mutations
- Input validation, central error handling and rate limiting
- PostgreSQL migrations and idempotent seed data
- OpenAPI specification with interactive Swagger UI
- Dockerfile and Docker Compose setup for the full stack
- Automated tests and a GitHub Actions CI pipeline

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 15 App Router, React 19, TypeScript, custom CSS |
| Backend | Node.js 22, Express, TypeScript, Zod, JWT, bcrypt |
| Database | PostgreSQL 16 |
| Documentation | OpenAPI 3 / Swagger UI, API.md |
| Containers | Docker, Docker Compose |
| CI | GitHub Actions |

## Architecture

```text
Browser
  │
  ├── Next.js web application (port 3000)
  │     ├── App Router pages and protected routes
  │     ├── /api/auth/login, /api/auth/refresh, /api/auth/logout
  │     └── /api/* proxy that attaches the access token and refreshes it once on 401
  │
  └── Express REST API (port 4000)
        ├── JWT authentication and role checks
        ├── Students, courses, enrollments, profile, stats and audit logs
        └── PostgreSQL (port 5432)
```

The browser never reads or stores tokens in local storage. The web app keeps tokens in HTTP-only cookies and proxies API calls from the same origin.

## Quick start with Docker

Prerequisite: Docker Desktop with Docker Compose.

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Set strong values for `JWT_SECRET` and `JWT_REFRESH_SECRET` in `.env` before using the system outside local development.

| Service | URL |
| --- | --- |
| Web application | http://localhost:3000 |
| REST API | http://localhost:4000 |
| Swagger UI | http://localhost:4000/api-docs |
| Health check | http://localhost:4000/health |
| PostgreSQL | localhost:5432 |

The API container runs migrations and the idempotent seed script before starting.

### Demo credentials

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@ymba.edu` | `Admin@123` |
| Student | `nimal@student.ymba.edu` | `Student@123` |

Additional seeded students use `Student@123`.

## Environment variables

Copy `.env.example` to `.env`.

| Variable | Purpose | Example |
| --- | --- | --- |
| `POSTGRES_USER` | PostgreSQL user | `postgres` |
| `POSTGRES_PASSWORD` | PostgreSQL password | `postgres` |
| `POSTGRES_DB` | Database name | `student_management` |
| `POSTGRES_PORT` | Host port for PostgreSQL | `5432` |
| `DATABASE_URL` | API database connection string | `postgres://postgres:postgres@db:5432/student_management` |
| `JWT_SECRET` | Access token signing secret | long random string |
| `JWT_REFRESH_SECRET` | Refresh token signing secret | different long random string |
| `ACCESS_TOKEN_TTL` | Access token lifetime | `15m` |
| `REFRESH_TOKEN_TTL` | Refresh token lifetime | `7d` |
| `API_PORT` | Host port for the API | `4000` |
| `WEB_PORT` | Host port for the web app | `3000` |
| `API_INTERNAL_URL` | Internal API URL used by Next.js route handlers | `http://api:4000` |
| `CORS_ORIGIN` | Allowed browser origin for direct API use | `http://localhost:3000` |
| `COOKIE_SECURE` | Set to `true` when serving over HTTPS | `false` |
| `NEXT_TELEMETRY_DISABLED` | Disable Next.js telemetry | `1` |
| `NODE_ENV` | Runtime environment | `development` |

Do not commit `.env`. The repository only contains `.env.example` with placeholder values.

## Local development without Docker

Start PostgreSQL first:

```powershell
docker compose up -d db
```

Create `.env` from `.env.example` and change the database host to `localhost`:

```text
DATABASE_URL=postgres://postgres:postgres@localhost:5432/student_management
```

API:

```powershell
cd api
npm install
npm run build
npm run migrate
npm run seed
npm run dev
```

Web:

```powershell
cd web
npm install
npm run dev
```

The web app defaults `API_INTERNAL_URL` to `http://localhost:4000` when it is not set. In Docker, Compose sets it to `http://api:4000`.

## Useful commands

| Command | Location | Purpose |
| --- | --- | --- |
| `npm run dev` | `api` | Start the API in watch mode |
| `npm run build` | `api` | Compile TypeScript to `dist` |
| `npm run migrate` | `api` | Apply SQL migrations |
| `npm run seed` | `api` | Insert demo data idempotently |
| `npm test` | `api` | Run unit tests |
| `npm run typecheck` | `api` | Type-check without emitting |
| `npm run dev` | `web` | Start Next.js in development |
| `npm run build` | `web` | Build the production frontend |
| `npm run lint` | `web` | Run ESLint |
| `npm run typecheck` | `web` | Type-check the frontend |
| `docker compose up --build` | root | Build and run the full system |
| `docker compose down -v` | root | Stop the system and remove the database volume |

## API documentation

- Interactive Swagger UI: `http://localhost:4000/api-docs`
- Human-readable endpoint reference: [API.md](./API.md)

All application endpoints are under `/api/v1`. The frontend calls the Next.js `/api/*` route handlers, which proxy requests to the Express API with the authenticated access token.

### Authentication flow

1. `POST /api/v1/auth/login` returns an access token, a refresh token and the user.
2. The Next.js login route stores both tokens in HTTP-only cookies.
3. API requests include the access token as `Authorization: Bearer <token>`.
4. If an API request returns `401`, the proxy rotates the refresh token once and retries.
5. `POST /api/v1/auth/logout` revokes the refresh token and clears cookies.

Refresh tokens are stored as SHA-256 hashes in PostgreSQL. Every refresh rotates the token and revokes the previous one.

## Database

Schema migrations are in `api/migrations`.

- `001_init.sql` creates users, students, courses, enrollments, refresh tokens and audit logs.
- `api/src/db/migrate.ts` applies migrations in filename order and records them in `schema_migrations`.
- `api/src/db/seed.ts` creates one admin, five students, six courses and sample enrollments.

The seed script is safe to run repeatedly.

## Testing

```powershell
cd api
npm test
npm run typecheck
npm run build

cd ../web
npm run lint
npm run typecheck
npm run build
```

The API integration tests run against a seeded PostgreSQL database and cover health checks, invalid login, protected admin routes, student RBAC denial, pagination, CSV export, refresh-token rotation and logout revocation. Set `DATABASE_URL` to a seeded database before running `npm test`; the CI workflow starts PostgreSQL and runs migrations and seeding automatically.

## Project structure

```text
.
├── api
│   ├── migrations
│   ├── src
│   │   ├── config
│   │   ├── db
│   │   ├── docs
│   │   ├── middleware
│   │   ├── modules
│   │   │   ├── admin
│   │   │   ├── auth
│   │   │   ├── courses
│   │   │   ├── enrollments
│   │   │   ├── profile
│   │   │   └── students
│   │   ├── types
│   │   └── utils
│   ├── tests
│   ├── Dockerfile
│   └── package.json
├── web
│   ├── public
│   ├── src
│   │   ├── app
│   │   │   ├── (app)
│   │   │   ├── api
│   │   │   └── login
│   │   ├── components
│   │   ├── lib
│   │   └── middleware.ts
│   ├── Dockerfile
│   └── package.json
├── .env.example
├── docker-compose.yml
├── API.md
└── README.md
```

## Security notes

- Passwords are hashed with bcrypt (cost 12) and never returned by the API.
- Access tokens expire after 15 minutes by default.
- Refresh tokens expire after 7 days, are stored hashed, rotate on use and are revoked on logout or password change.
- The API checks the user record and role on every protected request, so role restrictions are enforced server-side.
- All SQL queries use parameterized values. Sort columns are selected from fixed allowlists.
- Request bodies and query strings are validated with Zod.
- Helmet sets security headers and rate limiting protects all routes, with stricter limits on login and refresh.
- Mutating admin and profile operations write audit log entries.
- Secrets are provided through environment variables and are not committed.

## Git workflow

The repository uses a PR-style workflow:

- `main` contains stable, deployable code.
- `develop` is the integration branch.
- `feature/auth`, `feature/admin-api`, `feature/web-ui`, `feature/docker-docs` and `feature/ci-tests` are feature branches merged into `develop` with `--no-ff` merge commits that reference pull requests.
- `develop` is merged into `main` after verification.

## CI

The GitHub Actions workflow in `.github/workflows/ci.yml`:

- Starts a PostgreSQL service
- Installs API dependencies, type-checks, tests and builds the API
- Installs web dependencies, lints, type-checks and builds the frontend
