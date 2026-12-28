import {
  Student,
  Guardian,
  Teacher,
  Staff,
  AcademicDepartment,
  AcademicClass,
  AcademicSubject,
  AcademicRoutine,
  AdmissionApplication,
  AttendanceRecord,
  Exam,
  ExamMarkItem,
  StudentResultSummary,
  WorkflowState,
  DailyDiaryItem,
  ExamSeatingPlan,
  StudentPerformance,
} from '../../types';

export interface AcademicPeopleModuleType {
  students: Student[];
  allStudents: Student[];
  guardians: Guardian[];
  teachers: Teacher[];
  allTeachers: Teacher[];
  staffList: Staff[];
  allStaff: Staff[];
  addStudent: (data: any) => Promise<any> | any;
  updateStudent: (id: string, updated: any) => Promise<boolean> | boolean;
  issueStudentTC: (
    id: string,
    payload: { reason: string; unpaidDueAmount: number; acknowledgedDues: boolean }
  ) => Promise<boolean>;
  deleteStudent: (id: string, reason?: string) => Promise<boolean> | boolean;
  addTeacher: (data: any) => Promise<Teacher | null> | Teacher | null;
  updateTeacher: (id: string, updated: any) => Promise<boolean> | boolean;
  deleteTeacher: (id: string, reason?: string) => Promise<boolean> | boolean;
  addStaff: (data: any) => Promise<Staff | null> | Staff | null;
  updateStaff: (id: string, updated: any) => Promise<boolean> | boolean;
  deleteStaff: (id: string, reason?: string) => Promise<boolean> | boolean;
}

export interface AcademicCurriculumModuleType {
  departments: AcademicDepartment[];
  classes: AcademicClass[];
  subjects: AcademicSubject[];
  routines: AcademicRoutine[];
  addDepartment: (data: any) => any;
  updateDepartment: (id: string, updated: any) => void;
  deleteDepartment: (id: string) => void;
  addClass: (data: any) => any;
  updateClass: (id: string, updated: any) => void;
  deleteClass: (id: string) => void;
  addSubject: (data: any) => any;
  updateSubject: (id: string, updated: any) => void;
  deleteSubject: (id: string) => void;
  addRoutine: (data: any) => any;
  updateRoutine: (id: string, updated: any) => void;
  deleteRoutine: (id: string) => void;
  copyDayRoutine: (classId: string, fromDay: string, toDays: string[]) => void;
  clearClassRoutine: (classId: string, day?: string) => void;
  generateDefaultRoutineForClass: (classId: string) => void;
}

export interface AcademicOperationsModuleType {
  admissions: AdmissionApplication[];
  attendanceRecords: AttendanceRecord[];
  dailyDiaries: DailyDiaryItem[];
  studentPerformances: StudentPerformance[];
  submitAdmission: (data: any) => Promise<any> | any;
  updateAdmissionWorkflow: (
    id: string,
    status: WorkflowState,
    reviewNotes?: string,
    options?: {
      uploaded_documents?: { name: string; url: string }[];
      official_admission_fee?: number;
      admission_payment_status?: 'Paid' | 'Unpaid';
      section_id?: string;
    }
  ) => Promise<any> | void;
  deleteAdmission: (id: string) => Promise<boolean>;
  markAttendance: (data: any, options?: { backdate_override?: boolean; override_reason?: string }) => Promise<any> | void;
  recordAttendance: (data: any, options?: { backdate_override?: boolean; override_reason?: string }) => Promise<any> | void;
  recordAttendanceBatch: (
    date: string,
    records: any[],
    options?: { backdate_override?: boolean; override_reason?: string }
  ) => Promise<any> | void;
  bulkMarkAttendance: (
    classId: string,
    date: string,
    status: any,
    options?: { backdate_override?: boolean; override_reason?: string }
  ) => Promise<any> | void;
  fetchMonthlyAttendance: (month: string) => Promise<AttendanceRecord[] | null>;
  addDailyDiary: (entry: Omit<DailyDiaryItem, 'id'>) => DailyDiaryItem;
  updateDailyDiary: (id: string, updated: Partial<DailyDiaryItem>) => void;
  deleteDailyDiary: (id: string) => void;
  toggleDiaryHomeworkStatus: (id: string, is_completed: boolean, studentId?: string) => void;
  signDiaryAsGuardian: (id: string, remarks?: string, studentId?: string) => void;
  batchSignDiary: (classId: string, date: string, remarks?: string, studentId?: string) => void;
  addStudentPerformance: (data: Omit<StudentPerformance, 'id' | 'created_at'>) => StudentPerformance;
  updateStudentPerformance: (id: string, updated: Partial<StudentPerformance>) => void;
  deleteStudentPerformance: (id: string) => void;
  likeStudentPerformance: (id: string) => void;
}

export interface AcademicExamPromotionModuleType {
  exams: Exam[];
  examMarks: ExamMarkItem[];
  marksheets: ExamMarkItem[];
  resultSummaries: StudentResultSummary[];
  seatingPlans: ExamSeatingPlan[];
  examRemarks: Record<string, string>;
  getExamRemark: (examId: string, studentId: string, altStudentId?: string) => string;
  saveExamRemark: (
    examId: string,
    studentId: string,
    remark: string,
    altStudentId?: string
  ) => Promise<boolean> | void;
  saveExamRemarksBatch: (
    examId: string,
    entries: Array<{ studentId: string; altStudentId?: string; remark: string }>
  ) => Promise<boolean> | void;
  saveMarks: (
    data: any,
    options?: { silentToast?: boolean }
  ) => Promise<{ success: boolean; synced: boolean; count: number; error?: string }>;
  deleteMarks: (
    targets: Array<{
      institution_id?: string;
      exam_id: string;
      subject_id: string;
      student_id: string;
      student_record_id?: string;
      class_id?: string;
      subject_name?: string;
    }>,
    options?: { silentToast?: boolean }
  ) => Promise<{ success: boolean; synced: boolean; count: number; error?: string }>;
  addExam: (data: Omit<Exam, 'id'>) => Promise<Exam | null> | Exam;
  updateExam: (id: string, updated: Partial<Exam>) => Promise<boolean> | void;
  deleteExam: (id: string) => Promise<boolean> | void;
  syncExamsForSemesterMode: (mode: '2-semester' | '3-semester' | '4-semester', sessionYear?: string) => Exam[];
  lockExamResults: (id: string) => Promise<boolean> | void;
  unlockExamResults: (id: string, unlockReason?: string) => Promise<boolean> | void;
  approveAndPublishResults: (id: string) => Promise<boolean> | void;
  updateMarksheetRecord: (record: any) => Promise<boolean> | void;
  generateSeatingPlan: (
    examId: string,
    rooms: Array<{ room_no: string; benches: number; per_bench: number; teacher_id?: string; teacher_name?: string }>,
    classIds: string[]
  ) => ExamSeatingPlan[];
  deleteSeatingPlan: (id: string) => void;
  addSeatingPlan: (plan: ExamSeatingPlan) => void;
  promoteStudentsBatch: (
    promotions: Array<{
      student_id: string;
      target_class_id: string;
      new_roll_no: string;
      target_session: string;
      status: 'promoted' | 'retained' | 'conditional';
      merit_position?: number;
      total_marks?: number;
      gpa?: number;
      basis: '4-semester-cumulative' | 'final-exam-only';
    }>
  ) => Promise<boolean | void>;
}

export type AcademicContextType = AcademicPeopleModuleType &
  AcademicCurriculumModuleType &
  AcademicOperationsModuleType &
  AcademicExamPromotionModuleType;
