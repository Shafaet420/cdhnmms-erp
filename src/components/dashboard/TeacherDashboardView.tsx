import React, { useMemo, useState } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import {
  MADRASA_INSTITUTION_CATEGORIES,
  doesRoutineMatchTeacher,
  getAuthorizedTeachersForViewer,
  isTeacherPortalAdminViewer,
  resolveActiveTeacher,
} from '../portals/teacher-portal/teacherPortalHelpers';
import {
  CalendarCheck2,
  BookOpen,
  Sparkles,
  Clock,
  ArrowRight,
  CheckCircle2,
  FileText,
  ChevronRight,
  Plus,
  X,
  Send,
  MessageSquare,
  ArrowUpRight,
  ShieldAlert,
} from 'lucide-react';

export const TeacherDashboardView: React.FC = () => {
  const { setCurrentView, navigateToTeacherTab, currentUserDetails, currentUserRole, currentUserRoles = [], showToast, institution } = useERP();
  const {
    students: rawStudents = [],
    teachers: rawTeachers = [],
    classes: rawClasses = [],
    subjects: rawSubjects = [],
    routines: rawRoutines = [],
    dailyDiaries: rawDailyDiaries = [],
    attendanceRecords: rawAttendanceRecords = [],
    addDailyDiary,
  } = useAcademic();

  const activeInstId = institution?.id || 'inst-001';
  const isMadrasa = !institution?.category || MADRASA_INSTITUTION_CATEGORIES.has(institution.category);

  const [isQuickDiaryOpen, setIsQuickDiaryOpen] = useState(false);
  const [selectedClassForDiary, setSelectedClassForDiary] = useState<any>(null);
  const [diaryClassId, setDiaryClassId] = useState('');
  const [diarySubject, setDiarySubject] = useState('');
  const [diaryClasswork, setDiaryClasswork] = useState('');
  const [diaryHomework, setDiaryHomework] = useState('');
  const [diaryPageRef, setDiaryPageRef] = useState('');

  const isAdminViewer = useMemo(
    () => isTeacherPortalAdminViewer(currentUserRole, currentUserDetails, currentUserRoles),
    [currentUserRole, currentUserDetails, currentUserRoles]
  );

  const authorizedTeachers = useMemo(
    () =>
      getAuthorizedTeachersForViewer(
        rawTeachers,
        activeInstId,
        currentUserRole,
        currentUserDetails,
        currentUserRoles
      ),
    [rawTeachers, activeInstId, currentUserRole, currentUserDetails, currentUserRoles]
  );

  const currentTeacher = useMemo(
    () => resolveActiveTeacher(authorizedTeachers, undefined, isAdminViewer),
    [authorizedTeachers, isAdminViewer]
  );

  const students = useMemo(
    () => rawStudents.filter((s) => !s.institution_id || s.institution_id === activeInstId),
    [rawStudents, activeInstId]
  );
  const classes = useMemo(
    () => rawClasses.filter((c) => !c.institution_id || c.institution_id === activeInstId),
    [rawClasses, activeInstId]
  );
  const subjects = useMemo(
    () => rawSubjects.filter((s) => !s.institution_id || s.institution_id === activeInstId),
    [rawSubjects, activeInstId]
  );
  const routines = useMemo(
    () => rawRoutines.filter((r) => !r.institution_id || r.institution_id === activeInstId),
    [rawRoutines, activeInstId]
  );
  const dailyDiaries = useMemo(
    () => rawDailyDiaries.filter((d) => !d.institution_id || d.institution_id === activeInstId),
    [rawDailyDiaries, activeInstId]
  );
  const attendanceRecords = useMemo(
    () => rawAttendanceRecords.filter((a) => !a.institution_id || a.institution_id === activeInstId),
    [rawAttendanceRecords, activeInstId]
  );

  const todayStr = new Date().toISOString().split('T')[0];
  const enDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const bnDays = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  const dayIdx = new Date().getDay();
  const todayEnDay = enDays[dayIdx];
  const todayBnDay = bnDays[dayIdx];

  // Teacher's assigned routines (exact ID or exact name, strictly within institution)
  const teacherRoutines = useMemo(
    () => (currentTeacher ? routines.filter((r) => doesRoutineMatchTeacher(r, currentTeacher)) : []),
    [routines, currentTeacher]
  );

  const todayClasses = useMemo(
    () =>
      teacherRoutines
        .filter((r) => !r.day_of_week || r.day_of_week === todayEnDay || r.day_of_week === todayBnDay)
        .sort((a, b) => (Number(a.period_no) || 0) - (Number(b.period_no) || 0)),
    [teacherRoutines, todayEnDay, todayBnDay]
  );

  // Today's attendance submissions for this teacher or their assigned classes
  const teacherClassIds = new Set(teacherRoutines.map((r) => r.class_id).filter(Boolean));
  const teacherStudentIds = new Set(
    students
      .filter((s) => teacherClassIds.size === 0 || teacherClassIds.has(s.class_id))
      .flatMap((s) => [s.id, s.student_id].filter(Boolean))
  );
  const myTodayAttendance = attendanceRecords.filter(
    (a) =>
      a.date === todayStr &&
      (a.person_id === currentTeacher?.id ||
        a.person_id === currentTeacher?.teacher_id ||
        teacherClassIds.has((a as any).class_id) ||
        teacherStudentIds.has(a.person_id))
  );

  // Today's & latest diary entries with live student homework completion metrics
  const activeStudents = students.filter((s) => s.status !== 'transferred');
  const todayMyDiaries = dailyDiaries.filter(
    (d) =>
      d.date === todayStr &&
      Boolean(currentTeacher) &&
      (d.teacher_name === currentTeacher?.name_bn || d.teacher_name === currentTeacher?.name_en)
  );
  const trackedDiaries = (
    todayMyDiaries.length > 0
      ? todayMyDiaries
      : dailyDiaries.filter(
          (d) =>
            (Boolean(currentTeacher) &&
              (d.teacher_name === currentTeacher?.name_bn ||
                d.teacher_name === currentTeacher?.name_en)) ||
            teacherClassIds.has(d.class_id)
        )
  ).slice(0, 6);

  const diaryCompletionSummary = trackedDiaries.map((diary) => {
    const classStds = activeStudents.filter((s) => s.class_id === diary.class_id);
    const byStudent = diary.completed_by_students || {};
    const signedBy = diary.signed_by_guardians || {};
    const completedList = classStds.filter((st) =>
      Boolean(byStudent[st.student_id]?.is_completed || byStudent[st.id]?.is_completed)
    );
    const signedCount = classStds.filter((st) =>
      Boolean(signedBy[st.student_id]?.guardian_signed || signedBy[st.id]?.guardian_signed)
    ).length;
    const percent =
      classStds.length > 0 ? Math.round((completedList.length / classStds.length) * 100) : 0;
    const clsName = classes.find((c) => c.id === diary.class_id)?.name_bn || 'শ্রেণি';
    return {
      diary,
      clsName,
      totalStudents: classStds.length,
      completedList,
      signedCount,
      percent,
    };
  });

  const overallHomeworkPercent =
    diaryCompletionSummary.length > 0
      ? Math.round(
          diaryCompletionSummary.reduce((sum, item) => sum + item.percent, 0) /
            diaryCompletionSummary.length
        )
      : 0;

  const handleOpenDiaryModal = (clsItem?: any) => {
    const fallbackClassId = clsItem?.class_id || todayClasses[0]?.class_id || classes[0]?.id || '';
    setSelectedClassForDiary(clsItem || todayClasses[0] || null);
    setDiaryClassId(fallbackClassId);
    setDiarySubject(clsItem?.subject_name || subjects[0]?.name_bn || (isMadrasa ? 'কুরআনুল কারীম ও তাজবীদ' : 'সাধারণ বিষয়'));
    setDiaryClasswork('');
    setDiaryHomework('');
    setDiaryPageRef('');
    setIsQuickDiaryOpen(true);
  };

  const handleSubmitQuickDiary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!diarySubject.trim() || !diaryClasswork.trim() || !diaryHomework.trim()) {
      showToast('অনুগ্রহ করে বিষয়, ক্লাসের পাঠ এবং বাড়ির কাজ সবগুলো উল্লেখ করুন।', 'warning');
      return;
    }

    const resolvedClassId = diaryClassId || selectedClassForDiary?.class_id || classes[0]?.id || '';
    if (!resolvedClassId) {
      showToast('অনুগ্রহ করে শ্রেণি নির্বাচন করুন।', 'warning');
      return;
    }

    addDailyDiary({
      institution_id: activeInstId,
      class_id: resolvedClassId,
      date: todayStr,
      day_of_week: todayBnDay,
      subject_name: diarySubject.trim(),
      teacher_name: currentTeacher?.name_bn || currentUserDetails?.name || 'নির্ধারিত শিক্ষক',
      classwork: diaryClasswork.trim(),
      homework: diaryHomework.trim(),
      reference_page: diaryPageRef.trim(),
      is_completed: false,
    });
    setIsQuickDiaryOpen(false);
  };

  if (!currentTeacher) {
    return (
      <div className="max-w-xl mx-auto my-10 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 text-center shadow-sm space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto border border-amber-200 dark:border-amber-800/60">
          <ShieldAlert size={28} />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          শিক্ষক প্রোফাইল সংযুক্ত পাওয়া যায়নি
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          আপনার বর্তমান লগইন অ্যাকাউন্টের সাথে এই প্রতিষ্ঠানের কোনো শিক্ষক প্রোফাইল লিংক করা নেই। সঠিক শিক্ষক আইডি বা মোবাইল নম্বর যুক্ত করতে প্রতিষ্ঠান অফিসের সাথে যোগাযোগ করুন।
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. TEACHER METRICS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setCurrentView('teacher_portal')}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />
          </div>
          <div className="mt-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">আজকের নির্ধারিত পিরিয়ড</div>
            <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5">
              {todayClasses.length} টি ক্লাস
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-medium">
              রুটিন অনুযায়ী আজকের পাঠদান
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
              {currentTeacher?.department || 'নির্ধারিত তথ্য নেই'} · শিক্ষক আইডি: {currentTeacher?.teacher_id || 'N/A'}
            </div>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('attendance')}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
          </div>
          <div className="mt-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">আজকের ডিজিটাল হাজিরা</div>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums tracking-tight mt-0.5">
              {myTodayAttendance.length > 0 ? 'দাখিলকৃত' : 'হাজিরা বাকি'}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-medium">
              ১-ক্লিকে শিক্ষার্থীদের হাজিরা নিন
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
              তাৎক্ষণিক পোর্টাল ও ডিভাইস নোটিফিকেশন
            </div>
          </div>
        </div>

        <div
          onClick={() => handleOpenDiaryModal()}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-amber-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors" />
          </div>
          <div className="mt-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">দৈনিক ডাইরি ও বাড়ির কাজ</div>
            <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5">
              {todayMyDiaries.length > 0 ? `${todayMyDiaries.length} টি এন্ট্রি` : '+ ডাইরি লিখুন'}
            </div>
            <div className="text-xs text-amber-600 dark:text-amber-400 mt-1 font-medium">
              গড় হোমওয়ার্ক সম্পন্ন: {overallHomeworkPercent}%
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
              ক্লাসের পড়া ও হোমওয়ার্ক নোট
            </div>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('messaging')}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-purple-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors" />
          </div>
          <div className="mt-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">অভিভাবক বার্তা ও চ্যাট</div>
            <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5">
              সরাসরি মেসেজিং
            </div>
            <div className="text-xs text-purple-600 dark:text-purple-400 mt-1 font-medium">
              অভিভাবকদের সাথে দ্বিমুখী যোগাযোগ
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
              পড়াশোনা ও ছুটি সংক্রান্ত আলোচনা
            </div>
          </div>
        </div>
      </div>

      {/* 2. TODAY'S CLASS SCHEDULE & DIRECT ACTIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-emerald-600" />
                  <span>আজকের ক্লাস রুটিন ও পাঠদান সময়সূচি</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  আপনার নির্ধারিত শ্রেণি ও বিষয়ের তালিকা
                </p>
              </div>
              <button
                onClick={() => setCurrentView('teacher_portal')}
                className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>শিক্ষক পোর্টাল</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 mt-4">
              {todayClasses.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                  আজকের জন্য কোনো ক্লাস নির্ধারিত নেই।
                </div>
              ) : (
                todayClasses.map((item, idx) => {
                  const matchedClass = classes.find((c) => c.id === item.class_id);
                  return (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-emerald-400 transition-all"
                    >
                      <div className="flex items-start sm:items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 flex flex-col items-center justify-center font-bold text-xs shrink-0 tabular-nums">
                          <span>পিরিয়ড</span>
                          <span>{item.period_no || idx + 1}</span>
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                            {item.subject_name || subjects[0]?.name_bn || (isMadrasa ? 'কুরআনুল কারীম ও হিফজ' : 'পাঠ্য বিষয়')}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {matchedClass?.name_bn || classes[0]?.name_bn || 'প্রযোজ্য শ্রেণি'} · কক্ষ: {item.room_no || '১০১'} · সময়: {item.start_time || '০৯:০০'} - {item.end_time || '০৯:৪৫'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => setCurrentView('attendance')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                        >
                          <CalendarCheck2 className="w-3.5 h-3.5" />
                          <span>হাজিরা নিন</span>
                        </button>
                        <button
                          onClick={() => handleOpenDiaryModal(item)}
                          className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>ডাইরি লিখুন</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Quick Tools & Pedagogical Shortcuts */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Sparkles className="w-4 h-4 text-purple-600" />
              <span>শিক্ষকের বিশেষ টুলস হাব</span>
            </h2>

            <div className="space-y-2.5 mt-3">
              <button
                onClick={() => setCurrentView('messaging')}
                className="w-full text-left p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 hover:border-emerald-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                    <span>অভিভাবক বার্তা ও চ্যাট হাব</span>
                  </div>
                  <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400 mt-0.5">
                    শিক্ষার্থীদের অভিভাবকদের সাথে সরাসরি যোগাযোগ
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-600 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('student_performance')}
                className="w-full text-left p-3 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/40 hover:border-purple-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-purple-900 dark:text-purple-300">
                    শিক্ষার্থী পারফরম্যান্স আপলোড
                  </div>
                  <div className="text-[11px] text-purple-700/80 dark:text-purple-400 mt-0.5">
                    {isMadrasa ? 'ক্বিরাত, বক্তৃতা বা হস্তলিপির ছবি/ভিডিও' : 'বিতর্ক, বক্তৃতা বা হস্তলিপির ছবি/ভিডিও'}
                  </div>
                </div>
                <Plus className="w-4 h-4 text-purple-600 group-hover:scale-125 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('ai_question_generator')}
                className="w-full text-left p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/40 hover:border-indigo-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-indigo-900 dark:text-indigo-300">
                    AI প্রশ্নপত্র জেনারেটর
                  </div>
                  <div className="text-[11px] text-indigo-700/80 dark:text-indigo-400 mt-0.5">
                    {isMadrasa ? 'সৃজনশীল, বহুনির্বাচনী ও তাহফিজ প্রশ্ন তৈরি' : 'সৃজনশীল, বহুনির্বাচনী ও সংক্ষিপ্ত প্রশ্ন তৈরি'}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-indigo-600 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('exams')}
                className="w-full text-left p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/40 hover:border-rose-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-rose-900 dark:text-rose-300">
                    পরীক্ষার নম্বর এন্ট্রি
                  </div>
                  <div className="text-[11px] text-rose-700/80 dark:text-rose-400 mt-0.5">
                    লিখিত, মৌখিক ও প্র্যাকটিক্যাল নম্বর এন্ট্রি
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-rose-600 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3. LIVE HOMEWORK COMPLETION TRACKER (REAL-TIME STUDENT SYNC) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>শিক্ষার্থীদের হোমওয়ার্ক সম্পন্নকরণ লাইভ ট্র্যাকার</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              শিক্ষার্থীরা পোর্টালে &apos;পড়া শেষ (✓)&apos; করলে সাথে সাথে এখানে পার্সেন্টেজ (%) ও তালিকা আপডেট হয়
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-extrabold">
              গড় সম্পন্ন: {overallHomeworkPercent}%
            </span>
            <button
              type="button"
              onClick={() => navigateToTeacherTab('diary')}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer"
            >
              <span>পূর্ণ ডাইরি</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {diaryCompletionSummary.length === 0 ? (
          <div className="py-8 text-center text-slate-400">
            <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-xs font-medium">কোনো ডাইরি পাওয়া যায়নি। নতুন ডাইরি যোগ করলে এখানে লাইভ অগ্রগতি দেখা যাবে।</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 mt-4">
            {diaryCompletionSummary.map(({ diary, clsName, totalStudents, completedList, signedCount, percent }) => (
              <div
                key={diary.id}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60 flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 mb-1">
                        {clsName} · {diary.date}
                      </span>
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {diary.subject_name}
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                        percent >= 70
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : percent > 0
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {percent}% ({completedList.length}/{totalStudents})
                    </span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden mt-2">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
                    />
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-2 line-clamp-2">
                    বাড়ির কাজ: {diary.homework}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
                  {completedList.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {completedList.slice(0, 5).map((st) => (
                        <span
                          key={st.id}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-[10px] font-semibold text-emerald-800 dark:text-emerald-300"
                        >
                          ✓ {st.name_bn} ({st.roll_no ?? '-'})
                        </span>
                      ))}
                      {completedList.length > 5 && (
                        <span className="text-[10px] font-bold text-slate-500 px-1 py-0.5">
                          +{completedList.length - 5} জন
                        </span>
                      )}
                    </div>
                  ) : (
                    <p className="text-[10px] text-slate-400 italic">এখনো কেউ পড়া শেষ টিক দেয়নি</p>
                  )}
                  <div className="text-[10px] text-slate-500 flex items-center justify-between">
                    <span>অভিভাবক স্বাক্ষর: {signedCount} জন</span>
                    <span>মোট শিক্ষার্থী: {totalStudents} জন</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* QUICK DAILY DIARY MODAL */}
      {isQuickDiaryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setIsQuickDiaryOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full max-h-[90dvh] overflow-y-auto my-auto p-6 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setIsQuickDiaryOpen(false)}
              className="absolute right-4 top-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 flex items-center justify-center">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  দৈনিক ডাইরি ও বাড়ির কাজ দাখিল
                </h3>
                <p className="text-xs text-slate-500">
                  তারিখ: {todayStr} · {isMadrasa ? 'উস্তাদ' : 'শিক্ষক'}: {currentTeacher?.name_bn}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitQuickDiary} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  শ্রেণি নির্বাচন *
                </label>
                <select
                  value={diaryClassId}
                  onChange={(e) => setDiaryClassId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                >
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name_bn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  বিষয়
                </label>
                <input
                  type="text"
                  value={diarySubject}
                  onChange={(e) => setDiarySubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="যেমন: কুরআনুল কারীম ও তাজবীদ / প্রাথমিক গণিত"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  আজকের শ্রেণিপাঠ (Classwork)
                </label>
                <textarea
                  value={diaryClasswork}
                  onChange={(e) => setDiaryClasswork(e.target.value)}
                  rows={2}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="আজ শ্রেণিতে কী কী পড়ানো হলো..."
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  আগামীকালের বাড়ির কাজ (Homework)
                </label>
                <textarea
                  value={diaryHomework}
                  onChange={(e) => setDiaryHomework(e.target.value)}
                  rows={2}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="বাসায় কী কী পড়তে ও লিখে আনতে হবে..."
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  বইয়ের পৃষ্ঠা বা অধ্যায় রেফারেন্স
                </label>
                <input
                  type="text"
                  value={diaryPageRef}
                  onChange={(e) => setDiaryPageRef(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="যেমন: পৃষ্ঠা নং ২৩-২৫, হাদিস নং ৫"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsQuickDiaryOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>সংরক্ষণ ও দাখিল করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
