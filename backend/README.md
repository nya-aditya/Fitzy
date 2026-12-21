# Fitzy Backend (V1)

REST API for Fitzy built with **Express 5 + TypeScript + Zod**.
PostgreSQL and Prisma are intentionally deferred to Step 2.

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
(Step 2) Prisma → PostgreSQL
```

| File / Folder | Responsibility |
| --- | --- |
| `src/config/env.ts` | Loads and validates `.env` once at startup using Zod. |
| `src/utils/AppError.ts` | Typed error class for expected HTTP errors (400, 401, 404, etc.). |
| `src/middleware/validate.ts` | Validates `body`, `query`, and `params` with Zod before controllers run. |
| `src/middleware/errorHandler.ts` | Converts unmatched routes (404), `AppError`, invalid JSON, and unexpected errors into a consistent JSON response. |
| `src/services/health.service.ts` | Example service returning API health status without knowing about HTTP. |
| `src/controllers/health.controller.ts` | Thin handler connecting HTTP to `health.service`. |
| `src/routes/health.routes.ts` | Defines `GET /`. Mounted at both `/health` and `/v1/health`. |
| `src/routes/index.ts` | Central `/v1` router where future feature routes mount. |
| `src/app.ts` | Builds the Express app without calling `listen()` (clean for tests). |
| `src/server.ts` | Starts the HTTP server and handles graceful shutdown. |

## Response Format

Success responses wrap payloads in `data`:
```json
{
  "data": {
    "status": "ok",
    "service": "fitzy-backend",
    "environment": "development",
    "database": "not_configured",
    "uptimeSeconds": 12,
    "timestamp": "2026-12-22T00:00:00.000Z"
  }
}
```

Error responses wrap details in `error`:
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
cp .env.example .env   # Optional; defaults work without a .env file
npm install
npm run dev            # Runs with hot-reload via tsx watch on http://localhost:4000
npm run typecheck      # Type-checks without emitting files
npm run build          # Compiles TypeScript to dist/
npm start              # Runs compiled dist/server.js
```

## Quick Smoke Test

While `npm run dev` is running:

```bash
curl http://localhost:4000/v1/health
```

## Next Steps (Step 2)

1. Choose and configure PostgreSQL (local install, Docker, Neon, or Supabase).
2. Add Prisma (`schema.prisma`, first migration, and Indian/hostel food `seed.ts`).
3. Build vertical slices: Auth + Onboarding → Foods + FoodLogs + Budget → Mess Mode → Workouts → Rule-based Recommendations ("What should I do now?" + "Why?") → XP & Streaks.
