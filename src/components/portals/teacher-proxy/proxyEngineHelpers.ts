import { Teacher, AcademicRoutine, AttendanceRecord, AcademicClass, AcademicSubject } from '../../../types';

export interface ProxyAssignment {
  id: string;
  institution_id?: string;
  day_of_week?: string;
  routine_id: string;
  period_number: number;
  period_time: string;
  class_name: string;
  subject_name: string;
  room_number: string;
  original_teacher_id: string;
  original_teacher_name: string;
  substitute_teacher_id: string;
  substitute_teacher_name: string;
  status: 'Assigned' | 'Notified' | 'Acknowledged';
  notified_via?: 'SMS' | 'WhatsApp' | 'In-App';
}

export interface VacantClassItem {
  routine_id: string;
  period_number: number;
  period_time: string;
  class_name: string;
  subject_name: string;
  room_number: string;
  original_teacher: Teacher;
}

export const DAY_BN_MAP: Record<string, string> = {
  Saturday: 'শনিবার',
  Sunday: 'রবিবার',
  Monday: 'সোমবার',
  Tuesday: 'মঙ্গলবার',
  Wednesday: 'বুধবার',
  Thursday: 'বৃহস্পতিবার',
};

export const getRealAbsentTeacherIds = (
  teachers: Teacher[],
  attendanceRecords: AttendanceRecord[],
  todayStr: string
): string[] => {
  const absentRecords = attendanceRecords.filter(
    (r) => r.date === todayStr && r.person_type === 'teacher' && (r.status === 'absent' || r.status === 'Absent')
  );
  return teachers
    .filter((t) => absentRecords.some((r) => r.person_id === t.id || r.person_id === t.teacher_id))
    .map((t) => t.id);
};

export const computeVacantClasses = (
  activeTenantAbsentTeachers: string[],
  teachers: Teacher[],
  routines: AcademicRoutine[],
  selectedDay: string,
  classes: AcademicClass[],
  subjects: AcademicSubject[]
): VacantClassItem[] => {
  const list: VacantClassItem[] = [];
  const targetBnDay = DAY_BN_MAP[selectedDay] || selectedDay;

  activeTenantAbsentTeachers.forEach((absentId) => {
    const teacherObj = teachers.find((t) => t.id === absentId);
    if (!teacherObj) return;

    const teacherRoutines = routines.filter(
      (r) =>
        (r.teacher_name === teacherObj.name_bn ||
          r.teacher_name === teacherObj.name_en ||
          (r as any).teacher_id === absentId ||
          (r as any).teacher_id === teacherObj.teacher_id) &&
        (r.day_of_week === selectedDay || r.day_of_week === targetBnDay || !(r as any).day_of_week)
    );

    teacherRoutines.forEach((r) => {
      const cls = classes.find((c) => c.id === r.class_id);
      const sub = subjects.find((s) => s.name_bn === r.subject_name || s.id === (r as any).subject_id);
      list.push({
        routine_id: r.id,
        period_number: r.period_no || (r as any).period_number || 1,
        period_time: `${r.start_time || 'সকাল ৯:০০'} - ${r.end_time || '৯:৪৫'}`,
        class_name: cls?.name_bn || classes[0]?.name_bn || 'প্রযোজ্য শ্রেণি',
        subject_name: r.subject_name || sub?.name_bn || 'পাঠ্য বিষয়',
        room_number: r.room_no || (r as any).room_number || '১০১',
        original_teacher: teacherObj,
      });
    });
  });

  return list;
};

export const checkTeacherBusyInPeriod = (
  teacherId: string,
  periodNum: number,
  teachers: Teacher[],
  routines: AcademicRoutine[],
  selectedDay: string,
  tenantAssignments: ProxyAssignment[]
): boolean => {
  const teacherObj = teachers.find((t) => t.id === teacherId);
  const targetBnDay = DAY_BN_MAP[selectedDay] || selectedDay;

  const hasOwnClass = routines.some(
    (r) =>
      (r.teacher_name === teacherObj?.name_bn ||
        r.teacher_name === teacherObj?.name_en ||
        (r as any).teacher_id === teacherId ||
        (r as any).teacher_id === teacherObj?.teacher_id) &&
      (r.period_no === periodNum || (r as any).period_number === periodNum) &&
      (r.day_of_week === selectedDay || r.day_of_week === targetBnDay || !(r as any).day_of_week)
  );
  const hasProxyClass = tenantAssignments.some(
    (a) => a.substitute_teacher_id === teacherId && a.period_number === periodNum
  );
  return hasOwnClass || hasProxyClass;
};

export const buildAutoAssignPlan = (
  vacantClasses: VacantClassItem[],
  teachers: Teacher[],
  activeTenantAbsentTeachers: string[],
  proxyWorkload: { [teacherId: string]: number },
  currentInstId: string,
  selectedDay: string,
  isTeacherBusyInPeriod: (teacherId: string, periodNum: number) => boolean
): { newAssignments: ProxyAssignment[]; updatedWorkload: { [teacherId: string]: number } } => {
  const newAssignments: ProxyAssignment[] = [];
  const updatedWorkload = { ...proxyWorkload };

  vacantClasses.forEach((vacant, idx) => {
    const eligible = teachers.filter(
      (t) =>
        t.status !== 'inactive' &&
        t.status !== 'resigned' &&
        !activeTenantAbsentTeachers.includes(t.id) &&
        !isTeacherBusyInPeriod(t.id, vacant.period_number) &&
        !newAssignments.some((a) => a.substitute_teacher_id === t.id && a.period_number === vacant.period_number)
    );

    if (eligible.length > 0) {
      const sorted = [...eligible].sort((a, b) => {
        const aDeptMatch = a.department === vacant.original_teacher.department ? -1 : 1;
        const bDeptMatch = b.department === vacant.original_teacher.department ? -1 : 1;
        if (aDeptMatch !== bDeptMatch) return aDeptMatch - bDeptMatch;

        const aCount = updatedWorkload[a.id] || 0;
        const bCount = updatedWorkload[b.id] || 0;
        return aCount - bCount;
      });

      const bestTeacher = sorted[0];
      updatedWorkload[bestTeacher.id] = (updatedWorkload[bestTeacher.id] || 0) + 1;

      newAssignments.push({
        id: `prx-${Date.now()}-${idx}-${vacant.routine_id}`,
        institution_id: currentInstId,
        day_of_week: selectedDay,
        routine_id: vacant.routine_id,
        period_number: vacant.period_number,
        period_time: vacant.period_time,
        class_name: vacant.class_name,
        subject_name: vacant.subject_name,
        room_number: vacant.room_number,
        original_teacher_id: vacant.original_teacher.id,
        original_teacher_name: vacant.original_teacher.name_bn,
        substitute_teacher_id: bestTeacher.id,
        substitute_teacher_name: bestTeacher.name_bn,
        status: 'Assigned',
        notified_via: 'SMS',
      });
    }
  });

  return { newAssignments, updatedWorkload };
};
