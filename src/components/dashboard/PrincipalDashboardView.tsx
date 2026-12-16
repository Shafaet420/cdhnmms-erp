import React, { useState } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { getLocalIsoDate } from '../../utils/deletePermissions';
import {
  GraduationCap,
  Users,
  CalendarCheck2,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Megaphone,
  ChevronRight,
  ShieldCheck,
  BookOpen,
  Check,
  Award,
  ArrowUpRight,
  MessageSquare,
  FileCheck2,
  Clock,
  Heart,
  TrendingUp,
} from 'lucide-react';

export const PrincipalDashboardView: React.FC = () => {
  const { setCurrentView, notices = [], showToast, institution } = useERP();
  const {
    students = [],
    teachers = [],
    admissions = [],
    attendanceRecords = [],
    exams = [],
    studentPerformances = [],
    classes = [],
    updateAdmissionWorkflow,
  } = useAcademic();

  const [approvingId, setApprovingId] = useState<string | null>(null);

  const isMadrasa = !institution?.category || ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(institution.category);

  const todayStr = getLocalIsoDate();

  const totalStudents = students.length;
  const activeStudents = students.filter(
    (s) => !s.status || String(s.status).toLowerCase() === 'active'
  ).length;
  const studentAttRecords = attendanceRecords.filter((r) => r.person_type === 'student');
  const todayStudentAtt = studentAttRecords.filter((r) => r.date === todayStr);
  const presentStudentCount = todayStudentAtt.filter((r) => {
    const st = String(r.status || '').toLowerCase();
    return st === 'present' || st === 'late';
  }).length;
  const absentStudentCount = todayStudentAtt.filter(
    (r) => String(r.status || '').toLowerCase() === 'absent'
  ).length;
  const baseStudentCount = activeStudents > 0 ? activeStudents : totalStudents;
  const attendanceDenominator =
    todayStudentAtt.length > 0 ? Math.max(baseStudentCount, todayStudentAtt.length) : baseStudentCount;
  const attendanceRate = attendanceDenominator > 0 && todayStudentAtt.length > 0
    ? Math.min(100, Math.round((presentStudentCount / attendanceDenominator) * 100))
    : 0;

  // Teacher attendance & proxy status
  const teacherAttRecords = attendanceRecords.filter((r) => r.person_type === 'teacher');
  const todayTeacherAtt = teacherAttRecords.filter((r) => r.date === todayStr);
  const teachersPresent = todayTeacherAtt.filter((r) => {
    const st = String(r.status || '').toLowerCase();
    return st === 'present' || st === 'late';
  }).length;
  const teachersAbsent = todayTeacherAtt.filter(
    (r) => String(r.status || '').toLowerCase() === 'absent'
  ).length;

  // Pending Approvals
  const pendingAdmissions = admissions.filter(
    (a) =>
      a.workflow_status === 'Verified' ||
      a.workflow_status === 'Under Review' ||
      a.workflow_status === 'Submitted'
  );

  const activeExams = exams.filter((e) => e.status === 'Ongoing' || e.status === 'Marks Locked');

  const handleApproveApplication = async (appId: string, name: string) => {
    if (approvingId === appId) return;
    setApprovingId(appId);
    try {
      const updated = await updateAdmissionWorkflow(
        appId,
        'Approved',
        `${isMadrasa ? 'মুহতামিম/অধ্যক্ষ' : 'অধ্যক্ষ'} কর্তৃক চূড়ান্তভাবে অনুমোদিত হয়েছে।`
      );
      if (!updated) return;
    } catch (err: any) {
      showToast(err?.message || `${name} এর ভর্তি অনুমোদন সম্পন্ন করা যায়নি। পুনরায় চেষ্টা করুন।`, 'error');
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. PRINCIPAL LEADERSHIP METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setCurrentView('attendance')}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />
          </div>
          <div className="mt-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">শিক্ষার্থী উপস্থিতি হার</div>
            <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5">
              {attendanceRate}%
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 flex items-center gap-1.5 font-medium">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{presentStudentCount} জন শিক্ষার্থী উপস্থিত</span>
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
              অনুপস্থিত: {absentStudentCount} জন
            </div>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('teacher_proxy')}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
          </div>
          <div className="mt-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isMadrasa ? 'উস্তাদ ও শিক্ষক উপস্থিতি' : 'শিক্ষক ও ফ্যাকাল্টি উপস্থিতি'}
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5">
              {teachersPresent}/{teachers.length} জন
            </div>
            <div className="text-xs text-blue-600 dark:text-blue-400 mt-1 font-medium">
              {teachersAbsent > 0
                ? `${teachersAbsent} জন অনুপস্থিত (প্রক্সি শিডিউল সক্রিয়)`
                : todayTeacherAtt.length > 0
                ? 'সকল শিক্ষক যথাসময়ে উপস্থিত'
                : 'আজকের হাজিরা এখনো এন্ট্রি হয়নি'}
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
              বিকল্প ক্লাস বণ্টন ইঞ্জিন সচল
            </div>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('admissions')}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-amber-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors" />
          </div>
          <div className="mt-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isMadrasa ? 'মুহতামিমের চূড়ান্ত অনুমোদন' : 'অধ্যক্ষের চূড়ান্ত অনুমোদন'}
            </div>
            <div className="text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums tracking-tight mt-0.5">
              {pendingAdmissions.length} টি আবেদন
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-medium">
              ভর্তি ও কোটা অনুমোদন অপেক্ষমাণ
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
              ১-ক্লিকে সিল ও স্বাক্ষরযুক্ত অনুমোদন
            </div>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('student_performance')}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-purple-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors" />
          </div>
          <div className="mt-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isMadrasa ? 'হিফজ ও মেধা অর্জন' : 'সহশিক্ষা ও মেধা অর্জন'}
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5">
              {studentPerformances.length} টি রেকর্ড
            </div>
            <div className="text-xs text-purple-600 dark:text-purple-400 mt-1 font-medium">
              {isMadrasa ? 'ক্বিরাত, হুসনুল খুলুক ও তাহফিজ' : 'বিতর্ক, বিজ্ঞান ও আচরণ মূল্যায়ন'}
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
              অধ্যক্ষ কর্তৃক সরাসরি মূল্যায়ন
            </div>
          </div>
        </div>
      </div>

      {/* 2. MUHTAMIM APPROVAL DESK & ACTION ENGINE */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Pending Approval Desk */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  <span>{isMadrasa ? 'মুহতামিম / অধ্যক্ষ অনুমোদন ডেস্ক (Executive Approvals)' : 'অধ্যক্ষ অনুমোদন ডেস্ক (Executive Approvals)'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  ভর্তি চূড়ান্ত অনুমোদন, ফলাফল প্রকাশ ও প্রাতিষ্ঠানিক ছাড়পত্র
                </p>
              </div>
              <button
                onClick={() => setCurrentView('admissions')}
                className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>সকল আবেদন</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-2">
              {pendingAdmissions.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-50" />
                  <p>বর্তমানে কোনো ভর্তি আবেদন অনুমোদনের অপেক্ষায় নেই। সকল আবেদন হালনাগাদ রয়েছে।</p>
                </div>
              ) : (
                pendingAdmissions.slice(0, 4).map((app) => (
                  <div
                    key={app.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 flex items-center justify-center font-bold text-xs shrink-0">
                        {app.applicant_name_bn?.charAt(0) || 'ভা'}
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                          {app.applicant_name_bn}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          আবেদন নং: {app.application_no} · শ্রেণি: {classes.find((c) => c.id === app.class_id)?.name_bn || (app as any).applying_class || (app as any).class_name || app.class_id || classes[0]?.name_bn || 'প্রযোজ্য শ্রেণি'} · পিতা: {app.father_name}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        disabled={approvingId === app.id}
                        onClick={() => void handleApproveApplication(app.id, app.applicant_name_bn)}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{approvingId === app.id ? 'অনুমোদন হচ্ছে...' : 'অনুমোদন করুন'}</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: Muhtamim Command Panel */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Megaphone className="w-4 h-4 text-emerald-600" />
              <span>{isMadrasa ? 'মুহতামিমের জরুরি কমান্ড হাব' : 'অধ্যক্ষের জরুরি কমান্ড হাব'}</span>
            </h2>

            <div className="space-y-2.5 mt-3">
              <button
                onClick={() => setCurrentView('messaging')}
                className="w-full text-left p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 hover:border-emerald-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                    <span>শিক্ষক-অভিভাবক বার্তা তদারকি</span>
                  </div>
                  <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400 mt-0.5">
                    অভিভাবকদের জিজ্ঞাসা ও শিক্ষকদের প্রতিক্রিয়া দেখুন
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-600 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('teacher_proxy')}
                className="w-full text-left p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/40 hover:border-indigo-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-indigo-900 dark:text-indigo-300">
                    বিকল্প ক্লাস অটো-শিডিউলার
                  </div>
                  <div className="text-[11px] text-indigo-700/80 dark:text-indigo-400 mt-0.5">
                    অনুপস্থিত শিক্ষকের বিকল্প ক্লাস বণ্টন
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-indigo-600 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('notice_board')}
                className="w-full text-left p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/40 hover:border-amber-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-amber-900 dark:text-amber-300">
                    জরুরি নোটিশ জারি ও এসএমএস
                  </div>
                  <div className="text-[11px] text-amber-700/80 dark:text-amber-400 mt-0.5">
                    ছুটি, পরীক্ষা ও অভিভাবক সমাবেশের বিজ্ঞপ্তি
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-amber-600 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('exams')}
                className="w-full text-left p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/40 hover:border-rose-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-rose-900 dark:text-rose-300">
                    ফলাফল প্রকাশ ও মেধাতালিকা
                  </div>
                  <div className="text-[11px] text-rose-700/80 dark:text-rose-400 mt-0.5">
                    মার্কশিট ও রেজাল্ট চূড়ান্ত অনুমোদন
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-rose-600 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
