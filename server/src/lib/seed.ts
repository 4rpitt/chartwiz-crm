/**
 * Idempotent database seed.
 * - Always ensures reference data (settings, lead sources, courses) and a default admin.
 * - Seeds a realistic sample dataset (counselors, campaigns, leads, follow-ups, admissions,
 *   payments) ONLY when there are no leads yet, so the dashboard is populated on first run
 *   without clobbering real data on subsequent runs.
 *
 * Safe to run repeatedly (npm run db:seed).
 */
import { prisma, enableWal } from "../config/prisma.js";
import { hashPassword } from "./password.js";
import { env } from "../config/env.js";
import {
  nextLeadCode,
  nextEnrollmentNo,
  nextRollNo,
  nextReceiptNo,
} from "../utils/sequence.js";

const DEFAULT_SOURCES = [
  { name: "Meta Ads", slug: "meta-ads", color: "#1877f2", icon: "Facebook", isSystem: true },
  { name: "Instagram", slug: "instagram", color: "#e1306c", icon: "Instagram", isSystem: true },
  { name: "Facebook", slug: "facebook", color: "#1877f2", icon: "Facebook", isSystem: true },
  { name: "YouTube", slug: "youtube", color: "#ff0000", icon: "Youtube", isSystem: true },
  { name: "Telegram", slug: "telegram", color: "#229ed9", icon: "Send", isSystem: true },
  { name: "WhatsApp", slug: "whatsapp", color: "#25d366", icon: "MessageCircle", isSystem: true },
  { name: "Referral", slug: "referral", color: "#16a34a", icon: "Users", isSystem: true },
  { name: "Walk In", slug: "walk-in", color: "#f59e0b", icon: "DoorOpen", isSystem: true },
  { name: "Google", slug: "google", color: "#ea4335", icon: "Search", isSystem: true },
  { name: "Website", slug: "website", color: "#0ea5e9", icon: "Globe", isSystem: true },
  { name: "Phone", slug: "phone", color: "#8b5cf6", icon: "Phone", isSystem: true },
  { name: "Other", slug: "other", color: "#64748b", icon: "MoreHorizontal", isSystem: true },
];

// ChartWiz programs (https://chartwiz.co.in). Fees are editable in-app under Courses.
const DEFAULT_COURSES = [
  { name: "Smart Trader – Online Mastery", code: "STOM", fee: 9000, durationMonths: 3, color: "#10b981", description: "Live online classes from basics to advanced — chart analysis, virtual trading & personal mentorship" },
  { name: "Pro Investor – Offline Elite", code: "PIOE", fee: 14500, durationMonths: 4, color: "#6366f1", description: "Classroom training with printed material, live terminal practice & expert guest lectures" },
  { name: "Technical Analysis Masterclass", code: "TA", fee: 6000, durationMonths: 2, color: "#f59e0b", description: "Chart patterns, indicators and price-action trading" },
  { name: "Options & Derivatives", code: "FNO", fee: 7500, durationMonths: 2, color: "#0ea5e9", description: "Futures, options strategies and risk management" },
  { name: "Stock Market Foundation", code: "SMF", fee: 3000, durationMonths: 1, color: "#8b5cf6", description: "Beginner crash course — markets, IPOs, demat & investing basics" },
];

const DEFAULT_SETTINGS: Record<string, unknown> = {
  instituteName: "ChartWiz",
  tagline: "Future investors are made today",
  logoUrl: "",
  address: "",
  city: "",
  state: "",
  phone: "",
  email: "info@chartwiz.co.in",
  website: "https://chartwiz.co.in",
  currency: "INR",
  currencySymbol: "₹",
  countryCode: "91",
  autoBackup: true,
};

async function ensureSettings() {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    const existing = await prisma.setting.findUnique({ where: { key } });
    if (!existing) {
      await prisma.setting.create({ data: { key, value: JSON.stringify(value) } });
    }
  }
}

async function ensureSources() {
  let order = 0;
  for (const s of DEFAULT_SOURCES) {
    await prisma.leadSource.upsert({
      where: { slug: s.slug },
      update: {},
      create: { ...s, sortOrder: order++ },
    });
  }
}

async function ensureCourses() {
  for (const c of DEFAULT_COURSES) {
    await prisma.course.upsert({
      where: { name: c.name },
      update: {},
      create: c,
    });
  }
}

/** Creates the default admin ONLY if no admin exists yet (never duplicates). */
async function ensureDefaultAdmin() {
  const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
  if (adminCount > 0) return;
  await prisma.user.create({
    data: {
      name: env.SEED_ADMIN_NAME,
      email: env.SEED_ADMIN_EMAIL,
      passwordHash: await hashPassword(env.SEED_ADMIN_PASSWORD),
      role: "ADMIN",
      avatarColor: "#6366f1",
    },
  });
  console.log(`  → admin created: ${env.SEED_ADMIN_EMAIL} / ${env.SEED_ADMIN_PASSWORD}`);
}

/** Demo counselors — only on a truly fresh install (guarded by the seed flag in main). */
async function seedDemoCounselors() {
  const counselors = [
    { name: "Priya Sharma", email: "priya@institute.com", role: "COUNSELOR", avatarColor: "#ec4899" },
    { name: "Rahul Verma", email: "rahul@institute.com", role: "COUNSELOR", avatarColor: "#14b8a6" },
    { name: "Anjali Gupta", email: "anjali@institute.com", role: "COUNSELOR", avatarColor: "#f97316" },
    { name: "Reception Desk", email: "reception@institute.com", role: "RECEPTION", avatarColor: "#8b5cf6" },
  ];
  for (const c of counselors) {
    const exists = await prisma.user.findUnique({ where: { email: c.email } });
    if (!exists) {
      await prisma.user.create({ data: { ...c, passwordHash: await hashPassword("password123") } });
    }
  }
}

// ── sample data helpers ──────────────────────────────────────────────────────
const FIRST = ["Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Ananya", "Diya", "Saanvi", "Ishaan", "Kabir", "Myra", "Aryan", "Riya", "Kiara", "Reyansh", "Anika", "Advait", "Navya", "Dhruv"];
const LAST = ["Sharma", "Verma", "Gupta", "Singh", "Patel", "Kumar", "Reddy", "Nair", "Iyer", "Joshi", "Mehta", "Agarwal", "Bose", "Rao", "Malhotra"];
const CITIES = [["New Delhi", "Delhi"], ["Mumbai", "Maharashtra"], ["Bengaluru", "Karnataka"], ["Pune", "Maharashtra"], ["Jaipur", "Rajasthan"], ["Lucknow", "Uttar Pradesh"], ["Hyderabad", "Telangana"]];
const CLASSES = ["Class 9", "Class 10", "Class 11", "Class 12", "Dropper"];
const BOARDS = ["CBSE", "ICSE", "STATE"];
const STAGES = ["NEW", "CONTACTED", "INTERESTED", "DEMO_SCHEDULED", "DEMO_COMPLETED", "FOLLOW_UP", "NEGOTIATION", "JOINED", "LOST"];
const PRIORITIES = ["LOW", "MEDIUM", "HIGH"];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function randomPhone(): string {
  return "9" + Math.floor(100000000 + Math.random() * 899999999).toString();
}
function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(9 + Math.floor(Math.random() * 9), Math.floor(Math.random() * 60), 0, 0);
  return d;
}
function daysAhead(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(10 + Math.floor(Math.random() * 7), 0, 0, 0);
  return d;
}

async function seedSampleData() {
  // Set SEED_SAMPLE=false to start with a clean database (no demo leads),
  // keeping only reference data (sources, courses) and the admin user.
  if (process.env.SEED_SAMPLE === "false") {
    console.log("  → SEED_SAMPLE=false, skipping demo data (clean start)");
    return;
  }
  const leadCount = await prisma.lead.count();
  if (leadCount > 0) {
    console.log("  → leads already exist, skipping sample data");
    return;
  }
  console.log("  → seeding sample dataset…");

  const sources = await prisma.leadSource.findMany();
  const courses = await prisma.course.findMany();
  const counselors = await prisma.user.findMany({ where: { role: { in: ["COUNSELOR", "ADMIN"] } } });

  // Campaigns
  const campaignDefs = [
    { name: "JEE Dropper Batch 2026", adSet: "Lookalike 1%", adName: "Video - Topper Story", platform: "META", budget: 50000, costPerLead: 220 },
    { name: "NEET Foundation Push", adSet: "Interest - Medical", adName: "Carousel - Faculty", platform: "INSTAGRAM", budget: 40000, costPerLead: 180 },
    { name: "Class 11 Early Bird", adSet: "Parents 35-50", adName: "Single Image - Scholarship", platform: "FACEBOOK", budget: 30000, costPerLead: 150 },
    { name: "Crash Course Summer", adSet: "Retargeting", adName: "Reel - Countdown", platform: "META", budget: 20000, costPerLead: 130 },
  ];
  const campaigns = [];
  for (const c of campaignDefs) {
    campaigns.push(
      await prisma.campaign.create({
        data: { ...c, startDate: daysAgo(60), isActive: true },
      })
    );
  }

  // Leads
  const totalLeads = 80;
  for (let i = 0; i < totalLeads; i++) {
    const stage = i < 12 ? "NEW" : pick(STAGES);
    const created = daysAgo(Math.floor(Math.random() * 45));
    const status = stage === "JOINED" ? "CONVERTED" : stage === "LOST" ? "LOST" : "ACTIVE";
    const [city, state] = pick(CITIES);
    const course = pick(courses);
    const source = pick(sources);
    const isMeta = ["meta-ads", "instagram", "facebook"].includes(source.slug);
    const campaign = isMeta ? pick(campaigns) : null;
    const counselor = pick(counselors);

    const lead = await prisma.lead.create({
      data: {
        code: await nextLeadCode(),
        studentName: `${pick(FIRST)} ${pick(LAST)}`,
        parentName: `${pick(FIRST)} ${pick(LAST)}`,
        phone: randomPhone(),
        email: Math.random() > 0.4 ? `lead${i}@example.com` : null,
        className: pick(CLASSES),
        school: `${pick(LAST)} Public School`,
        board: pick(BOARDS),
        city,
        state,
        courseId: course.id,
        sourceId: source.id,
        campaignId: campaign?.id ?? null,
        utmSource: isMeta ? source.slug : null,
        utmMedium: isMeta ? "paid_social" : null,
        utmCampaign: campaign?.name.toLowerCase().replace(/\s+/g, "_") ?? null,
        assignedToId: counselor.id,
        createdById: counselor.id,
        priority: pick(PRIORITIES),
        stage,
        status,
        leadScore: Math.floor(Math.random() * 100),
        createdAt: created,
        lastContactAt: stage === "NEW" ? null : daysAgo(Math.floor(Math.random() * 10)),
        remarks: Math.random() > 0.6 ? "Interested, parents to confirm budget." : null,
      },
    });

    await prisma.activity.create({
      data: { leadId: lead.id, userId: counselor.id, type: "LEAD_CREATED", title: "Lead created", createdAt: created },
    });

    // Follow-ups for active mid-pipeline leads
    if (["CONTACTED", "INTERESTED", "DEMO_SCHEDULED", "FOLLOW_UP", "NEGOTIATION"].includes(stage)) {
      const overdue = Math.random() > 0.6;
      const when = overdue ? daysAgo(Math.floor(Math.random() * 5) + 1) : daysAhead(Math.floor(Math.random() * 7));
      await prisma.followUp.create({
        data: {
          leadId: lead.id,
          userId: counselor.id,
          scheduledAt: when,
          priority: pick(PRIORITIES),
          status: overdue ? "MISSED" : "PENDING",
          notes: "Call back to discuss course details.",
        },
      });
      await prisma.lead.update({ where: { id: lead.id }, data: { nextFollowUpAt: when } });
    }

    // Convert JOINED leads into students + admissions + payments
    if (stage === "JOINED") {
      const student = await prisma.student.create({
        data: {
          rollNo: await nextRollNo(),
          leadId: lead.id,
          name: lead.studentName,
          parentName: lead.parentName,
          phone: lead.phone,
          email: lead.email,
          className: lead.className,
          school: lead.school,
          city: lead.city,
          state: lead.state,
          courseId: course.id,
          batch: "2026 Morning",
          status: "ACTIVE",
          joinedAt: created,
        },
      });
      const discount = Math.random() > 0.5 ? Math.round(course.fee * 0.1) : 0;
      const netFee = course.fee - discount;
      await prisma.admission.create({
        data: {
          enrollmentNo: await nextEnrollmentNo(),
          leadId: lead.id,
          studentId: student.id,
          courseId: course.id,
          counselorId: counselor.id,
          batch: "2026 Morning",
          admissionDate: created,
          totalFee: course.fee,
          discount,
          netFee,
          paymentMode: pick(["CASH", "UPI", "BANK_TRANSFER", "CARD"]),
        },
      });
      await prisma.lead.update({
        where: { id: lead.id },
        data: { studentId: student.id, convertedAt: created, status: "CONVERTED" },
      });
      // First installment paid, balance pending
      const firstAmt = Math.round(netFee * 0.5);
      await prisma.payment.create({
        data: {
          receiptNo: await nextReceiptNo(),
          studentId: student.id,
          collectedById: counselor.id,
          amount: firstAmt,
          mode: "UPI",
          status: "PAID",
          paidAt: created,
          installmentNo: 1,
        },
      });
      await prisma.payment.create({
        data: {
          receiptNo: await nextReceiptNo(),
          studentId: student.id,
          amount: netFee - firstAmt,
          mode: "CASH",
          status: "PENDING",
          dueAt: daysAhead(Math.floor(Math.random() * 30) + 5),
          installmentNo: 2,
        },
      });
      await prisma.activity.create({
        data: { leadId: lead.id, userId: counselor.id, type: "ADMISSION_CREATED", title: "Admission created", createdAt: created },
      });
    }
  }
  console.log(`  → seeded ${totalLeads} leads with follow-ups, admissions & payments`);
}

async function main() {
  console.log("Seeding database…");
  await enableWal();

  // A brand-new database has ZERO users. Any existing install (even one where you
  // deleted all courses/leads) already has at least the admin — so this reliably
  // tells a fresh install apart from an existing one.
  const isFreshInstall = (await prisma.user.count()) === 0;

  // Always safe: adds any missing settings keys + guarantees an admin exists for login.
  await ensureSettings();
  await ensureDefaultAdmin();

  // Default reference data + demo data are seeded ONCE, on a fresh install only.
  // After that a "seededDefaults" flag prevents re-adding anything on updates — so
  // records you delete never come back.
  const flag = await prisma.setting.findUnique({ where: { key: "seededDefaults" } });
  if (!flag) {
    if (isFreshInstall) {
      await ensureSources();
      await ensureCourses();
      await seedDemoCounselors();
      await seedSampleData();
    } else {
      console.log("  → existing install — skipping all default/demo seeding");
    }
    await prisma.setting.upsert({
      where: { key: "seededDefaults" },
      update: { value: "true" },
      create: { key: "seededDefaults", value: "true" },
    });
  } else {
    console.log("  → already initialized — skipping seeding (your data is preserved)");
  }
  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
