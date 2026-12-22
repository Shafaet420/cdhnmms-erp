import {
  db,
  isSqlConfigured,
  isSqlAvailable,
  markSqlUnavailable,
  withDbRetry,
  withSqlWrite,
  createPool,
  ensureDecimalFinanceColumns,
  extractSqlErrorInfo,
} from './index.ts';
import {
  institutions,
  students,
  teachers,
  staff,
  admissions,
  exams,
  examMarks,
  feeInvoices,
  accountingTransactions,
  websiteNotices,
  parentTeacherMessages,
} from './schema.ts';
import {
  initialInstitutions,
  initialStudents,
  initialTeachers,
  initialStaff,
  initialAdmissions,
  initialExams,
  initialMarks,
  initialInvoices,
  initialTransactions,
  initialNotices,
} from '../mock/initialData.ts';
import { initialDirectMessages } from '../mock/initialMessages.ts';
import { getInstitutionNumericIdSync } from './tenant.ts';

export async function seedDatabaseIfEmpty() {
  if (!isSqlConfigured || !db) {
    return;
  }

  // Upgrade legacy integer finance columns to double precision idempotently on live PostgreSQL
  await ensureDecimalFinanceColumns();

  // Ensure dynamic tables exist before querying or seeding
  try {
    const pool = createPool();
    if (pool) {
      await withSqlWrite(() =>
        pool.query(`
          CREATE TABLE IF NOT EXISTS parent_teacher_messages (
            id SERIAL PRIMARY KEY,
            institution_id INTEGER REFERENCES institutions(id),
            conversation_id TEXT NOT NULL,
            sender_id TEXT NOT NULL,
            sender_name TEXT NOT NULL,
            sender_role TEXT NOT NULL,
            receiver_id TEXT NOT NULL,
            receiver_name TEXT NOT NULL,
            receiver_role TEXT NOT NULL,
            student_id TEXT,
            student_name TEXT,
            class_name TEXT,
            subject TEXT,
            message_text TEXT NOT NULL,
            attachment_url TEXT,
            attachment_name TEXT,
            attachment_type TEXT,
            is_read BOOLEAN DEFAULT FALSE,
            read_at TIMESTAMP,
            meta_payload JSONB,
            created_at TIMESTAMP DEFAULT NOW()
          );
        `)
      );
    }
  } catch (err: any) {
    console.warn('[Seed] parent_teacher_messages table check failed:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 1. Institutions (Seed all multi-tenant institutions)
  try {
    const existingInst: any[] = await withDbRetry(() => db.select().from(institutions));
    if (existingInst.length === 0 && initialInstitutions.length > 0) {
      await withSqlWrite(() =>
        db.insert(institutions).values(
          initialInstitutions.map((inst) => ({
            name: inst.name_bn,
            shortName: inst.name_en,
            address: inst.address_bn,
            phone: inst.phone,
            email: inst.email,
            metaPayload: inst,
            status: 'Active',
          }))
        )
      );
    }
  } catch (err: any) {
    console.warn('[Seed] institutions seed skipped:', extractSqlErrorInfo(err).primaryMessage);
    markSqlUnavailable(8000);
    return;
  }

  // 2. Students
  try {
    if (!isSqlAvailable()) return;
    const existingStudents = await withDbRetry(() => db.select().from(students));
    if (existingStudents.length === 0 && initialStudents.length > 0) {
      await withSqlWrite(() =>
        db.insert(students).values(
          initialStudents.map((s) => {
            const sInstNum = getInstitutionNumericIdSync(s.institution_id || 'inst-001');
            const instObj = initialInstitutions.find((i) => i.id === (s.institution_id || 'inst-001'));
            return {
              institutionId: sInstNum,
              studentId: s.student_id,
              fullNameBn: s.name_bn,
              fullNameEn: s.name_en,
              mobile: s.mobile || s.guardian_mobile || '',
              email: s.email || '',
              metaPayload: {
                ...s,
                father_name: s.father_name || 'মোঃ অভিভাবক',
                mother_name: s.mother_name || 'মোসাঃ অভিভাবক',
                guardian_mobile: s.guardian_mobile || s.mobile || '01819876543',
                present_address: s.present_address || instObj?.address_bn || 'বাংলাদেশ',
              },
              status: 'Active',
            };
          })
        )
      );
    }
  } catch (err: any) {
    console.warn('[Seed] students seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 3. Teachers
  try {
    if (isSqlAvailable()) {
      const existingTeachers = await withDbRetry(() => db.select().from(teachers));
      if (existingTeachers.length === 0 && initialTeachers.length > 0) {
        await withSqlWrite(() =>
          db.insert(teachers).values(
            initialTeachers.map((t) => ({
              institutionId: getInstitutionNumericIdSync(t.institution_id || 'inst-001'),
              teacherId: t.teacher_id,
              fullNameEn: t.name_en,
              mobile: t.mobile,
              email: t.email || '',
              metaPayload: t,
              status: 'Active',
            }))
          )
        );
      }
    }
  } catch (err: any) {
    console.warn('[Seed] teachers seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 4. Staff
  try {
    if (isSqlAvailable()) {
      const existingStaff = await withDbRetry(() => db.select().from(staff));
      if (existingStaff.length === 0 && initialStaff.length > 0) {
        await withSqlWrite(() =>
          db.insert(staff).values(
            initialStaff.map((st) => {
              const stInstNum = getInstitutionNumericIdSync(st.institution_id || 'inst-001');
              const sid = (st as any).staff_id || (st as any).employee_id || st.id || `STF-${Date.now().toString().slice(-4)}`;
              return {
                institutionId: stInstNum,
                staffId: sid,
                fullNameEn: st.name_en,
                mobile: st.mobile,
                email: st.email || '',
                metaPayload: st,
                status: 'Active',
              };
            })
          )
        );
      }
    }
  } catch (err: any) {
    console.warn('[Seed] staff seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 5. Admissions
  try {
    if (isSqlAvailable()) {
      const existingAdmissions = await withDbRetry(() => db.select().from(admissions));
      if (existingAdmissions.length === 0 && initialAdmissions.length > 0) {
        await withSqlWrite(() =>
          db.insert(admissions).values(
            initialAdmissions.map((a) => {
              const aInstNum = getInstitutionNumericIdSync(a.institution_id || 'inst-001');
              const anyA = a as any;
              return {
                institutionId: aInstNum,
                applicationNo: a.application_no,
                applicantNameBn: a.applicant_name_bn,
                applicantNameEn: a.applicant_name_en,
                guardianName: a.father_name || anyA.father_name_bn || 'মোঃ অভিভাবক',
                guardianMobile: a.guardian_mobile || anyA.mobile || '01819876543',
                classApplied: a.class_id || 'cls-nurani-1',
                metaPayload: a,
                status: a.workflow_status || 'Submitted',
              };
            })
          )
        );
      }
    }
  } catch (err: any) {
    console.warn('[Seed] admissions seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 6. Exams
  try {
    if (isSqlAvailable()) {
      const existingExams = await withDbRetry(() => db.select().from(exams));
      if (existingExams.length === 0 && initialExams.length > 0) {
        await withSqlWrite(() =>
          db.insert(exams).values(
            initialExams.map((e) => {
              const eInstNum = getInstitutionNumericIdSync(e.institution_id || 'inst-001');
              const anyE = e as any;
              return {
                institutionId: eInstNum,
                examId: e.id,
                title: e.title,
                term: anyE.term || 'বার্ষিক',
                metaPayload: e,
                status: (anyE.status || 'Published') as string,
              };
            })
          )
        );
      }
    }
  } catch (err: any) {
    console.warn('[Seed] exams seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 7. Exam Marks
  try {
    if (isSqlAvailable()) {
      const existingMarks = await withDbRetry(() => db.select().from(examMarks));
      if (existingMarks.length === 0 && initialMarks.length > 0) {
        await withSqlWrite(() =>
          db.insert(examMarks).values(
            initialMarks.map((m) => ({
              institutionId: getInstitutionNumericIdSync((m as any).institution_id || 'inst-001'),
              examId: m.exam_id,
              studentId: m.student_id,
              subjectId: m.subject_id,
              marks: (m as any).total_marks || (m as any).obtained_marks || (m as any).marks || 0,
              metaPayload: m,
            }))
          )
        );
      }
    }
  } catch (err: any) {
    console.warn('[Seed] examMarks seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 8. Accounting Transactions
  try {
    if (isSqlAvailable()) {
      const existingTx = await withDbRetry(() => db.select().from(accountingTransactions));
      if (existingTx.length === 0 && initialTransactions.length > 0) {
        await withSqlWrite(() =>
          db.insert(accountingTransactions).values(
            initialTransactions.map((tx) => ({
              institutionId: getInstitutionNumericIdSync(tx.institution_id || 'inst-001'),
              voucherNo: tx.voucher_no,
              type: tx.type,
              categoryHead: tx.category_head,
              amount: tx.amount,
              description: tx.description,
              loggedBy: tx.handled_by || 'হিসাবরক্ষক',
              metaPayload: tx,
            }))
          )
        );
      }
    }
  } catch (err: any) {
    console.warn('[Seed] accountingTransactions seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 9. Fee Invoices
  try {
    if (isSqlAvailable()) {
      const existingInv = await withDbRetry(() => db.select().from(feeInvoices));
      if (existingInv.length === 0 && initialInvoices.length > 0) {
        await withSqlWrite(() =>
          db.insert(feeInvoices).values(
            initialInvoices.map((inv) => ({
              institutionId: getInstitutionNumericIdSync(inv.institution_id || 'inst-001'),
              invoiceNo: inv.invoice_no,
              totalAmount: inv.total_amount,
              paidAmount: inv.paid_amount,
              dueAmount: inv.due_amount,
              status: inv.status,
              metaPayload: inv,
            }))
          )
        );
      }
    }
  } catch (err: any) {
    console.warn('[Seed] feeInvoices seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 10. Notices
  try {
    if (isSqlAvailable()) {
      const existingNotices = await withDbRetry(() => db.select().from(websiteNotices));
      if (existingNotices.length === 0 && initialNotices.length > 0) {
        await withSqlWrite(() =>
          db.insert(websiteNotices).values(
            initialNotices.map((n) => {
              const anyN = n as any;
              return {
                institutionId: getInstitutionNumericIdSync(n.institution_id || 'inst-001'),
                title: n.title,
                content: anyN.summary || anyN.description || anyN.content || '',
                category: n.category || 'General',
                status: 'Published',
                metaPayload: n,
              };
            })
          )
        );
      }
    }
  } catch (err: any) {
    console.warn('[Seed] websiteNotices seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 11. Parent-Teacher Messages
  try {
    if (isSqlAvailable()) {
      const existingMsgs = await withDbRetry(() => db.select().from(parentTeacherMessages));
      if (existingMsgs.length === 0 && initialDirectMessages.length > 0) {
        await withSqlWrite(() =>
          db.insert(parentTeacherMessages).values(
            initialDirectMessages.map((m) => ({
              institutionId: getInstitutionNumericIdSync(m.institution_id || 'inst-001'),
              conversationId: m.conversation_id,
              senderId: m.sender_id,
              senderName: m.sender_name,
              senderRole: m.sender_role,
              receiverId: m.receiver_id,
              receiverName: m.receiver_name,
              receiverRole: m.receiver_role,
              studentId: m.student_id,
              studentName: m.student_name,
              className: m.class_name,
              subject: m.subject,
              messageText: m.message_text,
              attachmentUrl: m.attachment_url,
              attachmentName: m.attachment_name,
              attachmentType: m.attachment_type,
              isRead: m.is_read,
              readAt: m.read_at ? new Date(m.read_at) : null,
              createdAt: m.created_at ? new Date(m.created_at) : new Date(),
            }))
          )
        );
      }
    }
  } catch (err: any) {
    console.warn('[Seed] parentTeacherMessages seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }
}

