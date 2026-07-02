# Database Schema

Normalized relational schema on **SQLite**, managed by **Prisma**. The DB file lives at
`server/prisma/dev.db` and is created + seeded automatically on install.

> SQLite via Prisma has no native enums, so enumerated columns are `String`s validated by Zod
> + shared constants (`server/src/lib/constants.ts`). Allowed values are listed per field.

## Entity relationships

```
User ──< Lead (assignedTo / createdBy)
User ──< Activity, Note, Task, FollowUp, Payment(collectedBy), Admission(counselor)

LeadSource ──< Lead
Course     ──< Lead, Admission, Student
Campaign   ──< Lead
Tag    >──< Lead   (via LeadTag join)

Lead ──1:1── Admission ──1:1── Student
Lead ──1:1── Student   (studentId, after conversion — history preserved)
Lead ──< Activity, Note, Task, FollowUp

Student ──< Payment
Note    ──< NoteHistory   (edit history)
User    ──< Notification
Setting (key/value singletons)
```

## Tables

| Table          | Purpose                                                                 |
| -------------- | ----------------------------------------------------------------------- |
| `User`         | Staff accounts. `role`: ADMIN \| COUNSELOR \| RECEPTION.                 |
| `LeadSource`   | Lead channels (Meta Ads, Instagram, Referral…). Admin-extensible.       |
| `Course`       | Programs with fee, duration, color.                                     |
| `Campaign`     | Meta ad attribution + budget/CPL. Performance computed from leads.      |
| `Tag` `LeadTag`| Free-form labels, many-to-many with leads.                              |
| `Lead`         | Core pipeline entity. Contact, attribution (UTM/campaign), stage, score.|
| `Activity`     | Immutable timeline log per lead (auto-written by services).             |
| `Note` `NoteHistory` | Rich notes with pin + full edit history.                          |
| `Task`         | Per-counselor to-dos, optionally attached to a lead.                    |
| `FollowUp`     | Scheduled touchpoints. `status`: PENDING \| COMPLETED \| MISSED.        |
| `Admission`    | Converts a lead → student (enrollment, fee, discount, net, mode).       |
| `Student`      | Admitted customer. Links back to origin `Lead`.                         |
| `Payment`      | Installments per student (receipt, mode, status, due date).             |
| `Notification` | Reserved for stored notifications (live feed is computed).              |
| `Setting`      | Key/value institute configuration (JSON-encoded values).               |

## Key fields

### Lead
`code` (LD-00001), `studentName`, `parentName`, `phone`, `altPhone`, `email`, `className`,
`school`, `board`, `city`, `state`, `courseId`, `sourceId`, `campaignId`, `utm*`,
`assignedToId`, `createdById`, `priority` (LOW|MEDIUM|HIGH), `stage`, `status`, `leadScore`
(0–100), `expectedJoinDate`, `lastContactAt`, `nextFollowUpAt`, `convertedAt`, `studentId`,
`remarks`, timestamps.

- **stage**: NEW · CONTACTED · INTERESTED · DEMO_SCHEDULED · DEMO_COMPLETED · FOLLOW_UP ·
  NEGOTIATION · JOINED · LOST
- **status**: ACTIVE · CONVERTED · LOST · INACTIVE

### The Lead → Student conversion (atomic)
On admission, a single transaction:
1. creates a `Student` (roll no, copies contact, links `leadId`),
2. creates an `Admission` (enrollment no, fee, discount, net fee),
3. optionally records a first `Payment`,
4. updates the `Lead` → `status = CONVERTED`, `stage = JOINED`, sets `studentId` +
   `convertedAt`.

Nothing is deleted — the lead remains queryable and its timeline/notes/tasks stay intact, and
the student profile links back to the originating lead.

## Indexes
Every foreign key is indexed, plus common filter/sort columns: `Lead(stage, status,
assignedToId, campaignId, sourceId, courseId, phone, createdAt, nextFollowUpAt)`,
`FollowUp(status, scheduledAt)`, `Payment(status, dueAt)`, etc. SQLite runs in **WAL** mode
for better concurrent read/write.
