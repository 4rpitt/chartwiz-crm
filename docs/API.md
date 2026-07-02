# API Reference

Base URL: `http://localhost:4000/api`
Auth: `Authorization: Bearer <jwt>` on every route except `POST /auth/login`.

Response envelope for errors: `{ "error": { "code": string, "message": string, "details"?: any } }`.
List endpoints return `{ data: T[], pagination: { page, pageSize, total, totalPages, hasNext, hasPrev } }`.

## Auth
| Method | Path                     | Role  | Body                                   |
| ------ | ------------------------ | ----- | -------------------------------------- |
| POST   | `/auth/login`            | —     | `{ email, password }` → `{ token, user }` |
| GET    | `/auth/me`               | any   | current user                           |
| POST   | `/auth/change-password`  | any   | `{ currentPassword, newPassword }`     |
| POST   | `/auth/register`         | admin | `{ name, email, password, role }`      |

## Leads
| Method | Path                       | Notes                                            |
| ------ | -------------------------- | ------------------------------------------------ |
| GET    | `/leads`                   | filters: `search, stage, status, priority, counselorId, campaignId, sourceId, courseId, city, dateFrom, dateTo, page, pageSize, sortBy, sortDir` |
| GET    | `/leads/kanban`            | grouped by stage (same filters)                  |
| GET    | `/leads/:id`               | full lead w/ followups, tasks, notes, admission  |
| GET    | `/leads/:id/timeline`      | activity log                                     |
| POST   | `/leads`                   | create                                           |
| PATCH  | `/leads/:id`               | update (diffs logged to timeline)                |
| PATCH  | `/leads/:id/stage`         | `{ stage }` — Kanban move                        |
| PATCH  | `/leads/:id/assign`        | `{ assignedToId }`                               |
| POST   | `/leads/:id/log-call`      | logs PHONE_CALL                                  |
| POST   | `/leads/:id/log-whatsapp`  | logs WHATSAPP_OPENED                             |
| POST   | `/leads/import`            | `{ rows[], skipDuplicates }`                      |
| DELETE | `/leads/:id`               | admin                                            |

## Conversion / Students / Payments
| Method | Path                     | Notes                                          |
| ------ | ------------------------ | ---------------------------------------------- |
| POST   | `/admissions/convert`    | `{ leadId, courseId, totalFee, discount, … }`  |
| GET    | `/admissions`            | list                                           |
| GET    | `/students` `/students/:id` | with fee summary                            |
| PATCH  | `/students/:id`          | update                                         |
| GET    | `/payments`              | `?studentId`, `?filter=pending`                |
| POST   | `/payments`              | record payment (auto receipt no)               |
| PATCH  | `/payments/:id`          | update                                         |

## Domain CRUD
`/notes`, `/tasks`, `/follow-ups`, `/courses`, `/campaigns`, `/sources`, `/tags`, `/users`.
Each supports GET (list) + POST/PATCH/DELETE as appropriate. Reference-data writes
(`courses`, `campaigns`, `sources`) are admin-only.

## Insights
| Method | Path                  | Notes                                  |
| ------ | --------------------- | -------------------------------------- |
| GET    | `/dashboard`          | KPI block                              |
| GET    | `/dashboard/charts`   | all chart series                       |
| GET    | `/analytics`          | summary, lead aging, monthly series    |
| GET    | `/reports/summary`    | `?preset=daily\|weekly\|monthly`       |
| GET    | `/reports/campaigns`  | campaign ROI table                     |
| GET    | `/reports/counselors` | counselor performance                  |
| GET    | `/reports/lost-leads` | lost-lead report                       |
| GET    | `/reports/pending-payments` | dues report                      |
| GET    | `/search?q=`          | global search (leads/students/…)       |
| GET    | `/notifications`      | live computed feed                     |

## Export / Import / Backup
| Method | Path                          | Notes                                |
| ------ | ----------------------------- | ------------------------------------ |
| GET    | `/export/leads?format=csv\|xlsx\|pdf` | honors lead filters          |
| GET    | `/export/students?format=…`   | with fee summary                     |
| GET    | `/export/payments?format=…`   |                                      |
| POST   | `/import/check-duplicates`    | `{ phones[] }` → existing            |
| GET    | `/backup`                     | admin — list                         |
| POST   | `/backup`                     | admin — create                       |
| GET    | `/backup/:name/download`      | admin                                |
| POST   | `/backup/restore`             | admin — `{ name }`                   |
| DELETE | `/backup/:name`               | admin                                |

## Settings
| Method | Path        | Notes                          |
| ------ | ----------- | ------------------------------ |
| GET    | `/settings` | flat key→value object          |
| PUT    | `/settings` | admin — bulk upsert            |
