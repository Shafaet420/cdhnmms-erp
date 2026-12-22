import { relations } from 'drizzle-orm';
import { integer, pgTable, real, doublePrecision, serial, text, timestamp, jsonb, boolean } from 'drizzle-orm/pg-core';

export const institutions = pgTable('institutions', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  shortName: text('short_name'),
  address: text('address'),
  phone: text('phone'),
  email: text('email'),
  metaPayload: jsonb('meta_payload'),
  status: text('status').default('Active'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  role: text('role').default('student'),
  institutionId: integer('institution_id').references(() => institutions.id),
  status: text('status').default('Active'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  institutionId: integer('institution_id').references(() => institutions.id),
  studentId: text('student_id').notNull(),
  fullNameBn: text('full_name_bn'),
  fullNameEn: text('full_name_en').notNull(),
  mobile: text('mobile'),
  email: text('email'),
  metaPayload: jsonb('meta_payload'),
  status: text('status').default('Active'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const teachers = pgTable('teachers', {
  id: serial('id').primaryKey(),
  institutionId: integer('institution_id').references(() => institutions.id),
  teacherId: text('teacher_id').notNull(),
  fullNameEn: text('full_name_en').notNull(),
  mobile: text('mobile'),
  email: text('email'),
  metaPayload: jsonb('meta_payload'),
  status: text('status').default('Active'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const usersRelations = relations(users, ({ one }) => ({
  institution: one(institutions, {
    fields: [users.institutionId],
    references: [institutions.id],
  }),
}));

export const studentsRelations = relations(students, ({ one }) => ({
  institution: one(institutions, {
    fields: [students.institutionId],
    references: [institutions.id],
  }),
}));

export const admissions = pgTable('admissions', {
  id: serial('id').primaryKey(),
  institutionId: integer('institution_id').references(() => institutions.id),
  applicationNo: text('application_no').notNull(),
  applicantNameBn: text('applicant_name_bn'),
  applicantNameEn: text('applicant_name_en'),
  guardianName: text('guardian_name'),
  guardianMobile: text('guardian_mobile'),
  classApplied: text('class_applied'),
  metaPayload: jsonb('meta_payload'),
  status: text('status').default('Submitted'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

// Website CMS Tables
export const websitePages = pgTable('website_pages', {
  id: serial('id').primaryKey(),
  institutionId: integer('institution_id').references(() => institutions.id),
  title: text('title').notNull(),
  slug: text('slug').notNull(),
  content: text('content'),
  metaTitle: text('meta_title'),
  metaDescription: text('meta_description'),
  metaPayload: jsonb('meta_payload'),
  status: text('status').default('Published'), // Published, Draft
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const websiteNotices = pgTable('website_notices', {
  id: serial('id').primaryKey(),
  institutionId: integer('institution_id').references(() => institutions.id),
  title: text('title').notNull(),
  content: text('content'),
  category: text('category').default('General'), // General, Academic, Admission, Exam
  publishDate: timestamp('publish_date').defaultNow(),
  attachmentUrl: text('attachment_url'),
  metaPayload: jsonb('meta_payload'),
  status: text('status').default('Published'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const websiteEvents = pgTable('website_events', {
  id: serial('id').primaryKey(),
  institutionId: integer('institution_id').references(() => institutions.id),
  title: text('title').notNull(),
  description: text('description'),
  eventDate: timestamp('event_date').notNull(),
  location: text('location'),
  imageUrl: text('image_url'),
  metaPayload: jsonb('meta_payload'),
  status: text('status').default('Upcoming'), // Upcoming, Completed, Cancelled
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Accounting & Finance
export const accountingTransactions = pgTable('accounting_transactions', {
  id: serial('id').primaryKey(),
  institutionId: integer('institution_id').references(() => institutions.id),
  voucherNo: text('voucher_no').notNull(),
  type: text('type').notNull(), // Income, Expense
  categoryHead: text('category_head').notNull(),
  amount: doublePrecision('amount').notNull(),
  description: text('description'),
  transactionDate: timestamp('transaction_date').defaultNow(),
  loggedBy: text('logged_by'),
  metaPayload: jsonb('meta_payload'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const feeInvoices = pgTable('fee_invoices', {
  id: serial('id').primaryKey(),
  institutionId: integer('institution_id').references(() => institutions.id),
  invoiceNo: text('invoice_no').notNull(),
  studentId: integer('student_id').references(() => students.id),
  totalAmount: doublePrecision('total_amount').notNull(),
  paidAmount: doublePrecision('paid_amount').default(0),
  dueAmount: doublePrecision('due_amount').notNull(),
  status: text('status').default('Unpaid'), // Unpaid, Partial, Paid
  issueDate: timestamp('issue_date').defaultNow(),
  dueDate: timestamp('due_date'),
  metaPayload: jsonb('meta_payload'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const staff = pgTable('staff', {
  id: serial('id').primaryKey(),
  institutionId: integer('institution_id').references(() => institutions.id),
  staffId: text('staff_id').notNull(),
  fullNameEn: text('full_name_en').notNull(),
  mobile: text('mobile'),
  email: text('email'),
  metaPayload: jsonb('meta_payload'),
  status: text('status').default('Active'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const attendanceRecords = pgTable('attendance_records', {
  id: serial('id').primaryKey(),
  institutionId: integer('institution_id').references(() => institutions.id),
  recordId: text('record_id').notNull(),
  studentId: text('student_id').notNull(),
  date: text('date').notNull(),
  status: text('status').notNull(),
  remarks: text('remarks'),
  metaPayload: jsonb('meta_payload'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const exams = pgTable('exams', {
  id: serial('id').primaryKey(),
  institutionId: integer('institution_id').references(() => institutions.id),
  examId: text('exam_id').notNull(),
  title: text('title').notNull(),
  term: text('term'),
  metaPayload: jsonb('meta_payload'),
  status: text('status').default('Upcoming'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const examMarks = pgTable('exam_marks', {
  id: serial('id').primaryKey(),
  institutionId: integer('institution_id').references(() => institutions.id),
  examId: text('exam_id').notNull(),
  studentId: text('student_id').notNull(),
  subjectId: text('subject_id').notNull(),
  marks: real('marks').notNull(),
  metaPayload: jsonb('meta_payload'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const parentTeacherMessages = pgTable('parent_teacher_messages', {
  id: serial('id').primaryKey(),
  institutionId: integer('institution_id').references(() => institutions.id),
  conversationId: text('conversation_id').notNull(),
  senderId: text('sender_id').notNull(),
  senderName: text('sender_name').notNull(),
  senderRole: text('sender_role').notNull(),
  receiverId: text('receiver_id').notNull(),
  receiverName: text('receiver_name').notNull(),
  receiverRole: text('receiver_role').notNull(),
  studentId: text('student_id'),
  studentName: text('student_name'),
  className: text('class_name'),
  subject: text('subject'),
  messageText: text('message_text').notNull(),
  attachmentUrl: text('attachment_url'),
  attachmentName: text('attachment_name'),
  attachmentType: text('attachment_type'),
  isRead: boolean('is_read').default(false),
  readAt: timestamp('read_at'),
  metaPayload: jsonb('meta_payload'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const appKvStore = pgTable('app_kv_store', {
  storeKey: text('store_key').primaryKey(),
  payload: jsonb('payload').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

