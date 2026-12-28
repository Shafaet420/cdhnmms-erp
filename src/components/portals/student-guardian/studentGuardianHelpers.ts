import {
  calculateCanonicalOverallGrade,
  calculateCanonicalSubjectGrade,
  deduplicateClassSubjects,
  filterMarksToActiveCurriculum,
  findMarkForSubject,
  findSubjectMetaForMark,
  formatBengaliOrdinal,
  normalizeSubjectNameKey,
  resolveFullMarks,
  resolveHistoricalExamClassId,
  resolveObtainedMarks,
  resolvePassMarks,
} from '../../../utils/examGradingEngine';
import { toDialablePhoneNumber } from '../../../utils/phoneUtils';
import { extractSafeYouTubeId } from '../../../utils/urlSanitizer';

export const ROUTINE_DAYS = ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার'] as const;

export const PERFORMANCE_CATEGORIES = [
  'কুরআন তিলাওয়াত (ক্বিরাআত)',
  'হিফজুল কুরআন শোনানো',
  'ইসলামিক সংগীত / নাশীদ',
  'হামদ ও নাত',
  'বক্তৃতা ও উপস্থিত বক্তৃতা',
  'সুন্দর হস্তলিপি ও ক্যালিগ্রাফি',
  'খেলাধুলা ও শারীরিক কসরত',
  'একাডেমিক অলিম্পিয়াড ও সাধারণ জ্ঞান',
] as const;

const STAFF_PREVIEW_ROLES = new Set([
  'super_admin',
  'institution_admin',
  'madrasa_admin',
  'nurani_admin',
  'hifz_admin',
  'school_admin',
  'cadet_admin',
  'coaching_admin',
  'branch_admin',
  'principal',
  'vice_principal',
]);

export const normalizeBdMobile10 = (raw?: string | null): string => {
  if (!raw) return '';
  const digits = toDialablePhoneNumber(String(raw)).replace(/\D/g, '');
  if (digits.length === 13 && digits.startsWith('8801')) return digits.slice(3);
  if (digits.length === 11 && digits.startsWith('01')) return digits.slice(1);
  if (digits.length === 10 && digits.startsWith('1')) return digits;
  return '';
};

export const isStaffOrAdminViewer = (
  currentUserDetails: any,
  currentUserRole?: string | null,
  currentUserRoles?: string[] | null
): boolean => {
  if (!currentUserDetails) return false;
  const u = currentUserDetails as any;
  const normalizedRole = String(currentUserRole || u.role || '').toLowerCase();
  if (u.is_super_admin === true || u.type === 'admin' || normalizedRole === 'super_admin') return true;
  if (normalizedRole) {
    return STAFF_PREVIEW_ROLES.has(normalizedRole);
  }
  if (
    Array.isArray(currentUserRoles) &&
    currentUserRoles.some((r: string) => STAFF_PREVIEW_ROLES.has(String(r || '').toLowerCase()))
  ) {
    return true;
  }
  return false;
};

export const getAuthorizedStudentsForViewer = (
  students: any[],
  currentUserDetails: any,
  currentUserRole?: string | null,
  institutionId?: string | null,
  currentUserRoles?: string[] | null
): any[] => {
  const safeStudents = Array.isArray(students) ? students : [];
  const tenantStudents = institutionId
    ? safeStudents.filter((s) => (s?.institution_id || institutionId) === institutionId)
    : safeStudents;

  if (!currentUserDetails) return [];

  if (isStaffOrAdminViewer(currentUserDetails, currentUserRole, currentUserRoles)) {
    return tenantStudents;
  }

  const u = currentUserDetails as any;
  const effectiveRole = String(currentUserRole || u.role || u.type || '').toLowerCase();
  const linkedIds = new Set<string>(
    [
      u.id,
      u.student_id,
      u.username,
      ...(Array.isArray(u.student_ids) ? u.student_ids : []),
    ]
      .filter(Boolean)
      .map((v) => String(v).trim())
  );

  const guardianIdCandidates = new Set<string>(
    [u.guardian_id, u.id].filter(Boolean).map((v) => String(v).trim())
  );

  const userMobiles10 = new Set<string>(
    [u.mobile, u.guardian_mobile, u.phone, u.username]
      .map((m) => normalizeBdMobile10(m))
      .filter(Boolean)
  );

  const exactIdMatches = tenantStudents.filter((s) => {
    const sid = String(s?.id || '').trim();
    const scode = String(s?.student_id || '').trim();
    return (sid && linkedIds.has(sid)) || (scode && linkedIds.has(scode));
  });

  if (effectiveRole === 'student') {
    if (exactIdMatches.length > 0) {
      return [exactIdMatches[0]];
    }
    if (userMobiles10.size > 0) {
      const mobileMatch = tenantStudents.find((s) => {
        const sMob = normalizeBdMobile10(s?.mobile);
        const gMob = normalizeBdMobile10(s?.guardian_mobile);
        return (sMob && userMobiles10.has(sMob)) || (gMob && userMobiles10.has(gMob));
      });
      return mobileMatch ? [mobileMatch] : [];
    }
    return [];
  }

  if (effectiveRole === 'guardian') {
    return tenantStudents.filter((s) => {
      const sid = String(s?.id || '').trim();
      const scode = String(s?.student_id || '').trim();
      const sGuardId = String(s?.guardian_id || '').trim();
      if ((sid && linkedIds.has(sid)) || (scode && linkedIds.has(scode))) {
        return true;
      }
      if (sGuardId && guardianIdCandidates.has(sGuardId)) {
        return true;
      }
      if (userMobiles10.size > 0) {
        const sMob = normalizeBdMobile10(s?.mobile);
        const gMob = normalizeBdMobile10(s?.guardian_mobile);
        if ((sMob && userMobiles10.has(sMob)) || (gMob && userMobiles10.has(gMob))) {
          return true;
        }
      }
      return false;
    });
  }

  return exactIdMatches;
};

export const resolveActiveStudent = (
  students: any[],
  selectedStudentId: string | null | undefined,
  currentUserDetails: any,
  currentUserRole?: string | null,
  institutionId?: string | null,
  currentUserRoles?: string[] | null
) => {
  const authorized = getAuthorizedStudentsForViewer(
    students,
    currentUserDetails,
    currentUserRole,
    institutionId,
    currentUserRoles
  );
  if (authorized.length === 0) return null;

  if (selectedStudentId) {
    const selected = authorized.find(
      (s) => s?.id === selectedStudentId || s?.student_id === selectedStudentId
    );
    if (selected) return selected;
  }

  return authorized[0] || null;
};

export const formatMeritPositionBn = (pos?: number): string => {
  return formatBengaliOrdinal(pos, 'short');
};

export const getYouTubeEmbedUrl = (url?: string | null): string | null => {
  const videoId = extractSafeYouTubeId(url);
  return videoId ? `https://www.youtube.com/embed/${videoId}?autoplay=1` : null;
};

export interface StudentMarksheetSummary {
  subjectsData: any[];
  totalObtained: number;
  totalFull: number;
  finalGrade: string;
  finalGpa: string;
  meritPositionLabel: string;
}

export const buildStudentMarksheetSummary = (params: {
  student: any;
  stdMarks: any[];
  subjects: any[];
  resultSummaries: any[];
  selectedExamId: string;
  isMadrasa?: boolean;
}): StudentMarksheetSummary => {
  const { student, stdMarks, subjects, resultSummaries, selectedExamId, isMadrasa = false } = params;

  const effectiveClassId = resolveHistoricalExamClassId(stdMarks || [], student);
  const dedupedMarks = filterMarksToActiveCurriculum(
    stdMarks || [],
    subjects || [],
    effectiveClassId || undefined
  );
  const classCurriculum = deduplicateClassSubjects(subjects || [], effectiveClassId || undefined);

  let totalObtained = 0;
  let totalFull = 0;
  let failCount = 0;
  let totalGpaPoints = 0;
  let absentCount = 0;
  let enteredCount = 0;

  const evaluateStudentMark = (m: any, subjectMeta?: any) => {
    const isAbsent = Boolean(m.is_absent);
    const maxM = resolveFullMarks(subjectMeta, m, 100);
    const passMarks = resolvePassMarks(maxM, subjectMeta?.pass_marks, m.pass_marks);
    const ob = resolveObtainedMarks(m);
    const subEval = calculateCanonicalSubjectGrade({
      obtained: ob,
      fullMarks: maxM,
      passMarks,
      isAbsent,
      isMadrasa: Boolean(isMadrasa),
    });

    enteredCount++;
    totalObtained += ob;
    totalFull += maxM;

    if (isAbsent) {
      absentCount++;
      failCount++;
    } else if (!subEval.isPassed) {
      failCount++;
    } else {
      totalGpaPoints += subEval.gpa;
    }

    return {
      subject_name: subjectMeta?.name_bn || subjectMeta?.name_en || m.subject_name || 'বিষয়',
      full_marks: maxM,
      obtained_marks: isAbsent ? 'অনুপস্থিত' : ob,
      grade: subEval.letter,
      gpa: subEval.gpa.toFixed(2),
      is_absent: isAbsent,
      is_unpublished: false,
    };
  };

  const usedMarkIds = new Set<string>();
  const usedSubjectKeys = new Set<string>();
  const usedSubjectNames = new Set<string>();
  const subjectsData: any[] = classCurriculum.map((sub) => {
    const matched = findMarkForSubject(dedupedMarks, sub);
    if (sub?.id) usedSubjectKeys.add(String(sub.id));
    const subBn = normalizeSubjectNameKey(sub?.name_bn);
    const subEn = normalizeSubjectNameKey(sub?.name_en);
    if (subBn) usedSubjectNames.add(subBn);
    if (subEn) usedSubjectNames.add(subEn);
    if (matched) {
      if (matched.id) usedMarkIds.add(matched.id);
      if (matched.subject_id) usedSubjectKeys.add(String(matched.subject_id));
      const matchedName = normalizeSubjectNameKey(matched.subject_name);
      if (matchedName) usedSubjectNames.add(matchedName);
      return evaluateStudentMark(matched, sub);
    }
    return {
      subject_name: sub.name_bn || sub.name_en || 'বিষয়',
      full_marks: resolveFullMarks(sub, undefined, 100),
      obtained_marks: 'অপ্রকাশিত',
      grade: '-',
      gpa: '-',
      is_unpublished: true,
    };
  });

  dedupedMarks.forEach((m) => {
    const subKey = String(m.subject_id || '');
    const meta = findSubjectMetaForMark(
      m,
      subjects,
      classCurriculum.length > 0 ? effectiveClassId || undefined : undefined
    );
    const nameKey = normalizeSubjectNameKey(meta?.name_bn || meta?.name_en || m.subject_name);
    if (
      (m.id && usedMarkIds.has(m.id)) ||
      (subKey && usedSubjectKeys.has(subKey)) ||
      (nameKey && usedSubjectNames.has(nameKey))
    ) {
      return;
    }
    if (subKey) usedSubjectKeys.add(subKey);
    if (nameKey) usedSubjectNames.add(nameKey);
    subjectsData.push(evaluateStudentMark(m, meta));
  });

  const avgNum =
    enteredCount > 0 && failCount === 0
      ? Number((totalGpaPoints / enteredCount).toFixed(2))
      : 0;
  const overall =
    enteredCount === 0
      ? { letter: 'অপ্রকাশিত', isPassed: false }
      : calculateCanonicalOverallGrade({
          avgGpa: avgNum,
          failCount,
          absentSubjectCount: absentCount,
          totalSubjects: enteredCount,
          isMadrasa: Boolean(isMadrasa),
        });

  const finalGpa = enteredCount > 0 ? avgNum.toFixed(2) : '-';
  const finalGrade = overall.letter;

  const summaryRec = (resultSummaries || []).find(
    (r) =>
      r.exam_id === selectedExamId &&
      (r.student_id === student?.student_id || r.student_id === student?.id)
  );

  const meritPositionLabel = summaryRec
    ? summaryRec.passed
      ? formatMeritPositionBn(summaryRec.merit_position)
      : 'অনুত্তীর্ণ'
    : failCount > 0
    ? 'অনুত্তীর্ণ'
    : '-';

  return {
    subjectsData,
    totalObtained: Math.round(totalObtained * 100) / 100,
    totalFull,
    finalGrade,
    finalGpa,
    meritPositionLabel,
  };
};
