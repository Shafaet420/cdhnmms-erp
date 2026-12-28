import { Exam, ExamMarkItem, Student, StudentResultSummary } from '../../../types';
import {
  compareMeritCandidates,
  doesMarkMatchStudent,
  evaluateStudentMarksAggregate,
} from '../../../utils/examGradingEngine';

export function computeResultSummaries(
  examMarks: ExamMarkItem[],
  students: Student[],
  manualResultSummaries: StudentResultSummary[],
  subjects?: any[],
  isMadrasa = false,
  exams?: Exam[]
): StudentResultSummary[] {
  // Pre-index students per tenant by both primary id and student_id code for O(1) lookup
  const studentByInstKey = new Map<string, Student>();
  const studentsByInst = new Map<string, Student[]>();
  (students || []).forEach((s) => {
    if (!s) return;
    const inst = s.institution_id || 'inst-001';
    if (s.id) studentByInstKey.set(`${inst}::${s.id}`, s);
    if (s.student_id) studentByInstKey.set(`${inst}::${s.student_id}`, s);
    const list = studentsByInst.get(inst);
    if (list) list.push(s);
    else studentsByInst.set(inst, [s]);
  });

  const resolveStudentForMark = (instId: string, m: ExamMarkItem): Student | undefined => {
    const recId = (m as any).student_record_id || (m as any).alt_student_id;
    if (recId) {
      const hit = studentByInstKey.get(`${instId}::${recId}`);
      if (hit) return hit;
    }
    if (m.student_id) {
      const hit = studentByInstKey.get(`${instId}::${m.student_id}`);
      if (hit) return hit;
    }
    const instStudents = studentsByInst.get(instId) || [];
    return instStudents.find((s) => doesMarkMatchStudent(m, s));
  };

  const groupedByExamClass = new Map<
    string,
    Array<{
      instId: string;
      examId: string;
      classId: string;
      studentKey: string;
      matchedStudent?: Student;
      rollNo: string;
      marks: ExamMarkItem[];
    }>
  >();

  const studentMapByKey = new Map<
    string,
    {
      instId: string;
      examId: string;
      classId: string;
      studentKey: string;
      matchedStudent?: Student;
      rollNo: string;
      marks: ExamMarkItem[];
    }
  >();

  examMarks.forEach((m) => {
    if (!m || !m.exam_id) return;
    const instId = m.institution_id || 'inst-001';
    const matchedStudent = resolveStudentForMark(instId, m);
    const canonicalStudentId = matchedStudent?.id || m.student_id;
    const resolvedClassId = m.class_id || matchedStudent?.class_id || 'unknown';
    const resolvedRoll = matchedStudent?.roll_no || m.roll_no || '9999';
    if (!canonicalStudentId) return;

    const bucketKey = `${instId}::${m.exam_id}::${resolvedClassId}::${canonicalStudentId}`;
    const existing = studentMapByKey.get(bucketKey);
    if (existing) {
      const subIdx = existing.marks.findIndex((item) => item.subject_id === m.subject_id);
      if (subIdx >= 0) {
        existing.marks[subIdx] = m;
      } else {
        existing.marks.push(m);
      }
    } else {
      studentMapByKey.set(bucketKey, {
        instId,
        examId: m.exam_id,
        classId: resolvedClassId,
        studentKey: canonicalStudentId,
        matchedStudent,
        rollNo: resolvedRoll,
        marks: [m],
      });
    }
  });

  studentMapByKey.forEach((entry) => {
    const groupKey = `${entry.instId}::${entry.examId}::${entry.classId}`;
    const arr = groupedByExamClass.get(groupKey);
    if (arr) {
      arr.push(entry);
    } else {
      groupedByExamClass.set(groupKey, [entry]);
    }
  });

  const computed: Array<StudentResultSummary & { institution_id?: string }> = [];
  const computedKeys = new Set<string>();

  const subjectById = new Map<string, any>();
  (subjects || []).forEach((sub: any) => {
    if (sub?.id) subjectById.set(String(sub.id), sub);
  });
  const hasExamMetadata = Array.isArray(exams) && exams.length > 0;
  const lockedOrPublishedExamIds = new Set<string>();
  (exams || []).forEach((ex: any) => {
    if (ex?.status === 'Marks Locked' || ex?.status === 'Published' || ex?.approved_by_principal) {
      if (ex?.id) lockedOrPublishedExamIds.add(String(ex.id));
    }
  });

  groupedByExamClass.forEach((entries) => {
    const sampleClassId = entries[0]?.classId || '';
    const classRequiredSubjects = (subjects || []).filter(
      (sub: any) => !sub?.class_id || sub.class_id === 'all' || String(sub.class_id) === sampleClassId
    );
    const requiredSubjectsCount = classRequiredSubjects.length;
    const requiredSubjectIds = new Set(classRequiredSubjects.map((sub: any) => String(sub?.id || '')));

    const evaluated = entries.map((entry) => {
      const includeArchived = !hasExamMetadata || lockedOrPublishedExamIds.has(String(entry.examId));
      const scopedEntryMarks =
        subjectById.size > 0
          ? entry.marks.filter((m) => {
              const subId = String(m?.subject_id || '');
              const meta = subId ? subjectById.get(subId) : undefined;
              if (
                meta &&
                meta.class_id &&
                meta.class_id !== 'all' &&
                sampleClassId &&
                sampleClassId !== 'unknown' &&
                String(meta.class_id) !== sampleClassId
              ) {
                return false;
              }
              if (!meta && !includeArchived) {
                return false;
              }
              return true;
            })
          : entry.marks;

      const agg = evaluateStudentMarksAggregate({
        marks: scopedEntryMarks,
        subjects,
        isMadrasa,
      });
      const requiredEnteredCount = scopedEntryMarks.filter((m) =>
        requiredSubjectIds.has(String(m?.subject_id || ''))
      ).length;
      const isFullyEvaluated =
        requiredSubjectsCount > 0 ? requiredEnteredCount >= requiredSubjectsCount : agg.enteredCount > 0;

      return {
        ...entry,
        totalObtained: agg.totalObtained,
        totalMax: agg.totalFull,
        passed: agg.isPassed,
        hasMarks: agg.enteredCount > 0,
        isFullyEvaluated,
        gpa: agg.gpa,
        grade: agg.letter,
      };
    });

    evaluated.sort((a, b) =>
      compareMeritCandidates(
        {
          isPassed: a.passed,
          hasMarks: a.hasMarks,
          isFullyEvaluated: a.isFullyEvaluated,
          gpa: a.gpa,
          totalObtained: a.totalObtained,
          rollNo: a.rollNo,
        },
        {
          isPassed: b.passed,
          hasMarks: b.hasMarks,
          isFullyEvaluated: b.isFullyEvaluated,
          gpa: b.gpa,
          totalObtained: b.totalObtained,
          rollNo: b.rollNo,
        }
      )
    );

    let passedRank = 0;
    evaluated.forEach((ev) => {
      if (ev.passed) passedRank += 1;
      const matchedStudent =
        ev.matchedStudent || studentByInstKey.get(`${ev.instId}::${ev.studentKey}`);
      const summary: StudentResultSummary & { institution_id?: string } = {
        id: `res-${ev.examId}-${ev.studentKey}`,
        institution_id: ev.instId,
        exam_id: ev.examId,
        student_id: matchedStudent?.student_id || ev.studentKey,
        class_id: ev.classId,
        total_obtained: ev.totalObtained,
        total_max: ev.totalMax,
        gpa: ev.gpa,
        grade: ev.grade,
        merit_position: ev.passed ? passedRank : 0,
        passed: ev.passed,
        remarks: ev.passed
          ? ev.gpa >= 5.0
            ? 'অসাধারণ ও কৃতিত্বপূর্ণ ফলাফল'
            : ev.gpa >= 4.0
            ? 'উত্তম ও প্রশংসনীয় ফলাফল'
            : 'সন্তোষজনক ফলাফল'
          : 'আরও মনোযোগ ও অনুশীলন প্রয়োজন',
      };
      computed.push(summary);
      computedKeys.add(`${ev.instId}::${ev.examId}::${summary.student_id}`);
      if (matchedStudent?.id) {
        computedKeys.add(`${ev.instId}::${ev.examId}::${matchedStudent.id}`);
      }
    });
  });

  manualResultSummaries.forEach((m) => {
    const mInst = (m as any).institution_id || 'inst-001';
    if (!computedKeys.has(`${mInst}::${m.exam_id}::${m.student_id}`)) {
      computed.push(m);
    }
  });

  return computed;
}
