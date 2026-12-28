import type { Express } from 'express';
import fs from 'fs';
import path from 'path';
import { rateLimiter } from '../../middleware/security.ts';
import {
  verifyTenantGuard,
  requireRoles,
  CMS_WRITE_ROLES,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { extractTenantId, resolveInstitutionStringId } from '../../db/tenant.ts';
import { resolveAuthorizedTenantId } from '../serverHelpers.ts';
import { getStudents } from '../../db/students.ts';
import { getExams, getExamMarks } from '../../db/exams.ts';
import { getTenantSettingsBundle } from '../../db/settings.ts';
import { findInstitutionByIdExact } from '../../db/institutions.ts';
import { isMadrasaCategory } from '../../utils/institutionCategory.ts';
import {
  compareMeritCandidates,
  deduplicateClassSubjects,
  doesMarkMatchStudent,
  evaluateStudentMarksAggregate,
  filterMarksToActiveCurriculum,
  resolveExamClassCohort,
  resolveHistoricalExamClassId,
} from '../../utils/examGradingEngine.ts';
import { isExamPublishedRecord } from '../examValidators.ts';
import { sendSafeErrorResponse, withKeyLock } from '../concurrencyLock.ts';
import { createServerPortalNotification } from '../../db/portalNotifications.ts';
import { isSqlConfigured, handleSqlWriteError } from '../../db/index.ts';
import { readSqlKvJsonStrict, writeSqlKvJson } from '../../db/kvSqlBridge.ts';

interface PublicInquiryRecord {
  id: string;
  institution_id: string;
  name: string;
  mobile: string;
  subject: string;
  message: string;
  status: 'new' | 'reviewed';
  created_at: string;
}

interface PasswordResetRequestRecord {
  id: string;
  institution_id: string;
  user_id: string;
  contact: string;
  status: 'pending' | 'resolved';
  created_at: string;
}

const PUBLIC_REQUESTS_FILE_PATH = path.resolve(process.cwd(), 'data', 'public_inquiries_db.json');

function loadPublicRequestsSync(): {
  inquiries: PublicInquiryRecord[];
  passwordResetRequests: PasswordResetRequestRecord[];
} {
  try {
    if (fs.existsSync(PUBLIC_REQUESTS_FILE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(PUBLIC_REQUESTS_FILE_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        return {
          inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
          passwordResetRequests: Array.isArray(parsed.passwordResetRequests)
            ? parsed.passwordResetRequests
            : [],
        };
      }
    }
  } catch (err) {
    console.error('Error reading public_inquiries_db.json:', err);
  }
  return { inquiries: [], passwordResetRequests: [] };
}

const publicStore = loadPublicRequestsSync();
const PUBLIC_KV_LOCK_KEY = 'public:inquiries_db';
let publicHydrated = !isSqlConfigured;
let inFlightPublicHydration: Promise<boolean> | null = null;

async function ensurePublicRequestsHydrated(strict = false): Promise<boolean> {
  if (!isSqlConfigured || publicHydrated) return true;
  if (!inFlightPublicHydration) {
    inFlightPublicHydration = (async () => {
      const res = await readSqlKvJsonStrict<{
        inquiries?: PublicInquiryRecord[];
        passwordResetRequests?: PasswordResetRequestRecord[];
      }>('public:inquiries_db', { bypassCooldown: strict });
      if (!res.ok) return false;
      if (res.found && res.value && typeof res.value === 'object') {
        if (Array.isArray(res.value.inquiries)) {
          publicStore.inquiries = res.value.inquiries;
        }
        if (Array.isArray(res.value.passwordResetRequests)) {
          publicStore.passwordResetRequests = res.value.passwordResetRequests;
        }
      }
      publicHydrated = true;
      return true;
    })().finally(() => {
      inFlightPublicHydration = null;
    });
  }

  const ok = await inFlightPublicHydration;
  if (!ok && strict) {
    const err = new Error(
      'ডাটাবেজ থেকে তথ্য লোড করা যায়নি; সুরক্ষার স্বার্থে সেভ বাতিল করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন। [কোড: DB_CONN_ERR]'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 503;
    err.code = 'DB_CONN_ERR';
    throw err;
  }
  return ok;
}

void ensurePublicRequestsHydrated(false);

async function savePublicRequestsAsync(): Promise<void> {
  const sqlCopy = {
    inquiries: publicStore.inquiries.slice(0, 1000),
    passwordResetRequests: publicStore.passwordResetRequests.slice(0, 1000),
  };
  if (isSqlConfigured) {
    try {
      await writeSqlKvJson('public:inquiries_db', sqlCopy, { throwOnSqlError: true });
    } catch (err) {
      handleSqlWriteError('public.inquiries.save', err);
    }
  }
  const snapshot = JSON.stringify(publicStore, null, 2);
  try {
    const dir = path.dirname(PUBLIC_REQUESTS_FILE_PATH);
    await fs.promises.mkdir(dir, { recursive: true });
    const tmp = `${PUBLIC_REQUESTS_FILE_PATH}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
    await fs.promises.writeFile(tmp, snapshot, 'utf-8');
    await fs.promises.rename(tmp, PUBLIC_REQUESTS_FILE_PATH);
  } catch (err) {
    console.error('Error writing public_inquiries_db.json:', err);
  }
}

function normalizeBanglaDigits(raw: string): string {
  const map: Record<string, string> = {
    '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
    '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
  };
  return raw.replace(/[০-৯]/g, (d) => map[d] || d);
}

function computeMeritPosition(
  targetStudent: any,
  examCandidateIds: Set<string>,
  allStudents: any[],
  normalizedMarks: any[],
  tenantSubjects: any[],
  isMadrasa: boolean,
  historicalClassId?: string
): number {
  const targetClassId = String(historicalClassId || targetStudent.class_id || '');
  // Pre-filter marks for this exam once and bucket by student_id / student_record_id (O(N + M))
  const examMarksOnly = (normalizedMarks || []).filter((m) =>
    examCandidateIds.has(String(m.exam_id || ''))
  );
  const classmates = resolveExamClassCohort(
    allStudents,
    examMarksOnly,
    targetClassId,
    targetStudent
  );
  const requiredSubjectsCount = deduplicateClassSubjects(
    tenantSubjects || [],
    targetClassId || undefined
  ).length;
  const marksByKey = new Map<string, any[]>();
  const addBucket = (key: string, mark: any) => {
    if (!key) return;
    const arr = marksByKey.get(key);
    if (arr) arr.push(mark);
    else marksByKey.set(key, [mark]);
  };
  for (const m of examMarksOnly) {
    if (m.student_id) addBucket(String(m.student_id), m);
    if (m.student_record_id && String(m.student_record_id) !== String(m.student_id || '')) {
      addBucket(String(m.student_record_id), m);
    }
  }

  const ranked = classmates
    .map((cm) => {
      const seenMarkIds = new Set<string>();
      const cmMarks: any[] = [];
      for (const key of [String(cm.student_id || ''), String(cm.id || '')]) {
        const list = marksByKey.get(key);
        if (!list) continue;
        for (const m of list) {
          const mid = String(m.id || `${m.exam_id}:${m.subject_id}`);
          if (!seenMarkIds.has(mid) && doesMarkMatchStudent(m, cm)) {
            seenMarkIds.add(mid);
            cmMarks.push(m);
          }
        }
      }
      if (cmMarks.length === 0) {
        return {
          id: String(cm.id),
          studentId: String(cm.student_id || cm.id),
          rollNo: String(cm.roll_no || '9999'),
          isPassed: false,
          hasMarks: false,
          isFullyEvaluated: false,
          gpa: 0,
          totalObtained: -1,
        };
      }
      const agg = evaluateStudentMarksAggregate({
        marks: cmMarks,
        subjects: tenantSubjects,
        classId: targetClassId || undefined,
        isMadrasa,
      });
      const isFullyEvaluated =
        requiredSubjectsCount > 0 ? agg.enteredCount >= requiredSubjectsCount : agg.enteredCount > 0;
      return {
        id: String(cm.id),
        studentId: String(cm.student_id || cm.id),
        rollNo: String(cm.roll_no || '9999'),
        isPassed: agg.isPassed,
        hasMarks: agg.enteredCount > 0,
        isFullyEvaluated,
        gpa: agg.gpa,
        totalObtained: agg.totalObtained,
      };
    })
    .filter((r) => r.totalObtained >= 0 && r.isPassed)
    .sort((a, b) => compareMeritCandidates(a, b));

  const idx = ranked.findIndex((r) => r.id === String(targetStudent.id));
  return idx >= 0 ? idx + 1 : 0;
}

export function registerPublicWebsiteRoutes(app: Express) {
  const inquiryLimiter = rateLimiter(10 * 60 * 1000, 10, 'public_inquiries');
  const resetLimiter = rateLimiter(15 * 60 * 1000, 5, 'public_password_reset');
  const resultLookupLimiter = rateLimiter(60 * 1000, 20, 'public_result_lookup');

  // Public contact inquiry submission (persisted server-side, tenant-isolated)
  app.post('/api/public/inquiries', inquiryLimiter, async (req, res) => {
    try {
      const tenantId = resolveInstitutionStringId(extractTenantId(req) || 'inst-001');
      const body = req.body || {};
      const name = String(body.name || '').trim();
      const rawMobile = String(body.mobile || '').trim();
      const normalizedMobile = normalizeBanglaDigits(rawMobile).replace(/[\s\-()]/g, '');
      const subject = String(body.subject || 'সাধারণ জিজ্ঞাসা').trim();
      const message = String(body.message || '').trim();

      if (name.length < 2 || name.length > 120) {
        return res.status(400).json({ success: false, error: 'অনুগ্রহ করে সঠিক নাম লিখুন (২–১২০ অক্ষর)।' });
      }
      if (!/^(\+?88)?0?1[3-9]\d{8}$/.test(normalizedMobile) && !/^\+?\d{7,15}$/.test(normalizedMobile)) {
        return res.status(400).json({ success: false, error: 'অনুগ্রহ করে সঠিক মোবাইল নম্বর প্রদান করুন।' });
      }
      if (subject.length > 200) {
        return res.status(400).json({ success: false, error: 'বিষয় সর্বোচ্চ ২০০ অক্ষরের মধ্যে হতে হবে।' });
      }
      if (message.length < 3 || message.length > 2000) {
        return res.status(400).json({ success: false, error: 'অনুগ্রহ করে স্পষ্ট বার্তা লিখুন (সর্বোচ্চ ২০০০ অক্ষর)।' });
      }

      const record: PublicInquiryRecord = {
        id: `inq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        institution_id: tenantId,
        name,
        mobile: rawMobile,
        subject: subject || 'সাধারণ জিজ্ঞাসা',
        message,
        status: 'new',
        created_at: new Date().toISOString(),
      };

      await withKeyLock(PUBLIC_KV_LOCK_KEY, async () => {
        await ensurePublicRequestsHydrated(true);
        const prevInquiries = [...publicStore.inquiries];
        try {
          publicStore.inquiries.unshift(record);
          if (publicStore.inquiries.length > 500) {
            publicStore.inquiries = publicStore.inquiries.slice(0, 500);
          }
          await savePublicRequestsAsync();
        } catch (err) {
          publicStore.inquiries = prevInquiries;
          throw err;
        }
      });

      createServerPortalNotification(tenantId, {
        institution_id: tenantId,
        target_portal: 'admin',
        target_roles: ['super_admin', 'institution_admin', 'principal', 'admission_officer'],
        title: `ওয়েবসাইট অনুসন্ধান: ${record.subject}`,
        message: `প্রেরক: ${record.name} (${record.mobile}) — ${record.message.slice(0, 180)}`,
        category: 'general',
        type: 'system',
      });

      return res.json({
        success: true,
        data: { id: record.id, created_at: record.created_at },
        message: 'আপনার বার্তাটি সফলভাবে প্রতিষ্ঠানের দপ্তরে সংরক্ষিত হয়েছে।',
      });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'বার্তা সংরক্ষণ করা যায়নি।');
    }
  });

  // Authorized admin/staff view of tenant public inquiries & password reset requests
  app.get('/api/public/inquiries', verifyTenantGuard, requireRoles(CMS_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      await ensurePublicRequestsHydrated(false);
      const tenantId = resolveAuthorizedTenantId(req);
      const inquiries = publicStore.inquiries.filter((i) => i.institution_id === tenantId);
      const passwordResetRequests = publicStore.passwordResetRequests.filter(
        (r) => r.institution_id === tenantId
      );
      return res.json({ success: true, data: { inquiries, passwordResetRequests } });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'তথ্য লোড করা যায়নি।');
    }
  });

  // Public password reset request (non-enumerating, rate-limited, persisted for tenant admin)
  app.post('/api/public/password-reset-request', resetLimiter, async (req, res) => {
    try {
      const tenantId = resolveInstitutionStringId(extractTenantId(req) || 'inst-001');
      const body = req.body || {};
      const userId = String(body.userId || '').trim();
      const contact = String(body.contact || '').trim();

      if (!userId || userId.length > 100 || !contact || contact.length < 5 || contact.length > 120) {
        return res.status(400).json({
          success: false,
          error: 'অনুগ্রহ করে সঠিক ইউজার আইডি এবং নিবন্ধিত ফোন নম্বর বা ইমেইল দিন।',
        });
      }

      const record: PasswordResetRequestRecord = {
        id: `pwr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        institution_id: tenantId,
        user_id: userId,
        contact,
        status: 'pending',
        created_at: new Date().toISOString(),
      };

      await withKeyLock(PUBLIC_KV_LOCK_KEY, async () => {
        await ensurePublicRequestsHydrated(true);
        const prevResets = [...publicStore.passwordResetRequests];
        try {
          publicStore.passwordResetRequests.unshift(record);
          if (publicStore.passwordResetRequests.length > 500) {
            publicStore.passwordResetRequests = publicStore.passwordResetRequests.slice(0, 500);
          }
          await savePublicRequestsAsync();
        } catch (err) {
          publicStore.passwordResetRequests = prevResets;
          throw err;
        }
      });

      createServerPortalNotification(tenantId, {
        institution_id: tenantId,
        target_portal: 'admin',
        target_roles: ['super_admin', 'institution_admin', 'principal'],
        title: `পাসওয়ার্ড রিসেট আবেদন (${record.user_id})`,
        message: `ইউজার আইডি: ${record.user_id} • যোগাযোগ: ${record.contact}`,
        type: 'system',
      });

      // Always return a generic response so callers cannot enumerate valid account IDs
      return res.json({
        success: true,
        message: 'আপনার অনুরোধটি প্রতিষ্ঠানের প্রশাসনিক দপ্তরে গৃহীত হয়েছে। তথ্য সঠিক হলে শীঘ্রই নিবন্ধিত মাধ্যমে যোগাযোগ করা হবে।',
      });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'অনুরোধ প্রক্রিয়াকরণ করা যায়নি।');
    }
  });

  // Public list of published exams (minimal metadata only, tenant-scoped)
  app.get('/api/public/exams', resultLookupLimiter, async (req, res) => {
    try {
      const tenantId = resolveInstitutionStringId(extractTenantId(req) || 'inst-001');
      const rawExams = await getExams(tenantId);
      const published = (rawExams || [])
        .map((raw: any) => {
          const meta = raw?.metaPayload && typeof raw.metaPayload === 'object' ? raw.metaPayload : {};
          const instId = resolveInstitutionStringId(meta.institution_id || raw?.institution_id || raw?.institutionId || 'inst-001');
          return { ...meta, ...raw, id: String(meta.id || raw?.examId || raw?.id || ''), institution_id: instId };
        })
        .filter((e: any) => e.institution_id === tenantId && isExamPublishedRecord(e))
        .map((e: any) => ({
          id: String(e.id),
          institution_id: tenantId,
          title: e.title || e.title_bn,
          title_bn: e.title_bn || e.title,
          academic_session: e.academic_session || '',
          status: 'Published',
          approved_by_principal: Boolean(e.approved_by_principal),
        }));
      return res.json({ success: true, data: published });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'পরীক্ষার তালিকা লোড করা যায়নি।');
    }
  });

  // Privacy-safe public exam result lookup (exact roll / student_id / admission_no match only, published exams only)
  app.post('/api/public/results/lookup', resultLookupLimiter, async (req, res) => {
    try {
      const tenantId = resolveInstitutionStringId(extractTenantId(req) || 'inst-001');
      const body = req.body || {};
      const rawQuery = String(body.query || '').trim();
      const queryLower = normalizeBanglaDigits(rawQuery).toLowerCase();
      const examId = String(body.exam_id || '').trim();
      const classId = String(body.class_id || 'all').trim();

      if (!queryLower || queryLower.length > 64) {
        return res.status(400).json({
          success: false,
          error: 'অনুগ্রহ করে সঠিক রোল নম্বর, শিক্ষার্থী আইডি বা ভর্তি নম্বর দিন।',
        });
      }

      const [tenantStudents, tenantExams, tenantMarks, tenantBundle, instRecord] = await Promise.all([
        getStudents(tenantId),
        getExams(tenantId),
        getExamMarks(tenantId),
        getTenantSettingsBundle(tenantId),
        findInstitutionByIdExact(tenantId),
      ]);
      const tenantSubjects = Array.isArray(tenantBundle?.subjects) ? tenantBundle.subjects : [];
      const isMadrasa = isMadrasaCategory(instRecord?.category);

      const unwrapStudentRow = (raw: any) => {
        const meta = raw?.metaPayload && typeof raw.metaPayload === 'object' ? raw.metaPayload : {};
        const instId = resolveInstitutionStringId(meta.institution_id || raw?.institution_id || raw?.institutionId || 'inst-001');
        return {
          ...meta,
          ...raw,
          id: String(meta.id || raw?.id || ''),
          institution_id: instId,
          student_id: raw?.student_id || raw?.studentId || meta.student_id || '',
          roll_no: raw?.roll_no || meta.roll_no || '',
          admission_no: raw?.admission_no || meta.admission_no || '',
          name_bn: raw?.name_bn || raw?.fullNameBn || meta.name_bn || '',
          name_en: raw?.name_en || raw?.fullNameEn || meta.name_en || '',
          father_name: raw?.father_name || meta.father_name || '',
          class_id: raw?.class_id || meta.class_id || '',
          session_id: raw?.session_id || meta.session_id || '',
        };
      };

      const scopedStudents = (tenantStudents || [])
        .map(unwrapStudentRow)
        .filter((s: any) => s.institution_id === tenantId);

      // Exact match only (no fuzzy name search to prevent scraping/PII harvesting)
      const matchedStudents = scopedStudents.filter((s: any) => {
        if (classId && classId !== 'all' && String(s.class_id || '') !== classId) {
          return false;
        }
        const roll = normalizeBanglaDigits(String(s.roll_no || '')).trim().toLowerCase();
        const sid = normalizeBanglaDigits(String(s.student_id || '')).trim().toLowerCase();
        const adm = normalizeBanglaDigits(String(s.admission_no || '')).trim().toLowerCase();
        const rawRoll = String(s.roll_no || '').trim().toLowerCase();
        const rawSid = String(s.student_id || '').trim().toLowerCase();
        const rawAdm = String(s.admission_no || '').trim().toLowerCase();
        return (
          (roll && (roll === queryLower || rawRoll === rawQuery.toLowerCase())) ||
          (sid && (sid === queryLower || rawSid === rawQuery.toLowerCase())) ||
          (adm && (adm === queryLower || rawAdm === rawQuery.toLowerCase()))
        );
      });

      if (matchedStudents.length === 0) {
        return res.json({ success: true, found: false });
      }
      if (matchedStudents.length > 1) {
        // Prefer an exact unique student_id or admission_no match if present; otherwise report roll collision
        const exactIdMatch = matchedStudents.find((s: any) => {
          const sid = normalizeBanglaDigits(String(s.student_id || '')).trim().toLowerCase();
          const adm = normalizeBanglaDigits(String(s.admission_no || '')).trim().toLowerCase();
          return (sid && sid === queryLower) || (adm && adm === queryLower);
        });
        if (!exactIdMatch) {
          return res.json({
            success: true,
            found: false,
            ambiguous: true,
            matchedCount: matchedStudents.length,
            error: 'একাধিক শ্রেণিতে এই রোল নম্বর পাওয়া গেছে। সঠিক ফলাফল দেখতে শ্রেণি নির্বাচন করুন অথবা স্টুডেন্ট আইডি দিয়ে খুঁজুন।',
          });
        }
      }
      const matchedStudent =
        matchedStudents.length === 1
          ? matchedStudents[0]
          : matchedStudents.find((s: any) => {
              const sid = normalizeBanglaDigits(String(s.student_id || '')).trim().toLowerCase();
              const adm = normalizeBanglaDigits(String(s.admission_no || '')).trim().toLowerCase();
              return (sid && sid === queryLower) || (adm && adm === queryLower);
            }) || matchedStudents[0];

      const publishedExams = (tenantExams || [])
        .map((raw: any) => {
          const meta = raw?.metaPayload && typeof raw.metaPayload === 'object' ? raw.metaPayload : {};
          const instId = resolveInstitutionStringId(meta.institution_id || raw?.institution_id || raw?.institutionId || 'inst-001');
          return { ...meta, ...raw, id: String(meta.id || raw?.examId || raw?.id || ''), institution_id: instId };
        })
        .filter((e: any) => e.institution_id === tenantId && isExamPublishedRecord(e));
      const matchesSelectedExam = (e: any, targetId: string) =>
        [e?.id, e?.examId, e?.metaPayload?.id].some((cand) => cand && String(cand) === targetId);
      const selectedExam = examId
        ? publishedExams.find((e: any) => matchesSelectedExam(e, examId))
        : publishedExams[publishedExams.length - 1];

      // Minimal public student identity (zero mobile, NID, address, guardian phone, or finance PII)
      const publicStudent = {
        id: String(matchedStudent.id),
        institution_id: tenantId,
        student_id: matchedStudent.student_id || '',
        roll_no: matchedStudent.roll_no || '',
        admission_no: matchedStudent.admission_no || '',
        name_bn: matchedStudent.name_bn || matchedStudent.name_en || '',
        name_en: matchedStudent.name_en || '',
        father_name: matchedStudent.father_name || '',
        class_id: matchedStudent.class_id || '',
        session_id: matchedStudent.session_id || '',
      };

      if (!selectedExam) {
        return res.json({
          success: true,
          found: true,
          published: false,
          student: publicStudent,
          exam: null,
          marks: [],
          resultSummary: null,
        });
      }

      const examCandidateIds = new Set(
        [selectedExam.id, selectedExam.examId, selectedExam.metaPayload?.id].filter(Boolean).map(String)
      );
      const normalizedMarks = (tenantMarks || []).map((raw: any) => {
        const meta = raw?.metaPayload && typeof raw.metaPayload === 'object' ? raw.metaPayload : {};
        return {
          ...meta,
          ...raw,
          exam_id: String(raw?.exam_id || raw?.examId || meta.exam_id || ''),
          student_id: String(raw?.student_id || raw?.studentId || meta.student_id || ''),
          subject_id: String(raw?.subject_id || raw?.subjectId || meta.subject_id || ''),
        };
      });
      const rawStudentMarks = normalizedMarks.filter(
        (m: any) =>
          examCandidateIds.has(String(m.exam_id || '')) &&
          doesMarkMatchStudent(m, matchedStudent)
      );
      const historicalClassId = resolveHistoricalExamClassId(rawStudentMarks, matchedStudent);
      const studentMarks = filterMarksToActiveCurriculum(
        rawStudentMarks,
        tenantSubjects,
        historicalClassId || undefined
      );

      const aggregate = evaluateStudentMarksAggregate({
        marks: studentMarks,
        subjects: tenantSubjects,
        classId: historicalClassId || undefined,
        isMadrasa,
      });
      const aggregatePct =
        aggregate.totalFull > 0
          ? Math.round((aggregate.totalObtained / aggregate.totalFull) * 10000) / 100
          : 0;
      const meritPosition =
        studentMarks.length > 0
          ? computeMeritPosition(
              matchedStudent,
              examCandidateIds,
              scopedStudents,
              normalizedMarks,
              tenantSubjects,
              isMadrasa,
              historicalClassId
            )
          : 0;

      return res.json({
        success: true,
        found: true,
        published: studentMarks.length > 0,
        student: publicStudent,
        exam: {
          id: String(selectedExam.id),
          institution_id: tenantId,
          title: selectedExam.title || selectedExam.title_bn,
          title_bn: selectedExam.title_bn || selectedExam.title,
          academic_session: selectedExam.academic_session || '',
          status: 'Published',
          approved_by_principal: true,
        },
        marks: studentMarks.map((m: any) => ({
          id: String(m.id),
          exam_id: String(m.exam_id),
          student_id: String(m.student_id),
          class_id: m.class_id,
          subject_id: m.subject_id,
          subject_name: m.subject_name,
          max_marks: m.max_marks,
          written_marks: m.written_marks,
          mcq_marks: m.mcq_marks ?? 0,
          viva_or_practical: m.viva_or_practical,
          total_marks: m.total_marks,
          obtained_marks: m.obtained_marks,
          grade: m.grade,
          gpa: m.gpa,
          is_absent: Boolean(m.is_absent),
        })),
        resultSummary: {
          exam_id: String(selectedExam.id),
          student_id: String(matchedStudent.student_id || matchedStudent.id),
          total_marks: aggregate.totalFull,
          obtained_marks: aggregate.totalObtained,
          percentage: aggregatePct,
          gpa: aggregate.gpa,
          final_grade: aggregate.letter,
          passed: aggregate.isPassed,
          merit_position: meritPosition,
        },
      });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'ফলাফল অনুসন্ধান করা যায়নি।');
    }
  });
}
