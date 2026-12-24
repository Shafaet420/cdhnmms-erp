import { sql } from 'drizzle-orm';
import {
  db,
  isSqlConfigured,
  isSqlAvailable,
  markSqlUnavailable,
  withDbRetry,
  withSqlWrite,
  extractSqlErrorInfo,
} from './index.ts';
import { ensureCoreTablesExist } from './schemaBootstrap.ts';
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
import {
  getInstitutionNumericIdSync,
  registerDynamicTenantCode,
  resolveInstitutionStringId,
  refreshDynamicHostMap,
} from './tenant.ts';
import { isDemoSeedEnabled } from '../utils/seedPolicy.ts';

let seedCompleted = false;
let seedInFlight: Promise<boolean> | null = null;

async function runSeedDatabaseIfEmpty(): Promise<boolean> {
  if (!isSqlConfigured || !db) {
    return true;
  }

  // 0. Ensure all 16 core PostgreSQL tables exist (zero DDL if already present)
  const schemaResult = await ensureCoreTablesExist();
  if (!schemaResult.ok) {
    console.warn(
      '[Seed] Core schema is not ready yet; skipping seed until tables exist:',
      schemaResult.error || schemaResult.missingTables.join(', ')
    );
    return false;
  }

  // 1. Institutions: ensure all seed institutions exist & build authoritative stringId -> DB numeric ID map
  const instIdMap = new Map<string, number>();
  let fallbackInstNumId: number | null = null;

  try {
    const existingInst: any[] = await withDbRetry(() => db.select().from(institutions), 2, 300, {
      bypassCooldown: true,
    });

    const occupiedNumIds = new Set<number>();
    const existingStrIds = new Set<string>();
    const hydratedHostInsts: any[] = [];

    const recordInstitutionRow = (row: any) => {
      if (!row || typeof row.id !== 'number') return;
      occupiedNumIds.add(row.id);
      if (fallbackInstNumId === null) fallbackInstNumId = row.id;
      const meta = (row.metaPayload as any) || {};
      const strId =
        typeof meta.id === 'string' && meta.id.trim().startsWith('inst-')
          ? meta.id.trim()
          : resolveInstitutionStringId(row.id);
      existingStrIds.add(strId);
      instIdMap.set(strId, row.id);
      registerDynamicTenantCode(strId, row.id);
      hydratedHostInsts.push({ ...meta, id: strId, db_id: row.id });
    };

    for (const row of existingInst) {
      recordInstitutionRow(row);
    }

    const allowDemoSeed = isDemoSeedEnabled();
    const missingSeedInsts = allowDemoSeed
      ? initialInstitutions.filter((inst) => !existingStrIds.has(inst.id))
      : [];
    if (missingSeedInsts.length > 0) {
      let insertedAny = false;
      for (const inst of missingSeedInsts) {
        const preferredNumId = getInstitutionNumericIdSync(inst.id);
        const canUsePreferred = preferredNumId > 0 && !occupiedNumIds.has(preferredNumId);
        const baseValues = {
          name: inst.name_bn,
          shortName: inst.name_en,
          address: inst.address_bn,
          phone: inst.phone,
          email: inst.email,
          metaPayload: inst,
          status: 'Active',
        };
        const insertedRows = await withSqlWrite(() =>
          db
            .insert(institutions)
            .values(canUsePreferred ? { id: preferredNumId, ...baseValues } : baseValues)
            .onConflictDoNothing()
            .returning()
        );
        if (insertedRows?.[0]) {
          recordInstitutionRow(insertedRows[0]);
          insertedAny = true;
        } else {
          // Another instance may have seeded concurrently; re-read authoritative rows
          const refreshed: any[] = await withDbRetry(() => db.select().from(institutions), 1, 250, {
            bypassCooldown: true,
          });
          for (const row of refreshed) {
            recordInstitutionRow(row);
          }
        }
      }
      if (insertedAny) {
        await db
          .execute(
            sql`SELECT setval(pg_get_serial_sequence('institutions', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM institutions), 1), true)`
          )
          .catch(() => {});
      }
    }

    if (hydratedHostInsts.length > 0) {
      refreshDynamicHostMap(hydratedHostInsts);
    }
  } catch (err: any) {
    console.warn('[Seed] institutions seed skipped:', extractSqlErrorInfo(err).primaryMessage);
    markSqlUnavailable(8000);
    return false;
  }

  const resolveSeedInstId = (rawInstId?: string | null): number | null => {
    const key = String(rawInstId || 'inst-001').trim() || 'inst-001';
    return instIdMap.get(key) ?? instIdMap.get('inst-001') ?? fallbackInstNumId;
  };

  if (!isDemoSeedEnabled()) {
    seedCompleted = true;
    return true;
  }

  if (fallbackInstNumId === null) {
    return false;
  }

  // 2. Students
  try {
    if (!isSqlAvailable()) return false;
    const existingStudents = await withDbRetry(() => db.select({ id: students.id }).from(students).limit(1));
    if (existingStudents.length === 0 && initialStudents.length > 0) {
      const rows = initialStudents
        .map((s) => {
          const sInstNum = resolveSeedInstId(s.institution_id);
          if (sInstNum === null) return null;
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
              guardian_mobile: s.guardian_mobile || s.mobile || '',
              present_address: s.present_address || instObj?.address_bn || 'বাংলাদেশ',
            },
            status: 'Active',
          };
        })
        .filter((r): r is NonNullable<typeof r> => r !== null);
      if (rows.length > 0) {
        await withSqlWrite(() => db.insert(students).values(rows));
      }
    }
  } catch (err: any) {
    console.warn('[Seed] students seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 3. Teachers
  try {
    if (isSqlAvailable()) {
      const existingTeachers = await withDbRetry(() => db.select({ id: teachers.id }).from(teachers).limit(1));
      if (existingTeachers.length === 0 && initialTeachers.length > 0) {
        const rows = initialTeachers
          .map((t) => {
            const tInstNum = resolveSeedInstId(t.institution_id);
            if (tInstNum === null) return null;
            return {
              institutionId: tInstNum,
              teacherId: t.teacher_id,
              fullNameEn: t.name_en,
              mobile: t.mobile,
              email: t.email || '',
              metaPayload: t,
              status: 'Active',
            };
          })
          .filter((r): r is NonNullable<typeof r> => r !== null);
        if (rows.length > 0) {
          await withSqlWrite(() => db.insert(teachers).values(rows));
        }
      }
    }
  } catch (err: any) {
    console.warn('[Seed] teachers seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 4. Staff
  try {
    if (isSqlAvailable()) {
      const existingStaff = await withDbRetry(() => db.select({ id: staff.id }).from(staff).limit(1));
      if (existingStaff.length === 0 && initialStaff.length > 0) {
        const rows = initialStaff
          .map((st) => {
            const stInstNum = resolveSeedInstId(st.institution_id);
            if (stInstNum === null) return null;
            const sid =
              (st as any).staff_id || (st as any).employee_id || st.id || `STF-${Date.now().toString().slice(-4)}`;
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
          .filter((r): r is NonNullable<typeof r> => r !== null);
        if (rows.length > 0) {
          await withSqlWrite(() => db.insert(staff).values(rows));
        }
      }
    }
  } catch (err: any) {
    console.warn('[Seed] staff seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 5. Admissions
  try {
    if (isSqlAvailable()) {
      const existingAdmissions = await withDbRetry(() => db.select({ id: admissions.id }).from(admissions).limit(1));
      if (existingAdmissions.length === 0 && initialAdmissions.length > 0) {
        const rows = initialAdmissions
          .map((a) => {
            const aInstNum = resolveSeedInstId(a.institution_id);
            if (aInstNum === null) return null;
            const anyA = a as any;
            return {
              institutionId: aInstNum,
              applicationNo: a.application_no,
              applicantNameBn: a.applicant_name_bn,
              applicantNameEn: a.applicant_name_en,
              guardianName: a.father_name || anyA.father_name_bn || 'মোঃ অভিভাবক',
              guardianMobile: a.guardian_mobile || anyA.mobile || '',
              classApplied: a.class_id || 'cls-nurani-1',
              metaPayload: a,
              status: a.workflow_status || 'Submitted',
            };
          })
          .filter((r): r is NonNullable<typeof r> => r !== null);
        if (rows.length > 0) {
          await withSqlWrite(() => db.insert(admissions).values(rows));
        }
      }
    }
  } catch (err: any) {
    console.warn('[Seed] admissions seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 6. Exams
  try {
    if (isSqlAvailable()) {
      const existingExams = await withDbRetry(() => db.select({ id: exams.id }).from(exams).limit(1));
      if (existingExams.length === 0 && initialExams.length > 0) {
        const rows = initialExams
          .map((e) => {
            const eInstNum = resolveSeedInstId(e.institution_id);
            if (eInstNum === null) return null;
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
          .filter((r): r is NonNullable<typeof r> => r !== null);
        if (rows.length > 0) {
          await withSqlWrite(() => db.insert(exams).values(rows));
        }
      }
    }
  } catch (err: any) {
    console.warn('[Seed] exams seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 7. Exam Marks
  try {
    if (isSqlAvailable()) {
      const existingMarks = await withDbRetry(() => db.select({ id: examMarks.id }).from(examMarks).limit(1));
      if (existingMarks.length === 0 && initialMarks.length > 0) {
        const rows = initialMarks
          .map((m) => {
            const mInstNum = resolveSeedInstId((m as any).institution_id);
            if (mInstNum === null) return null;
            return {
              institutionId: mInstNum,
              examId: m.exam_id,
              studentId: m.student_id,
              subjectId: m.subject_id,
              marks: (m as any).total_marks || (m as any).obtained_marks || (m as any).marks || 0,
              metaPayload: m,
            };
          })
          .filter((r): r is NonNullable<typeof r> => r !== null);
        if (rows.length > 0) {
          await withSqlWrite(() => db.insert(examMarks).values(rows));
        }
      }
    }
  } catch (err: any) {
    console.warn('[Seed] examMarks seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 8. Accounting Transactions
  try {
    if (isSqlAvailable()) {
      const existingTx = await withDbRetry(() =>
        db.select({ id: accountingTransactions.id }).from(accountingTransactions).limit(1)
      );
      if (existingTx.length === 0 && initialTransactions.length > 0) {
        const rows = initialTransactions
          .map((tx) => {
            const txInstNum = resolveSeedInstId(tx.institution_id);
            if (txInstNum === null) return null;
            return {
              institutionId: txInstNum,
              voucherNo: tx.voucher_no,
              type: tx.type,
              categoryHead: tx.category_head,
              amount: tx.amount,
              description: tx.description,
              loggedBy: tx.handled_by || 'হিসাবরক্ষক',
              metaPayload: tx,
            };
          })
          .filter((r): r is NonNullable<typeof r> => r !== null);
        if (rows.length > 0) {
          await withSqlWrite(() => db.insert(accountingTransactions).values(rows));
        }
      }
    }
  } catch (err: any) {
    console.warn('[Seed] accountingTransactions seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 9. Fee Invoices
  try {
    if (isSqlAvailable()) {
      const existingInv = await withDbRetry(() => db.select({ id: feeInvoices.id }).from(feeInvoices).limit(1));
      if (existingInv.length === 0 && initialInvoices.length > 0) {
        const rows = initialInvoices
          .map((inv) => {
            const invInstNum = resolveSeedInstId(inv.institution_id);
            if (invInstNum === null) return null;
            return {
              institutionId: invInstNum,
              invoiceNo: inv.invoice_no,
              totalAmount: inv.total_amount,
              paidAmount: inv.paid_amount,
              dueAmount: inv.due_amount,
              status: inv.status,
              metaPayload: inv,
            };
          })
          .filter((r): r is NonNullable<typeof r> => r !== null);
        if (rows.length > 0) {
          await withSqlWrite(() => db.insert(feeInvoices).values(rows));
        }
      }
    }
  } catch (err: any) {
    console.warn('[Seed] feeInvoices seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 10. Notices
  try {
    if (isSqlAvailable()) {
      const existingNotices = await withDbRetry(() =>
        db.select({ id: websiteNotices.id }).from(websiteNotices).limit(1)
      );
      if (existingNotices.length === 0 && initialNotices.length > 0) {
        const rows = initialNotices
          .map((n) => {
            const nInstNum = resolveSeedInstId(n.institution_id);
            if (nInstNum === null) return null;
            const anyN = n as any;
            return {
              institutionId: nInstNum,
              title: n.title,
              content: anyN.summary || anyN.description || anyN.content || '',
              category: n.category || 'General',
              status: 'Published',
              metaPayload: n,
            };
          })
          .filter((r): r is NonNullable<typeof r> => r !== null);
        if (rows.length > 0) {
          await withSqlWrite(() => db.insert(websiteNotices).values(rows));
        }
      }
    }
  } catch (err: any) {
    console.warn('[Seed] websiteNotices seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  // 11. Parent-Teacher Messages
  try {
    if (isSqlAvailable()) {
      const existingMsgs = await withDbRetry(() =>
        db.select({ id: parentTeacherMessages.id }).from(parentTeacherMessages).limit(1)
      );
      if (existingMsgs.length === 0 && initialDirectMessages.length > 0) {
        const rows = initialDirectMessages
          .map((m) => {
            const mInstNum = resolveSeedInstId(m.institution_id);
            if (mInstNum === null) return null;
            return {
              institutionId: mInstNum,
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
            };
          })
          .filter((r): r is NonNullable<typeof r> => r !== null);
        if (rows.length > 0) {
          await withSqlWrite(() => db.insert(parentTeacherMessages).values(rows));
        }
      }
    }
  } catch (err: any) {
    console.warn('[Seed] parentTeacherMessages seed skipped:', extractSqlErrorInfo(err).primaryMessage);
  }

  seedCompleted = true;
  return true;
}

export async function seedDatabaseIfEmpty(): Promise<boolean> {
  if (!isSqlConfigured || !db || seedCompleted) {
    return true;
  }
  if (seedInFlight) {
    return seedInFlight;
  }
  seedInFlight = runSeedDatabaseIfEmpty().finally(() => {
    seedInFlight = null;
  });
  return seedInFlight;
}


