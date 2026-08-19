# ChartWiz CRM — Developer Guide & Code Map

A practical map of the codebase so you can find and edit any feature quickly.
**Rule of thumb:** almost every feature = one **frontend page** + one **backend module** + (sometimes) a **schema field**.

---

## 1. Big picture

- **Monorepo** with npm workspaces: `server/` (API + DB) and `client/` (React UI).
- **Data flows** like this for every feature:

  ```
  Database (SQLite)  ──►  Prisma schema  ──►  Server module (route + service)
        ▲                                              │  HTTP /api/...
        │                                              ▼
  server/prisma/schema.prisma                   client hook (useData.ts etc.)
                                                       │
                                                       ▼
                                                 client page (pages/*.tsx)
  ```

- **Where the data lives:** `server/prisma/dev.db` (the real database, on the PC).
  A read‑only Excel mirror is written to `ChartWiz Data (Excel)/`.

### Tech
- **Server:** Node + Express, Prisma ORM, SQLite, Zod (validation), JWT auth.
- **Client:** React + Vite + TypeScript, Tailwind CSS, shadcn/ui components,
  TanStack Query (data fetching), React Router (pages).

---

## 2. Folder map

### Server (`server/src/`)
| Path | What it is |
|------|-----------|
| `prisma/schema.prisma` | **The database shape.** Every table & field. |
| `routes.ts` | Mounts every module under `/api/...`. Add new modules here. |
| `modules/<feature>/` | One folder per feature (routes + service + schema). |
| `lib/` | Shared helpers: `jwt.ts`, `password.ts`, `errors.ts`, `seed.ts`. |
| `utils/` | `dates.ts`, `sequence.ts` (ID/receipt numbers), `network.ts`, `audit.ts`. |
| `config/prisma.ts` | Database connection + performance tuning. |
| `app.ts` / `server.ts` | App wiring and startup. |

Each **module** usually has:
- `*.routes.ts` — the API endpoints (URL + who can call it).
- `*.service.ts` — the logic (bigger features only; small ones keep it in routes).
- `*.schema.ts` — Zod validation for request bodies (some modules inline this).

### Client (`client/src/`)
| Path | What it is |
|------|-----------|
| `pages/*.tsx` | **One file per screen.** This is usually what you edit. |
| `components/ui/` | Buttons, inputs, dialogs, tables (shared building blocks). |
| `components/<area>/` | Feature dialogs (e.g. `students/`, `leads/`, `payments/`). |
| `components/layout/` | `Sidebar.tsx`, `Topbar.tsx`, `AppShell.tsx`. |
| `hooks/` | Data fetching: `useData.ts` (most), `useLeads.ts`, `useMeta.ts`. |
| `lib/` | `api.ts` (HTTP), `format.ts` (currency/date), `confirm.ts`, `phone.ts`. |
| `store/` | `auth.ts` (login state), `theme.ts` (dark mode). |
| `types/index.ts` | TypeScript shapes shared across the UI. |
| `App.tsx` | **The route list** — maps URLs to pages. Add new pages here. |

---

## 3. Feature → files map

To change a feature, open the files on its row.

| Feature | Frontend page | Backend module | Schema table |
|--------|---------------|----------------|--------------|
| **Dashboard** | `pages/Dashboard.tsx` | `modules/dashboard/` | (reads many) |
| **Leads (list)** | `pages/Leads.tsx` | `modules/leads/` | `Lead` |
| **Lead detail** | `pages/LeadProfile.tsx` | `modules/leads/` | `Lead` |
| **Pipeline (kanban)** | `pages/Pipeline.tsx` | `modules/leads/` | `Lead` |
| **Add/Edit lead form** | `components/leads/LeadFormDialog.tsx` | `modules/leads/` | `Lead` |
| **Follow‑ups** | `pages/FollowUps.tsx`, `components/leads/FollowUpDialog.tsx` | `modules/followups/` | `FollowUp` |
| **Convert lead → student** | `components/leads/ConvertDialog.tsx` | `modules/admissions/` | `Admission`, `Student` |
| **Students (list)** | `pages/Students.tsx` | `modules/students/` | `Student` |
| **Student detail** | `pages/StudentProfile.tsx` | `modules/students/` | `Student` |
| **Add student** | `components/students/AddStudentDialog.tsx` | `modules/students/` | `Student` |
| **Admission form (full)** | `components/students/StudentDetailsDialog.tsx` | `modules/students/` | `Student` |
| **Admissions** | `pages/Admissions.tsx` | `modules/admissions/` | `Admission` |
| **Payments & dues** | `pages/Payments.tsx`, `components/payments/PaymentDialog.tsx` | `modules/payments/` | `Payment` |
| **Team (list)** | `pages/Counselors.tsx` | `modules/users/` | `User` |
| **Team member profile** | `pages/TeamMember.tsx` | `modules/users/` | `User`, `SalaryPayment`, `Attendance` |
| **Expenses & Profit** | `pages/Expenses.tsx` | `modules/expenses/` | `Expense`, `SalaryPayment`, `Payment` |
| **Courses** | `pages/Courses.tsx` | `modules/courses/` | `Course` |
| **Batches** | `pages/Batches.tsx` | `modules/batches/` | `Batch` |
| **Campaigns** | `pages/Campaigns.tsx` | `modules/campaigns/` | `Campaign` |
| **Tasks** | `pages/Tasks.tsx` | `modules/tasks/` | `Task` |
| **Reports** | `pages/Reports.tsx` | `modules/reports/` | (reads many) |
| **Settings + Update** | `pages/Settings.tsx` | `modules/settings/`, `modules/system/` | `Setting` |
| **Login** | `pages/Login.tsx` | `modules/auth/` | `User` |
| **Excel export (auto)** | — | `modules/import-export/exportAll.service.ts` | (all) |
| **Sidebar menu items** | `components/layout/Sidebar.tsx` | — | — |

---

## 4. Common edits ("How do I…")

### Rename a menu item or a page title
- Menu label: `client/src/components/layout/Sidebar.tsx` (the `NAV` array).
- Page title: the `<PageHeader title="…">` near the top of that `pages/*.tsx` file.

### Add a new field to a record (e.g. another field on Student)
1. **Schema:** add the field in `server/prisma/schema.prisma`, then run
   `npx prisma db push` inside `server/` (safe — keeps existing data).
2. **Backend:** add it to the create/update Zod schema and the `data:{…}` in
   that module's `*.routes.ts` / `*.service.ts`, and to the `select`/return.
3. **Frontend:** add the input to the form dialog and the display in the page;
   add the field to the type in `client/src/types/index.ts`.
4. (Optional) add a column in `exportAll.service.ts` so it appears in Excel.

### Add a new dropdown option (e.g. a new expense category or payment mode)
- Categories/modes are simple arrays. Search the constant (e.g. `CATEGORIES`,
  `PAY_MODES`, `PAYMENT_MODES`) in the relevant module + page and add your value.

### Change who can see/do something (permissions)
- **Menu visibility:** `Sidebar.tsx` — items without `staff: true` are admin‑only.
- **Page access:** `client/src/App.tsx` — wrapping a route in `<AdminRoute>` makes
  it admin‑only.
- **API permission:** the `requireRole("ADMIN")` call at the top of a module's
  `*.routes.ts`.

### Change a calculation (e.g. profit, pending fees)
- Profit / expenses / pending: `server/src/modules/expenses/expenses.routes.ts`
  (`monthSummary` and `computeDues`).
- Payment dues / collected: `server/src/modules/payments/payments.routes.ts`.
- Dashboard numbers: `server/src/modules/dashboard/dashboard.routes.ts`.

### Change ID / receipt / roll‑number format
- `server/src/utils/sequence.ts` (all sequential codes live here).

---

## 5. Conventions (keep the code consistent)

- **Money is stored as `Float` rupees** (`fee`, `netFee`, `discount`, `amount`), and is
  whole rupees in practice. Do the arithmetic with the helpers in
  `server/src/modules/expenses/finance.ts` (`money()`, `sumPaid()`, `studentPending()`,
  `computeProfit()`) rather than raw `+`/`-`: they round each total once, so repeated
  addition cannot drift (`0.1 + 0.2` showing as `0.30000000000000004`) and a fully-paid
  student settles to exactly zero. Those rules are covered by `finance.test.ts`.
  Format for display with `currency()` / `compactCurrency()` from `client/src/lib/format.ts`.
- **Dates:** helpers in `server/src/utils/dates.ts` and `client/src/lib/format.ts`.
- **Every API body is validated with Zod** before it touches the database.
- **Save buttons disable while saving** (`disabled={mutation.isPending}`) to
  prevent double‑submits — keep this pattern on new forms.
- **Deletes ask twice** via `confirmTwice()` (`client/src/lib/confirm.ts`).
- **Admin‑only finances/HR:** expenses, salaries and team profiles are gated
  by `requireRole("ADMIN")` on the server and `<AdminRoute>` on the client.
- **Every request re-checks the account.** `middleware/auth.ts` verifies the token *and*
  reloads the user, so deactivating someone (or changing their role) takes effect on their
  next request instead of whenever the token expires. Role and name come from the database,
  never from the token body.
- **Tests:** `npm test --workspace server` (vitest, files are `src/**/*.test.ts`). Money
  rules and access-control config are covered; add cases there when you touch either.

---

## 6. Run, build, deploy

```bash
# from the repo root
npm install            # first time
npm run dev            # server (:4000) + client (:5173) with live reload

# production build (what the Windows app runs)
npm run build
```

- **Windows deploy:** `setup.bat` (first time) and `Update ChartWiz CRM.bat`
  (updates via git pull). Auto‑update: `Enable Daily Auto-Update.bat`, or the
  **Automatic updates** switch in Settings → Database & Backup. Both register the
  same scheduled task from `_apply-schedule.bat`, which is where the times live
  (every 2 hours, 8am–8pm) and which the updater re‑applies after every update.
- **In‑app update:** Settings → Update Now (runs the updater for you).
- **Schema drift:** the updater's `db:push` step is checked now, and
  `lib/ensureSchema.ts` adds any missing nullable auth column at startup and from
  every recovery script. A database left behind by a failed update used to take
  down the login screen and `Reset Password.bat` together, which locks out the
  only person who could report it.

---

> If a specific file ever feels hard to edit, tell me which feature and I'll
> split or clean up **just that area** — targeted and low‑risk, rather than a
> blanket rewrite of a working app.
