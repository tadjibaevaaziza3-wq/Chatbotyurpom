import { z } from "zod";

const optStr = z.string().trim().min(1).max(500).nullable().optional();
const tags = z.array(z.string().trim().min(1).max(64)).max(50).optional();
const customFields = z.record(z.string(), z.unknown()).optional();
const dateInput = z.union([z.string(), z.date()]).nullable().optional();

export const ContactCreate = z.object({
  firstName: optStr,
  lastName: optStr,
  email: z.string().email().max(320).nullable().optional(),
  phone: optStr,
  jobTitle: optStr,
  companyId: z.string().nullable().optional(),
  ownerId: z.string().nullable().optional(),
  status: z.enum(["lead", "active", "customer", "archived"]).optional(),
  source: optStr,
  address: optStr,
  city: optStr,
  country: optStr,
  timezone: optStr,
  languagePreference: z.string().max(10).nullable().optional(),
  tags,
  customFields,
});
export const ContactUpdate = ContactCreate.partial();

export const CompanyCreate = z.object({
  name: z.string().trim().min(1).max(200),
  domain: optStr,
  industry: optStr,
  size: optStr,
  website: optStr,
  phone: optStr,
  address: optStr,
  city: optStr,
  country: optStr,
  description: z.string().max(5000).nullable().optional(),
  ownerId: z.string().nullable().optional(),
  tags,
  customFields,
});
export const CompanyUpdate = CompanyCreate.partial();

export const PipelineCreate = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(2000).nullable().optional(),
  isDefault: z.boolean().optional(),
});
export const PipelineUpdate = PipelineCreate.partial();

export const StageCreate = z.object({
  pipelineId: z.string(),
  name: z.string().trim().min(1).max(120),
  position: z.number().int().min(0).max(1000),
  probability: z.number().min(0).max(1).optional(),
  isWon: z.boolean().optional(),
  isLost: z.boolean().optional(),
});
export const StageUpdate = StageCreate.partial().omit({ pipelineId: true });

export const DealCreate = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().max(5000).nullable().optional(),
  pipelineId: z.string(),
  stageId: z.string(),
  value: z.union([z.number(), z.string()]).optional(),
  currency: z.string().length(3).optional(),
  status: z.enum(["open", "won", "lost"]).optional(),
  contactId: z.string().nullable().optional(),
  companyId: z.string().nullable().optional(),
  ownerId: z.string().nullable().optional(),
  expectedCloseDate: dateInput,
  lostReason: z.string().nullable().optional(),
  tags,
  customFields,
});
export const DealUpdate = DealCreate.partial();

export const ActivityCreate = z.object({
  type: z.enum(["call", "email", "meeting", "sms", "task", "other"]),
  subject: z.string().trim().min(1).max(200),
  description: z.string().max(5000).nullable().optional(),
  contactId: z.string().nullable().optional(),
  dealId: z.string().nullable().optional(),
  companyId: z.string().nullable().optional(),
  ownerId: z.string().nullable().optional(),
  dueAt: dateInput,
  status: z.enum(["planned", "completed", "cancelled"]).optional(),
  durationMinutes: z.number().int().positive().nullable().optional(),
});
export const ActivityUpdate = ActivityCreate.partial();

export const NoteCreate = z.object({
  body: z.string().trim().min(1).max(20000),
  contactId: z.string().nullable().optional(),
  dealId: z.string().nullable().optional(),
  companyId: z.string().nullable().optional(),
  pinned: z.boolean().optional(),
});
export const NoteUpdate = NoteCreate.partial();

export const TaskCreate = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000).nullable().optional(),
  status: z.enum(["open", "done", "cancelled"]).optional(),
  priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
  assigneeId: z.string().nullable().optional(),
  contactId: z.string().nullable().optional(),
  dealId: z.string().nullable().optional(),
  companyId: z.string().nullable().optional(),
  dueAt: dateInput,
});
export const TaskUpdate = TaskCreate.partial();
