import { ExamMarkItem, Student, StudentResultSummary } from '../../../types';
import {
  compareMeritCandidates,
  doesMarkMatchStudent,
  evaluateStudentMarksAggregate,
} from '../../../utils/examGradingEngine';

export function computeResultSummaries(
  examMarks: ExamMarkItem[],
  students: Student[],
  manualResultSummaries: StudentResultSummary[],
  subjects?: any[]
): StudentResultSummary[] {
  const groupedByExamClass = new Map<
    string,
    Array<{
      instId: string;
      examId: string;
      classId: string;
      studentKey: string;
      rollNo: string;
      marks: ExamMarkItem[];
    }>
  >();

  const studentMapByKey = new Map<
    string,
    { instId: string; examId: string; classId: string; studentKey: string; rollNo: string; marks: ExamMarkItem[] }
  >();

  examMarks.forEach((m) => {
    if (!m || !m.exam_id) return;
    const instId = m.institution_id || 'inst-001';
    const matchedStudent = students.find(
      (s) => (s.institution_id || 'inst-001') === instId && doesMarkMatchStudent(m, s)
    );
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

  groupedByExamClass.forEach((entries) => {
    const evaluated = entries.map((entry) => {
      const agg = evaluateStudentMarksAggregate({
        marks: entry.marks,
        subjects,
        isMadrasa: false,
      });

      return {
        ...entry,
        totalObtained: agg.totalObtained,
        totalMax: agg.totalFull,
        passed: agg.isPassed,
        gpa: agg.gpa,
        grade: agg.letter,
      };
    });

    evaluated.sort((a, b) =>
      compareMeritCandidates(
        { isPassed: a.passed, gpa: a.gpa, totalObtained: a.totalObtained, rollNo: a.rollNo },
        { isPassed: b.passed, gpa: b.gpa, totalObtained: b.totalObtained, rollNo: b.rollNo }
      )
    );

    let passedRank = 0;
    evaluated.forEach((ev) => {
      if (ev.passed) passedRank += 1;
      const matchedStudent = students.find(
        (s) => (s.institution_id || 'inst-001') === ev.instId && (s.id === ev.studentKey || s.student_id === ev.studentKey)
      );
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
