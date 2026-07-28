# 🎓 Coaching CRM

A complete, **local-first** CRM for a coaching institute that runs Meta (Facebook/Instagram)
ads and handles WhatsApp Business leads — from the first message all the way to admission,
payment, and student management.

Built to be the **central operating system** of the institute: leads, pipeline, follow-ups,
admissions, students, payments, campaigns, counselors, analytics, and reports — all on your
own machine, with no cloud database.

> Comparable in scope to HubSpot CRM, customized for coaching institutes running Meta Ads.

---

## ✨ Highlights

- **Local & private** — SQLite database on your computer. No Firebase, Supabase, Mongo Atlas,
  or any cloud service. Your data never leaves the machine.
- **One-command setup** — `npm install` auto-initializes the database and seeds realistic
  demo data; `npm run dev` runs the API + UI together.
- **Premium SaaS UI** — React + Tailwind + shadcn/ui, soft shadows, rounded cards, animated
  transitions, **dark & light mode**, fully responsive.
- **Two connected worlds** — **Leads** (potential customers) and **Students** (admitted
  customers). A lead becomes a student on admission while *all lead history is preserved* and
  the lead is marked **Converted**.

---

## 🧱 Tech Stack

| Layer        | Tech                                                                 |
| ------------ | ------------------------------------------------------------------- |
| Frontend     | React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Framer Motion      |
| Data/Routing | TanStack Query, TanStack Table, React Router, Zustand                |
| Forms        | React Hook Form + Zod                                                |
| Charts       | Recharts                                                            |
| Kanban       | dnd-kit (drag & drop)                                                |
| Backend      | Node.js, Express, Prisma ORM                                         |
| Database     | SQLite (auto-initialized)                                            |
| Auth         | JWT + bcrypt                                                         |
| Exports      | Excel (ExcelJS), CSV, PDF (PDFKit)                                   |
| Icons        | Lucide React                                                        |

---

## 🚀 Getting Started

### Prerequisites
- **Node.js 18+** installed once (https://nodejs.org → "LTS"). Tested on Node 24.

### Option A — Windows desktop (no terminal, no password) ⭐ recommended for daily use

This is how the institute runs it day-to-day:

1. **Double-click `Coaching CRM.vbs`.** First run shows a setup window for a few minutes
   (installs + builds + creates a Desktop shortcut), then opens the app in the browser.
2. **After that, double-click the "Coaching CRM" Desktop icon** any time — it launches
   silently and opens **http://localhost:4000** straight to the dashboard.
3. To stop the background server: double-click **`Stop CRM.bat`**.

**Everyone signs in with their own email and password.** The admin creates each staff
account (Team → Add member); there is no self-signup, so only people the admin has added
can get in. See [`START HERE.txt`](START%20HERE.txt) for the client-facing instructions.

> Single-window app: the API process also serves the UI, so it's one click → one URL.
> The server auto-opens the browser, and a second launch just re-opens the existing one.

### Option B — Developer mode

```bash
npm install      # creates SQLite DB + seeds demo data (postinstall)
npm run dev      # API → :4000, UI (hot reload) → :5173
```

### Production build / run anywhere

```bash
npm run build                       # builds server (tsc) + client (vite)
npm start                           # one process: serves API + UI at :4000
# open http://localhost:4000
```

### Staff access over the office Wi-Fi

The server listens on the whole network, so staff can use the app from their own laptop
or phone while on the **same Wi-Fi** — the address is written to
`ChartWiz - Staff Link.txt` each time the app starts (e.g. `http://192.168.1.6:4000`).

Access is controlled entirely by the admin:

- The admin creates each account under **Team → Add member** (email + password + role).
- **There is no self-signup.** Someone without an account cannot get in, even on the Wi-Fi.
- Removing a member takes effect **immediately** — their existing session stops working on
  the next request, not whenever their token happens to expire.
- Changing someone's role also applies immediately.

> **Changing a sign-in email or password:** double-click **`Change Admin Login.bat`**. It
> lists the accounts, asks which one to change, and takes a new email and/or password
> (the password is typed hidden). Use it when someone is locked out, or to move the admin
> onto a different email address — the in-app change needs the current password, and the
> UI cannot change an email at all.
>
> From a terminal the same thing is:
>
> ```bash
> npm run list-users --workspace server
> npm run set-login --workspace server -- <current-email> --email <new> --password <new>
> ```

> **Security keys are per-computer.** On first start each install generates its own
> sign-in key and saves it to `server/.env` — nothing is shared between installations,
> and the key is never committed to git.

> **`AUTH_DISABLED` is ignored on a networked install.** It exists only for a single-PC
> kiosk setup, and is refused unless the server is bound to `HOST=127.0.0.1` — otherwise
> it would hand admin rights to anyone who can open the address.

> DB auto-initializes via `postinstall`. Re-run: `npm run db:init`. Wipe + reseed:
> `npm run db:reset` (inside `server/`).

---

## 📁 Project Structure

```
coaching-crm/
├── package.json            # npm workspaces + dev/build scripts
├── server/                 # Express + Prisma + SQLite API
│   ├── prisma/schema.prisma
│   └── src/
│       ├── server.ts app.ts routes.ts
│       ├── config/ lib/ middleware/ utils/
│       └── modules/<domain>/   # routes · controller · service · schema
├── client/                 # React + Vite SPA
│   └── src/
│       ├── pages/ components/ hooks/ lib/ store/ types/
└── docs/                   # ARCHITECTURE.md · DATABASE.md · API.md
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design.

---

## 🧭 Modules

- **Dashboard** — leads today/week/month, admissions, revenue, pending revenue, conversion %,
  follow-ups today/overdue, missed calls, best campaign/counselor, avg conversion time, plus
  8 charts (lead trend, revenue, admissions, funnel, sources, courses, campaign & counselor
  performance).
- **Leads** — searchable/filterable table, CSV/Excel import with column mapping & duplicate
  detection, CSV/Excel/PDF export, WhatsApp & call buttons (auto-logged to timeline).
- **Pipeline** — Kanban board with 9 stages; drag a card to change its stage instantly.
- **Lead Profile** — Overview, Timeline (auto-logged activity), Notes (pin/edit/history),
  Tasks, Follow-ups, Payments, Admission, Documents.
- **Admissions** — convert a lead → student in one transaction (preserves history).
- **Students** — independent module with fee summary; profile shows payments + lead history.
- **Payments** — installments, pending dues, receipts, collected-by tracking.
- **Courses / Campaigns / Counselors / Sources / Tags** — admin-managed reference data with
  live performance metrics (ROI, conversion, revenue).
- **Tasks & Follow-ups** — personal to-dos and scheduled touchpoints with overdue tracking.
- **Expenses & Profit** — salaries, running costs and collected revenue per month, with
  live outstanding fees. Admin-only.
- **Batches** — course batches with their own timings and student lists.
- **Reports** — daily/weekly/monthly summary, campaign, counselor, lost-lead, pending-payment.
- **Settings** — institute profile, custom lead sources, daily/manual **backup & restore**,
  password change.

---

## 🔐 Roles & Permissions

| Role        | Access                                                            |
| ----------- | ---------------------------------------------------------------- |
| `ADMIN`     | Everything — staff, courses, campaigns, sources, backups, delete |
| `COUNSELOR` | Their own assigned leads + personal tasks/follow-ups             |
| `RECEPTION` | Lead entry + admissions, sees all leads                          |

---

## 💾 Backups

- **Automatic**: a daily backup runs in the background (keeps the latest 14).
- **Manual**: Settings → Database → *Backup Now*. Download or restore any backup.
- Backups are plain SQLite file copies in `server/backups/`.

---

## 📜 Useful scripts

| Command               | What it does                              |
| --------------------- | ----------------------------------------- |
| `npm run dev`         | API + UI together                         |
| `npm run build`       | Build server + client                     |
| `npm run db:init`     | Generate client, push schema, seed        |
| `npm run db:seed`     | Re-run idempotent seed                    |
| `npm run db:studio`   | Open Prisma Studio (DB GUI)               |
| `npm run db:reset`*   | Wipe + reseed (*run inside `server/`)     |
| `npm test --workspace server` | Run the server test suite         |
| `npm run set-password --workspace server -- <email> <password>` | Reset someone's password |

---

## 📄 License

MIT — yours to use and customize for your institute.
