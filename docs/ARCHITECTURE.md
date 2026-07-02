# Coaching CRM — Architecture

A local-first, production CRM for a coaching institute that runs Meta (Facebook/Instagram)
ads and handles WhatsApp Business leads from first message through admission, payment, and
student lifecycle.

## 1. High-level shape

```
coaching-crm/                 (npm workspaces monorepo)
├── server/                   Express + Prisma + SQLite REST API
├── client/                   React + Vite + TS SPA
└── docs/                     Architecture, API, and user docs
```

- **One command to run everything.** `npm install` bootstraps both workspaces and
  auto-initializes the database (`postinstall` → `prisma db push` + idempotent seed).
  `npm run dev` runs API + client together via `concurrently`.
- **Everything stays on the machine.** SQLite file at `server/prisma/dev.db`. No cloud
  services of any kind. Backups are plain file copies under `server/backups/`.

## 2. Backend architecture (clean, modular)

Layered, feature-module architecture. Each business domain is a self-contained module:

```
src/
├── server.ts               App entry: boots HTTP server, runs startup tasks
├── app.ts                  Express app: middleware pipeline, route mounting
├── config/                 Env, constants, Prisma client singleton
├── lib/                    Cross-cutting helpers (jwt, password, errors, logger)
├── middleware/             auth, rbac, validate, error-handler, rate-limit, not-found
├── modules/<domain>/       One folder per domain:
│   ├── *.routes.ts         Express router (URL → controller)
│   ├── *.controller.ts     HTTP layer (req/res, status codes)
│   ├── *.service.ts        Business logic + Prisma queries
│   └── *.schema.ts         Zod request/response validation
└── utils/                  Pure helpers (pagination, dates, activity logging, export)
```

Request flow:

```
HTTP → route → [auth] → [rbac] → [validate(zod)] → controller → service → Prisma → SQLite
                                                          │
                                                  activity logger (timeline)
```

Cross-cutting concerns:

- **Auth**: JWT (access token), bcrypt password hashing, `Authorization: Bearer`.
- **RBAC**: roles `ADMIN`, `COUNSELOR`, `RECEPTION`. Counselors are scoped to their own
  leads at the service layer; admin sees everything.
- **Validation**: every mutating endpoint validates body/params/query with Zod.
- **Activity log**: a single `logActivity()` helper writes to the `Activity` table so the
  lead timeline is populated automatically (created, edited, stage changed, note added…).
- **Errors**: typed `AppError` + central error handler → consistent JSON envelope.
- **Security**: helmet, CORS, express-rate-limit, input sanitization, JWT-protected routes.

## 3. Frontend architecture

```
src/
├── main.tsx / App.tsx       Providers (Query, Router, Theme) + route tree
├── pages/                   One folder/file per sidebar destination
├── components/
│   ├── ui/                  shadcn/ui primitives
│   ├── layout/              AppShell, Sidebar, Topbar
│   ├── leads/ students/ …   Feature components (Kanban, tables, forms, dialogs)
│   └── charts/              Recharts wrappers
├── lib/                     api client (axios), query client, utils, formatters
├── hooks/                   TanStack Query hooks per domain (useLeads, useDashboard…)
├── store/                   Zustand stores (auth, theme, ui)
└── types/                   Shared TS types mirroring the API
```

- **Data**: TanStack Query for all server state (caching, mutations, invalidation).
- **Tables**: TanStack Table with server-side pagination + debounced search.
- **Forms**: React Hook Form + Zod resolvers, shared field components.
- **Kanban**: dnd-kit draggable lead cards; drop → PATCH stage → optimistic update.
- **Theme**: class-based dark/light via Zustand + `localStorage`, Tailwind `dark:`.
- **Auth**: JWT in Zustand + localStorage; axios interceptor attaches token; protected
  routes redirect to `/login`.

## 4. Domain model & the Lead → Student split

The institute has two distinct populations that share history:

- **Lead** — a potential customer. Lives in the pipeline (Kanban). Has full marketing
  attribution (campaign, ad set, ad, UTMs), counselor, stage, score, follow-ups, tasks,
  notes, and a timeline.
- **Student** — a current, admitted customer. Created by the **Admission** that converts a
  lead.

Conversion rule:

```
Lead ──(Admission)──► Student
  │                      │
  │  status = CONVERTED  │  appears in Students module
  └── stays in CRM, links to Student & preserves all history (timeline, notes, tasks)
```

A `Lead` keeps a nullable `studentId`/`convertedAt`; a `Student` keeps `leadId` so the
full lead history is always reachable from the student profile. Nothing is deleted.

See [DATABASE.md](./DATABASE.md) for the full normalized schema and relationships.

## 5. Performance & reliability

- Indexed columns on every foreign key and on common filter/sort fields (stage, status,
  counselorId, phone, createdAt).
- Server-side pagination on all list endpoints; debounced global search.
- Optimized aggregate queries for the dashboard/analytics (grouped counts, not N+1).
- WAL mode on SQLite for concurrent read/write.
- Daily automatic backup + manual backup/restore of the SQLite file.
