import {
  AcademicRoutine,
  AcademicSubject,
  AttendanceRecord,
  AcademicClass,
  Exam,
  ExamMarkItem,
  FeeInvoice,
  CMSNotice,
  Student,
} from '../../../types';
import {
  compareMeritCandidates,
  deduplicateClassSubjects,
  doesMarkMatchStudent,
  evaluateStudentMarksAggregate,
  formatBengaliOrdinal,
  resolveExamClassCohort,
  resolveHistoricalExamClassId,
} from '../../../utils/examGradingEngine';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  type?: 'text' | 'result_card' | 'fee_card' | 'attendance_card' | 'routine_card' | 'menu';
  data?: any;
}

export interface BotTriggerItem {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  sentToday: number;
  sentDate?: string;
  lastRun: string;
  template: string;
  metaTemplateName?: string;
  metaTemplateLang?: string;
}

export interface BotConfigState {
  isEnabled: boolean;
  phoneNumber: string;
  cloudApiVersion: string;
  webhookStatus: string;
  verifiedName: string;
  autoReplyDelay: string;
  defaultLanguage: string;
}

export function buildDefaultBotTriggers({
  isMadrasa,
  todayStr,
}: {
  isMadrasa: boolean;
  attendanceRecords?: AttendanceRecord[];
  invoices?: FeeInvoice[];
  examMarks?: ExamMarkItem[];
  todayStr: string;
}): BotTriggerItem[] {
  const instLabel = isMadrasa ? 'মাদরাসায়' : 'প্রতিষ্ঠানে';

  return [
    {
      id: 'trg-01',
      name: 'সকাল ১০:০০ টার ইনস্ট্যান্ট অনুপস্থিতি এলার্ট',
      description: 'শিক্ষার্থী ক্লাসে অনুপস্থিত থাকলে অভিভাবকের হোয়াটসঅ্যাপে স্বয়ংক্রিয় সতর্কবার্তা প্রেরণ।',
      isActive: true,
      sentToday: 0,
      sentDate: todayStr,
      lastRun: 'এখনো চালানো হয়নি',
      template: `শ্রদ্ধেয় অভিভাবক, আপনার সন্তান [নাম] (রোল: [রোল]) আজ ([তারিখ]) ক্লাসে অনুপস্থিত রয়েছে। কোনো সমস্যা থাকলে ${instLabel} যোগাযোগ করুন।`,
    },
    {
      id: 'trg-02',
      name: 'মাসিক ফি বকেয়া রিমাইন্ডার ও বাংলা কিউআর',
      description: 'প্রতি মাসের ৫ ও ১০ তারিখে বকেয়া বেতন ও ফি পরিশোধের জন্য বাংলা কিউআর লিংকসহ বার্তা।',
      isActive: true,
      sentToday: 0,
      sentDate: todayStr,
      lastRun: 'এখনো চালানো হয়নি',
      template: 'শ্রদ্ধেয় অভিভাবক, [নাম]-এর চলতি বকেয়া [পরিমাণ] টাকা। ঘরে বসেই পরিশোধের জন্য ভিজিট করুন: [পেমেন্ট লিংক]',
    },
    {
      id: 'trg-03',
      name: 'পরীক্ষার ফলাফল প্রকাশ তাৎক্ষণিক নোটিফিকেশন',
      description: 'ফলাফল প্রকাশের সাথে সাথে অভিভাবকের হোয়াটসঅ্যাপে স্বয়ংক্রিয় রেজাল্ট কার্ড পাঠানো।',
      isActive: true,
      sentToday: 0,
      sentDate: todayStr,
      lastRun: 'এখনো চালানো হয়নি',
      template: 'আলহামদুলিল্লাহ! [নাম]-এর সাময়িক পরীক্ষার ফলাফল প্রকাশিত হয়েছে। প্রাপ্ত জিপিএ: [জিপিএ]। পোর্টালে ডিজিটাল মার্কশিট দেখুন: [লিংক]',
    },
    {
      id: 'trg-04',
      name: 'জরুরি আবহাওয়া ও ছুটি ব্রডকাস্ট',
      description: 'অপ্রত্যাশিত ছুটি বা নোটিশ অভিভাবক ও শিক্ষকদের হোয়াটসঅ্যাপে একযোগে ব্রডকাস্ট।',
      isActive: false,
      sentToday: 0,
      sentDate: todayStr,
      lastRun: 'এখনো চালানো হয়নি',
      template: 'জরুরি বিজ্ঞপ্তি ([প্রতিষ্ঠান]): বিশেষ কারণে আগামীকাল পাঠদান স্থগিত থাকবে।',
    },
  ];
}

interface ProcessBotParams {
  userQuery: string;
  students: Student[];
  selectedSimStudentId: string;
  classes: AcademicClass[];
  exams?: Exam[];
  subjects?: AcademicSubject[];
  examMarks: ExamMarkItem[];
  invoices: FeeInvoice[];
  attendanceRecords: AttendanceRecord[];
  routines: AcademicRoutine[];
  notices: CMSNotice[];
  institutionNameBn: string;
  institutionSession?: string;
  institutionDomain?: string;
  isMadrasa: boolean;
}

export function computeBotReply({
  userQuery,
  students,
  selectedSimStudentId,
  classes,
  exams = [],
  subjects = [],
  examMarks,
  invoices,
  attendanceRecords,
  routines,
  notices,
  institutionNameBn,
  institutionSession,
  institutionDomain,
  isMadrasa,
}: ProcessBotParams): {
  text: string;
  type: ChatMessage['type'];
  data?: any;
} {
  const bnToEnDigits = (s: string) =>
    s.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
  const q = bnToEnDigits(userQuery.trim()).toLowerCase();

  // Check if user specified a roll number (e.g. RESULT 102 or FEES 103)
  const rollMatch = q.match(/\b\d{1,5}\b/);
  const isSingleMenuDigit = /^[1-6]$/.test(q);
  const parsedRoll = rollMatch && !isSingleMenuDigit ? rollMatch[0] : null;

  const studentObj =
    (parsedRoll
      ? students.find(
          (s) =>
            bnToEnDigits(String(s.roll_no || '')) === parsedRoll ||
            s.student_id?.endsWith(parsedRoll) ||
            s.student_id === parsedRoll
        )
      : null) ||
    students.find((s) => s.id === selectedSimStudentId) ||
    students[0];

  const matchedClass = studentObj ? classes.find((c) => c.id === studentObj.class_id) : classes[0];
  const sessionBn = institutionSession || String(new Date().getFullYear());
  const bnMonths = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  const currentMonthLabel = `${bnMonths[new Date().getMonth()]} ${sessionBn}`;
  const defaultStudent = {
    name_bn: studentObj?.name_bn || 'শিক্ষার্থী',
    roll: studentObj?.roll_no || studentObj?.student_id || '—',
    class_name_bn: matchedClass?.name_bn || 'নির্ধারিত শ্রেণি',
  };

  // Restrict marks strictly to published/principal-approved exams to prevent unpublished result leakage
  const publishedExamIds = new Set(
    (exams || [])
      .filter((e) => e && (e.status === 'Published' || Boolean(e.approved_by_principal)))
      .map((e) => String(e.id))
  );
  const publishedMarks =
    publishedExamIds.size > 0
      ? examMarks.filter((m) => publishedExamIds.has(String(m.exam_id || '')))
      : [];

  const allStudentMarks = studentObj
    ? publishedMarks.filter((m) => doesMarkMatchStudent(m, studentObj))
    : [];
  const targetExamId =
    allStudentMarks.length > 0 ? allStudentMarks[allStudentMarks.length - 1].exam_id : null;
  const studentMarks = targetExamId
    ? allStudentMarks.filter((m) => m.exam_id === targetExamId)
    : [];

  // 1. Result / ফল
  if (q === '1' || q.includes('result') || q.includes('ফল') || q.includes('ফলাফল') || q.includes('marksheet')) {
    if (studentMarks.length === 0) {
      return {
        text: `🎓 ফলাফল রিপোর্ট কার্ড: ${defaultStudent.name_bn}\n• শ্রেণি: ${defaultStudent.class_name_bn}\n• রোল: ${defaultStudent.roll}\n• অবস্থা: এই শিক্ষার্থীর কোনো প্রকাশিত পরীক্ষার ফলাফল এখনো পাওয়া যায়নি।`,
        type: 'text',
      };
    }

    const effectiveClassId = resolveHistoricalExamClassId(studentMarks, studentObj);
    const classSubjects = deduplicateClassSubjects(subjects || [], effectiveClassId || undefined);
    const agg = evaluateStudentMarksAggregate({
      marks: studentMarks,
      subjects,
      classId: effectiveClassId || undefined,
      isMadrasa,
    });
    const hasFailed = !agg.isPassed;
    const avgGpa = agg.gpa.toFixed(2);
    const topGrade = agg.grade;

    const targetExamMarks = publishedMarks.filter((m) => !targetExamId || m.exam_id === targetExamId);
    const classmates = studentObj
      ? resolveExamClassCohort(students, targetExamMarks, effectiveClassId, studentObj)
      : [];
    const requiredSubjectsCount = classSubjects.length;
    const ranked = classmates
      .map((cm) => {
        const cmMarks = targetExamMarks.filter((m) => doesMarkMatchStudent(m, cm));
        if (cmMarks.length === 0) {
          return {
            id: cm.id,
            isPassed: false,
            hasMarks: false,
            isFullyEvaluated: false,
            gpa: 0,
            totalObtained: -1,
            rollNo: cm.roll_no || '9999',
          };
        }
        const cmAgg = evaluateStudentMarksAggregate({
          marks: cmMarks,
          subjects,
          classId: effectiveClassId || undefined,
          isMadrasa,
        });
        return {
          id: cm.id,
          isPassed: cmAgg.isPassed,
          hasMarks: cmAgg.enteredCount > 0,
          isFullyEvaluated:
            requiredSubjectsCount > 0 ? cmAgg.enteredCount >= requiredSubjectsCount : cmAgg.enteredCount > 0,
          gpa: cmAgg.gpa,
          totalObtained: cmAgg.totalObtained,
          rollNo: cm.roll_no || '9999',
        };
      })
      .filter((r) => r.hasMarks && r.isPassed)
      .sort(compareMeritCandidates);
    const rankIdx = studentObj && !hasFailed ? ranked.findIndex((r) => r.id === studentObj.id) : -1;
    const posLabel = hasFailed
      ? 'অনুত্তীর্ণ'
      : rankIdx >= 0
      ? formatBengaliOrdinal(rankIdx + 1, 'with_sthan')
      : 'উত্তীর্ণ';

    return {
      text: `🎓 ফলাফল রিপোর্ট কার্ড: ${defaultStudent.name_bn}\n• শ্রেণি: ${defaultStudent.class_name_bn}\n• রোল: ${defaultStudent.roll}\n• সেশন: ${sessionBn}\n• প্রাপ্ত জিপিএ: ${avgGpa} (${topGrade})\n• মেধা স্থান: ${posLabel}\n• মন্তব্য: ${hasFailed ? 'পরবর্তী পরীক্ষায় আরও মনোযোগী হওয়া প্রয়োজন।' : isMadrasa ? 'মাশাআল্লাহ, অত্যন্ত প্রশংসনীয় অগ্রগতি!' : 'অভিনন্দন, অত্যন্ত প্রশংসনীয় অগ্রগতি!'}`,
      type: 'result_card',
      data: {
        name: defaultStudent.name_bn,
        gpa: avgGpa,
        grade: topGrade,
        position: posLabel,
      },
    };
  }

  // 2. Fees / বকেয়া
  if (q === '2' || q.includes('fee') || q.includes('বকেয়া') || q.includes('টাকা') || q.includes('পেমেন্ট') || q.includes('bkash')) {
    const studentDue = studentObj
      ? invoices
          .filter(
            (inv) =>
              (inv.student_id === studentObj.student_id || inv.student_id === studentObj.id) &&
              inv.status !== 'Paid'
          )
          .reduce((sum, inv) => sum + (inv.due_amount ?? inv.total_amount ?? 0), 0)
      : 0;
    const dueBn = studentDue.toLocaleString('bn-BD');
    return {
      text:
        studentDue > 0
          ? `💳 ফি ও বকেয়া হিসাব বিবরণী: ${defaultStudent.name_bn}\n• শিক্ষার্থী রোল: ${defaultStudent.roll}\n• হিসাব মাস: ${currentMonthLabel}\n• সর্বমোট বকেয়া: ${dueBn} টাকা\n\nঘরে বসেই ফি পরিশোধের জন্য বাংলা কিউআর বা বিকাশ পেমেন্ট লিংক ব্যবহার করুন:`
          : `💳 ফি ও বকেয়া হিসাব বিবরণী: ${defaultStudent.name_bn}\n• শিক্ষার্থী রোল: ${defaultStudent.roll}\n• সর্বমোট বকেয়া: ০ টাকা (সকল ফি পরিশোধিত রয়েছে)।`,
      type: studentDue > 0 ? 'fee_card' : 'text',
      data:
        studentDue > 0
          ? {
              dueAmount: dueBn,
              month: currentMonthLabel,
              trxUrl: `https://${institutionDomain || 'payment.institution.edu.bd'}/pay/${defaultStudent.roll}`,
            }
          : undefined,
    };
  }

  // 3. Attendance / হাজিরা
  if (q === '3' || q.includes('attendance') || q.includes('হাজিরা') || q.includes('উপস্থিতি')) {
    const studentAtt = studentObj
      ? attendanceRecords.filter(
          (r) => r.person_id === studentObj.id || r.person_id === studentObj.student_id
        )
      : [];
    const presentDays = studentAtt.filter(
      (r) => r.status === 'present' || r.status === 'late' || r.status === 'Present' || r.status === 'Late'
    ).length;
    const absentDays = studentAtt.filter(
      (r) => r.status === 'absent' || r.status === 'Absent'
    ).length;
    const totalDays = studentAtt.length;
    const rateStr =
      totalDays > 0
        ? `${((presentDays / totalDays) * 100).toFixed(1)}%`
        : '০%';

    return {
      text:
        totalDays > 0
          ? `📅 ডিজিটাল হাজিরা বিবরণী: ${defaultStudent.name_bn}\n• মোট রেকর্ডকৃত কর্মদিবস: ${totalDays} দিন\n• উপস্থিত: ${presentDays} দিন\n• অনুপস্থিত: ${absentDays} দিন\n• উপস্থিতির হার: ${rateStr}`
          : `📅 ডিজিটাল হাজিরা বিবরণী: ${defaultStudent.name_bn}\n• এই শিক্ষার্থীর কোনো হাজিরা রেকর্ড এখনো ডাটাবেসে এন্ট্রি করা হয়নি।`,
      type: 'attendance_card',
      data: {
        presentDays,
        absentDays,
        rate: rateStr,
      },
    };
  }

  // 4. Routine / রুটিন
  if (q === '4' || q.includes('routine') || q.includes('রুটিন') || q.includes('ক্লাস')) {
    const classRoutines = studentObj
      ? routines
          .filter((r) => r.class_id === studentObj.class_id)
          .sort((a, b) => (a.period_no || 0) - (b.period_no || 0))
      : [];
    if (classRoutines.length === 0) {
      return {
        text: `📖 ক্লাস রুটিন (${defaultStudent.class_name_bn}):\nএই শ্রেণির ক্লাস রুটিন এখনো ডাটাবেসে নির্ধারণ করা হয়নি।`,
        type: 'text',
      };
    }
    const lines = classRoutines
      .slice(0, 8)
      .map(
        (r, idx) =>
          `${r.period_no || idx + 1}ম পিরিয়ড (${r.start_time || ''} - ${r.end_time || ''}): ${r.subject_name} (${r.teacher_name || 'শিক্ষক'})`
      )
      .join('\n');
    return {
      text: `📖 ক্লাস রুটিন (${defaultStudent.class_name_bn}):\n${lines}`,
      type: 'routine_card',
    };
  }

  // 5. Notice / নোটিশ
  if (q === '5' || q.includes('notice') || q.includes('নোটিশ') || (q.includes('ছুটি') && !q.includes('ছুটির আবেদন') && !q.includes('ছুটি চাই'))) {
    const publishedNotices = notices.filter((n) => n.is_published !== false).slice(0, 3);
    if (publishedNotices.length === 0) {
      return {
        text: `📢 প্রাতিষ্ঠানিক নোটিশ (${institutionNameBn}):\nবর্তমানে কোনো প্রকাশিত নোটিশ নেই।`,
        type: 'text',
      };
    }
    const noticeLines = publishedNotices
      .map((n, i) => `${i + 1}. ${n.title} (${n.publish_date || ''})`)
      .join('\n');
    return {
      text: `📢 সর্বশেষ প্রাতিষ্ঠানিক নোটিশ (${institutionNameBn}):\n${noticeLines}`,
      type: 'text',
    };
  }

  // 6. Leave / আবেদন
  if (q === '6' || q.includes('leave') || q.includes('ছুটির আবেদন') || q.includes('ছুটি চাই')) {
    return {
      text: `📝 [সিমুলেটর প্রিভিউ] ছুটির আবেদন খসড়া!\nশিক্ষার্থী: ${defaultStudent.name_bn} (রোল: ${defaultStudent.roll || '—'})\n\nএটি লাইভ চ্যাট সিমুলেটর প্রিভিউ। প্রকৃত হোয়াটসঅ্যাপ ওয়েবহুকের মাধ্যমে অভিভাবক বার্তা পাঠালে তা স্বয়ংক্রিয়ভাবে ${isMadrasa ? 'অধ্যক্ষ/মুহতামিমের' : 'অধ্যক্ষ/প্রধান শিক্ষকের'} অ্যাডমিন নোটিফিকেশন সেন্টারে পৌঁছে যাবে।`,
      type: 'text',
    };
  }

  // Default Fallback
  return {
    text: `দুঃখিত, আপনার বার্তাটি বুঝতে পারিনি।\n\nঅনুগ্রহ করে ১ থেকে ৬ পর্যন্ত নম্বর অথবা নির্দিষ্ট কমান্ড (RESULT, FEES, ATTENDANCE, ROUTINE, NOTICE, LEAVE) লিখে পাঠান।`,
    type: 'text',
  };
}
