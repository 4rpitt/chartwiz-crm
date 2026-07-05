import type { LeadStage, LeadStatus, Priority, Role } from "./enums";

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: Role;
  avatarColor: string;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
  address?: string | null;
  fatherName?: string | null;
  qualification?: string | null;
  stats?: { assigned: number; converted: number; conversion: number; admissionsThisMonth: number };
}

export interface Tag {
  id: string;
  name: string;
  color: string;
}

export interface Course {
  id: string;
  name: string;
  code?: string | null;
  fee: number;
  durationMonths?: number | null;
  description?: string | null;
  color: string;
  isActive: boolean;
  _count?: { leads: number; admissions: number; students: number };
}

export interface LeadSource {
  id: string;
  name: string;
  slug: string;
  color: string;
  icon?: string | null;
  isSystem: boolean;
  isActive: boolean;
  _count?: { leads: number };
}

export interface Campaign {
  id: string;
  name: string;
  adSet?: string | null;
  adName?: string | null;
  platform: string;
  budget: number;
  costPerLead: number;
  isActive: boolean;
  startDate?: string | null;
  endDate?: string | null;
  totalLeads?: number;
  admissions?: number;
  revenue?: number;
  spend?: number;
  roi?: number;
  conversion?: number;
}

export interface Lead {
  id: string;
  code: string;
  studentName: string;
  parentName?: string | null;
  phone: string;
  altPhone?: string | null;
  emergencyContact?: string | null;
  email?: string | null;
  className?: string | null;
  school?: string | null;
  board?: string | null;
  qualification?: string | null;
  city?: string | null;
  state?: string | null;
  courseId?: string | null;
  sourceId?: string | null;
  campaignId?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  assignedToId?: string | null;
  priority: Priority;
  stage: LeadStage;
  status: LeadStatus;
  leadScore: number;
  expectedJoinDate?: string | null;
  lastContactAt?: string | null;
  nextFollowUpAt?: string | null;
  convertedAt?: string | null;
  studentId?: string | null;
  remarks?: string | null;
  createdAt: string;
  updatedAt: string;
  course?: Pick<Course, "id" | "name" | "color" | "fee"> | null;
  source?: Pick<LeadSource, "id" | "name" | "color" | "slug"> | null;
  campaign?: Pick<Campaign, "id" | "name" | "adSet" | "adName" | "platform"> | null;
  assignedTo?: Pick<User, "id" | "name" | "avatarColor" | "role"> | null;
  createdBy?: { id: string; name: string } | null;
  tags: Tag[];
  followUps?: FollowUp[];
  tasks?: Task[];
  notes?: Note[];
  admission?: Admission | null;
  student?: Student | null;
}

export interface Activity {
  id: string;
  leadId: string;
  type: string;
  title: string;
  meta?: Record<string, unknown> | null;
  createdAt: string;
  user?: { id: string; name: string; avatarColor: string } | null;
}

export interface Note {
  id: string;
  leadId: string;
  body: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  author?: { id: string; name: string; avatarColor: string } | null;
}

export interface Task {
  id: string;
  title: string;
  description?: string | null;
  leadId?: string | null;
  assigneeId?: string | null;
  priority: Priority;
  status: "PENDING" | "COMPLETED";
  dueAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  assignee?: { id: string; name: string; avatarColor: string } | null;
  lead?: { id: string; code: string; studentName: string } | null;
}

export interface FollowUp {
  id: string;
  leadId: string;
  userId?: string | null;
  scheduledAt: string;
  priority: Priority;
  status: "PENDING" | "COMPLETED" | "MISSED";
  reminder: boolean;
  notes?: string | null;
  completedAt?: string | null;
  createdAt: string;
  lead?: { id: string; code: string; studentName: string; phone: string; stage?: string } | null;
  user?: { id: string; name: string; avatarColor: string } | null;
}

export interface Admission {
  id: string;
  enrollmentNo: string;
  leadId: string;
  studentId: string;
  courseId: string;
  batch?: string | null;
  admissionDate: string;
  totalFee: number;
  discount: number;
  netFee: number;
  paymentMode: string;
  notes?: string | null;
  course?: Course;
  student?: Student;
  counselor?: { id: string; name: string } | null;
}

export interface Payment {
  id: string;
  receiptNo: string;
  studentId: string;
  amount: number;
  mode: string;
  status: "PAID" | "PENDING";
  paidAt?: string | null;
  dueAt?: string | null;
  installmentNo?: number | null;
  notes?: string | null;
  createdAt: string;
  student?: { id: string; name: string; rollNo: string; leadId?: string | null };
  collectedBy?: { id: string; name: string } | null;
}

export interface Student {
  id: string;
  rollNo: string;
  leadId?: string | null;
  name: string;
  parentName?: string | null;
  phone: string;
  altPhone?: string | null;
  email?: string | null;
  className?: string | null;
  school?: string | null;
  city?: string | null;
  state?: string | null;
  courseId?: string | null;
  batch?: string | null;
  status: "ACTIVE" | "COMPLETED" | "DROPPED";
  joinedAt: string;
  // Admission form
  photoUrl?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  nationality?: string | null;
  address?: string | null;
  postalCode?: string | null;
  aadhaarNo?: string | null;
  aadhaarSubmitted?: boolean;
  preferredProgram?: string | null;
  fatherName?: string | null;
  fatherOccupation?: string | null;
  fatherContact?: string | null;
  motherName?: string | null;
  motherOccupation?: string | null;
  motherContact?: string | null;
  guardianName?: string | null;
  guardianRelation?: string | null;
  guardianContact?: string | null;
  emergencyName?: string | null;
  emergencyRelation?: string | null;
  emergencyContact?: string | null;
  howHeard?: string | null;
  course?: Pick<Course, "id" | "name" | "color"> | null;
  admission?: Admission | null;
  payments?: Payment[];
  fees?: { netFee: number; paid: number; pending: number };
  lead?: Lead | null;
}

export interface Paginated<T> {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}
