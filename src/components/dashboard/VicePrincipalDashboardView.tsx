import React from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { getLocalIsoDate } from '../../utils/deletePermissions';
import {
  BookOpen,
  CalendarCheck2,
  Users,
  Clock,
  ArrowRight,
  ChevronRight,
  ShieldCheck,
  Sparkles,
  FileText,
  AlertTriangle,
  Megaphone,
} from 'lucide-react';

export const VicePrincipalDashboardView: React.FC = () => {
  const { setCurrentView, showToast, institution, dispatchServerSMSBatch } = useERP();
  const {
    students = [],
    routines = [],
    dailyDiaries = [],
    teachers = [],
    attendanceRecords = [],
    classes = [],
  } = useAcademic();

  const isMadrasa = !institution?.category || ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(institution.category);

  const todayStr = getLocalIsoDate();

  const todayDiaries = dailyDiaries.filter((d) => d.date === todayStr);
  const totalClassesCount = classes.length;
  const diarySubmissionRate = totalClassesCount > 0 && todayDiaries.length > 0
    ? Math.min(100, Math.round((todayDiaries.length / Math.max(1, totalClassesCount * 4)) * 100))
    : 0;

  const absentTeachersToday = attendanceRecords.filter(
    (r) => r.date === todayStr && r.person_type === 'teacher' && String(r.status || '').toLowerCase() === 'absent'
  ).length;
  const todayAllAtt = attendanceRecords.filter((r) => r.date === todayStr);
  const todayPresentCount = todayAllAtt.filter((r) => {
    const st = String(r.status || '').toLowerCase();
    return st === 'present' || st === 'late';
  }).length;
  const overallAttLabel =
    todayAllAtt.length > 0
      ? `${Math.round((todayPresentCount / todayAllAtt.length) * 100)}% উপস্থিত`
      : `${teachers.length} জন শিক্ষক`;

  const handleSendAbsentAlertSMS = async () => {
    const absentRecords = attendanceRecords.filter(
      (r) => r.date === todayStr && r.person_type === 'student' && String(r.status || '').toLowerCase() === 'absent'
    );
    if (absentRecords.length === 0) {
      showToast('আজ কোনো অনুপস্থিত শিক্ষার্থীর রেকর্ড পাওয়া যায়নি।', 'info');
      return;
    }
    const batchItems: Array<{ to: string; recipient_name: string; template_type: string; message: string }> = [];
    absentRecords.forEach((rec) => {
      const std = students.find((s) => s.id === rec.person_id || s.student_id === rec.person_id);
      const mobile = (std?.guardian_mobile || std?.mobile || '').trim();
      if (std && mobile) {
        batchItems.push({
          to: mobile,
          recipient_name: std.name_bn,
          template_type: 'Attendance',
          message: `সম্মানিত অভিভাবক, আপনার সন্তান ${std.name_bn} (রোল: ${std.roll_no}) আজ (${todayStr}) ক্লাসে অনুপস্থিত। - ${institution?.name_bn || 'কর্তৃপক্ষ'}`,
        });
      }
    });
    if (batchItems.length === 0) {
      showToast('অনুপস্থিত শিক্ষার্থীদের অভিভাবকের বৈধ মোবাইল নম্বর পাওয়া যায়নি।', 'warning');
      return;
    }
    const res = await dispatchServerSMSBatch({ items: batchItems });
    if (res.success) {
      showToast(
        `📢 আজকের ${res.sent_count} জন অনুপস্থিত শিক্ষার্থীর অভিভাবকদের নিকট অনুপস্থিতি এসএমএস প্রেরিত হয়েছে।`,
        res.failed_count > 0 ? 'warning' : 'success'
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. VICE PRINCIPAL OPERATIONAL METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setCurrentView('academics')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-blue-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">রুটিন ও ক্লাস পরিচালনা</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
              {routines.length} টি পিরিয়ড
            </p>
            <p className="text-[11px] text-slate-500 mt-1">সব শ্রেণির পাঠদান সময়সূচি</p>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('teacher_portal')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-amber-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-amber-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">দৈনিক ডাইরি ও হোমওয়ার্ক</p>
            <p className="text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
              {diarySubmissionRate}% জমাকৃত
            </p>
            <p className="text-[11px] text-slate-500 mt-1">{isMadrasa ? 'উস্তাদগণের পাঠদান অগ্রগতি' : 'শিক্ষকবৃন্দের পাঠদান অগ্রগতি'}</p>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('teacher_proxy')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-indigo-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">বিকল্প ক্লাস (Proxy) বণ্টন</p>
            <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5">
              {absentTeachersToday} জন অনুপস্থিত
            </p>
            <p className="text-[11px] text-slate-500 mt-1">অনুপস্থিত শিক্ষকের বিকল্প বণ্টন</p>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('attendance')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-emerald-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">শ্রেণিকক্ষ তদারকি</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
              {overallAttLabel}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">{isMadrasa ? 'শিক্ষার্থী ও উস্তাদ উপস্থিতি' : 'শিক্ষার্থী ও শিক্ষক উপস্থিতি'}</p>
          </div>
        </div>
      </div>

      {/* 2. RECENT DAILY DIARIES REVIEW */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700/80 p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600" />
                <span>আজকের শ্রেণি পাঠদান ও ডাইরি তদারকি</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">শিক্ষক কর্তৃক এন্ট্রি করা ক্লাসের পড়া ও বাড়ির কাজ</p>
            </div>
            <button
              onClick={() => setCurrentView('academics')}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
            >
              <span>সকল ডাইরি</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-700/60 mt-2">
            {todayDiaries.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                আজকের জন্য এখনও কোনো ডাইরি সাবমিট হয়নি।
              </div>
            ) : (
              todayDiaries.slice(0, 4).map((diary) => (
                <div
                  key={diary.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {diary.subject_name}
                      </span>
                      <span className="text-[11px] text-slate-400">· {isMadrasa ? 'উস্তাদ' : 'শিক্ষক'}: {diary.teacher_name}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      পঠিত: {diary.classwork}
                    </p>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                      বাড়ির কাজ: {diary.homework}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        diary.guardian_signed
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                      }`}
                    >
                      {diary.guardian_signed ? 'অভিভাবক স্বাক্ষরিত' : 'প্রকাশিত পাঠ'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Academic Controls */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700/80 p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-700">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>শিক্ষা তদারকি হাব</span>
            </h2>

            <div className="space-y-2.5 mt-3">
              <button
                onClick={() => setCurrentView('teacher_proxy')}
                className="w-full text-left p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/40 hover:border-indigo-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-indigo-900 dark:text-indigo-300">
                    বিকল্প ক্লাস শিডিউলার
                  </div>
                  <div className="text-[11px] text-indigo-700/70 dark:text-indigo-400 mt-0.5">
                    আজকের দায়িত্ব বণ্টন নিশ্চিত করুন
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-indigo-600 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('academics')}
                className="w-full text-left p-3 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/40 hover:border-blue-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-blue-900 dark:text-blue-300">
                    ক্লাস রুটিন ও সময়সূচি এডিটর
                  </div>
                  <div className="text-[11px] text-blue-700/70 dark:text-blue-400 mt-0.5">
                    রুটিন পরিবর্তন ও পিরিয়ড আপডেট
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-blue-600 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={handleSendAbsentAlertSMS}
                className="w-full text-left p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 hover:border-emerald-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                    অনুপস্থিত শিক্ষার্থীদের এসএমএস এলার্ট
                  </div>
                  <div className="text-[11px] text-emerald-700/70 dark:text-emerald-400 mt-0.5">
                    অভিভাবকদের কাছে তাৎক্ষণিক বার্তা প্রেরণ
                  </div>
                </div>
                <Megaphone className="w-4 h-4 text-emerald-600 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
