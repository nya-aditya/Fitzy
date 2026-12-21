# Fitzy Backend (V1)

REST API for Fitzy built with **Express 5 + TypeScript 6 + Zod 4 + Prisma 7 + PostgreSQL**.

## Folder Structure & Request Flow

```text
Mobile App (Expo / RN)
   ↓ HTTP JSON
src/routes/       → Maps URL + HTTP method to middleware & controller
   ↓
src/middleware/   → Cross-cutting checks (Zod validation, later auth)
   ↓
src/controllers/  → Thin HTTP layer (reads req, calls service, returns res)
   ↓
src/services/     → Business logic (no Express req/res imports here)
   ↓
src/config/prisma.ts → Shared PrismaClient singleton via @prisma/adapter-pg
   ↓
PostgreSQL
```

| File / Folder | Responsibility |
| --- | --- |
| `src/config/env.ts` | Loads and validates `.env` once at startup using Zod. |
| `src/config/prisma.ts` | Lazy `PrismaClient` singleton using `@prisma/adapter-pg` + clean disconnect helper. |
| `prisma.config.ts` | Prisma 7 central config (schema path, migrations path, seed command, `DATABASE_URL`). |
| `prisma/schema.prisma` | Fitzy V1 database models (`User`, `Profile`, `Goal`, `Food`, `FoodLog`, `Exercise`, `Workout`, `WorkoutSet`, `DailyStats`, `Recommendation`). |
| `prisma/seed.ts` | Idempotent seed entry point invoking `prisma/seed/foods.ts` and `prisma/seed/exercises.ts`. |
| `src/utils/AppError.ts` | Typed error class for expected HTTP errors (400, 401, 404, etc.). |
| `src/middleware/validate.ts` | Validates `body`, `query`, and `params` with Zod before controllers run. |
| `src/middleware/errorHandler.ts` | Converts unmatched routes (404), `AppError`, invalid JSON, and unexpected errors into a consistent JSON response. |
| `src/services/health.service.ts` | Checks API health and runs `SELECT 1` against PostgreSQL when configured. |
| `src/controllers/health.controller.ts` | Thin handler returning `200` (ok) or `503` (degraded). |
| `src/routes/health.routes.ts` | Defines `GET /`. Mounted at both `/health` and `/v1/health`. |
| `src/routes/index.ts` | Central `/v1` router where future feature routes mount. |
| `src/app.ts` | Builds the Express app without calling `listen()` (clean for tests). |
| `src/server.ts` | Starts the HTTP server and closes both HTTP and Prisma pools on shutdown. |

## Local PostgreSQL Setup

Currently using local **Homebrew PostgreSQL 18** (`postgresql@18`) on `localhost:5432` (Docker can be added later once Docker Desktop / OrbStack / Colima is installed).

```bash
# Ensure PostgreSQL is running
brew services start postgresql@18

# Create the database (one-time)
createdb fitzy

# Copy env template and set your Mac username (or user:password for Docker/cloud)
cp .env.example .env
```

## Response Format

Health check (`GET /v1/health`):
```json
{
  "data": {
    "status": "ok",
    "service": "fitzy-backend",
    "environment": "development",
    "database": "connected",
    "uptimeSeconds": 1,
    "timestamp": "2026-12-21T19:28:20.484Z"
  }
}
```

Errors wrap details in `error`:
```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Route GET /v1/unknown not found"
  }
}
```

## Local Commands

Run these from inside `backend/`:

```bash
npm install
npm run db:generate       # Generates Prisma Client into src/generated/prisma (gitignored)
npm run prisma:validate   # Validates prisma/schema.prisma
npm run db:seed           # Seeds starter foods & exercises (idempotent)
npm run dev               # Runs with hot-reload via tsx watch on http://localhost:4000
npm run typecheck         # Type-checks without emitting files
npm run build             # Compiles TypeScript to dist/
npm start                 # Runs compiled dist/server.js
```

## Starter Seed Data

Run `npm run db:seed` (invokes `prisma db seed` → `tsx prisma/seed.ts` configured in `prisma.config.ts`):

- **Foods (`prisma/seed/foods.ts`):** 52 Indian student / hostel foods across `protein`, `dairy`, `legumes`, `staple`, `meal`, `fruit`, and `snack` categories with approximate macros and student-level `₹` cost estimates. Tagged with `source: FITZY` and `provider: "FITZY_STARTER_DATA"`.
- **Exercises (`prisma/seed/exercises.ts`):** 27 foundational exercises across push, pull, legs, core, and cardio.
- **Idempotency:** Repeated runs upsert foods by `(provider, providerFoodId)` and exercises by unique `name`, so counts stay unchanged and unrelated user data is never touched.
- **Note:** Starter nutrition and `₹` values are approximate reference estimates for V1 development, not lab-verified values. Provider-backed nutrition data will be integrated in a later step.

## Next Step (Step 5)

Start implementing the first V1 REST API vertical slice (routes → controllers → services) using the seeded PostgreSQL database.
