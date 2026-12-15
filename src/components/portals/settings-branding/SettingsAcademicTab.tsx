import React, { useState } from 'react';
import { Layers, GraduationCap, RefreshCw, CheckCircle2 } from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { useAcademic } from '../../../context/AcademicContext';
import { AcademicDepartmentsClassesPanel } from './AcademicDepartmentsClassesPanel';
import { AcademicSubjectsPanel } from './AcademicSubjectsPanel';
import { AcademicAssignSubjectModal } from './AcademicAssignSubjectModal';
import { AcademicRoutineModal } from './AcademicRoutineModal';

interface SettingsAcademicTabProps {
  semesterMode: '2-semester' | '3-semester' | '4-semester';
  setSemesterMode: (mode: '2-semester' | '3-semester' | '4-semester') => void;
  currentSession: string;
  onSemesterSynced?: () => void;
}

export const SettingsAcademicTab: React.FC<SettingsAcademicTabProps> = ({
  semesterMode,
  setSemesterMode,
  currentSession,
  onSemesterSynced,
}) => {
  const { updateInstitutionConfig, showToast } = useERP();
  const { syncExamsForSemesterMode } = useAcademic();

  const [assignSubjectClassId, setAssignSubjectClassId] = useState<string | null>(null);
  const [routineClassId, setRoutineClassId] = useState<string | null>(null);
  const [isSyncingSemester, setIsSyncingSemester] = useState(false);

  return (
    <>
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-600" />
              একাডেমিক সেটিংস
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">বিভাগ, শ্রেণি, বিষয় ও সেমিস্টার মোড কাস্টমাইজেশন</p>
          </div>
          <span className="text-[10px] font-medium bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-full border border-emerald-100">
            একাডেমিক ম্যানেজমেন্ট
          </span>
        </div>

        <div className="space-y-8">
          {/* 1. Semester Mode (Global Academic Engine Sync) */}
          <div className="p-5 bg-gradient-to-br from-emerald-50/70 via-slate-50 to-teal-50/40 dark:from-slate-800/80 dark:via-slate-800 dark:to-slate-800/60 rounded-2xl border border-emerald-200/80 dark:border-slate-700 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-emerald-600 text-white shadow-xs">
                    <GraduationCap className="w-4 h-4" />
                  </span>
                  <label className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    পরীক্ষা / সেমিস্টার ইঞ্জিন মোড (Examination & Semester Engine)
                  </label>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  এখানে নির্বাচিত মোড স্বয়ংক্রিয়ভাবে রেজাল্ট ইঞ্জিন, মার্ক এন্ট্রি শিট, একাডেমিক ট্রান্সক্রিপ্ট ও অ্যাডমিট কার্ডে কার্যকর হবে।
                </p>
              </div>

              <button
                type="button"
                disabled={isSyncingSemester}
                onClick={async () => {
                  const cleanSession = currentSession.trim();
                  if (!cleanSession) {
                    showToast('অনুগ্রহ করে প্রথমে "সেশন ও শিক্ষাবর্ষ" ট্যাবে সক্রিয় সেশন নির্ধারণ করুন।', 'warning');
                    return;
                  }
                  setIsSyncingSemester(true);
                  try {
                    const saved = await updateInstitutionConfig({
                      semester_mode: semesterMode,
                      current_session: cleanSession,
                    });
                    if (!saved) {
                      showToast(
                        'সার্ভারে সেমিস্টার মোড সংরক্ষণ করা যায়নি। অনুমতি বা নেটওয়ার্ক যাচাই করে পুনরায় চেষ্টা করুন।',
                        'error'
                      );
                      return;
                    }
                    const synced = syncExamsForSemesterMode(semesterMode, cleanSession);
                    onSemesterSynced?.();
                    showToast(
                      `সফল! "${
                        semesterMode === '2-semester'
                          ? '২ সেমিস্টার মোড (অর্ধ-বার্ষিক ও বার্ষিক)'
                          : semesterMode === '3-semester'
                          ? '৩ সেমিস্টার মোড'
                          : '৪ সেমিস্টার মোড'
                      }" সক্রিয় করা হয়েছে এবং কাস্টম পরীক্ষা অক্ষত রেখে ${synced.length}টি পরীক্ষা সিঙ্ক হয়েছে।`,
                      'success'
                    );
                  } finally {
                    setIsSyncingSemester(false);
                  }
                }}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 active:scale-95 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSemester ? 'animate-spin' : ''}`} />
                <span>{isSyncingSemester ? 'সিঙ্ক হচ্ছে...' : 'এখনই সকল মডিউলে সিঙ্ক ও সক্রিয় করুন'}</span>
              </button>
            </div>

            {/* Selection Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* 2-Semester Mode */}
              <div
                onClick={() => setSemesterMode('2-semester')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  semesterMode === '2-semester'
                    ? 'border-emerald-600 bg-white dark:bg-slate-900 shadow-sm ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <input
                      type="radio"
                      name="semesterMode"
                      value="2-semester"
                      checked={semesterMode === '2-semester'}
                      onChange={() => setSemesterMode('2-semester')}
                      className="text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                    />
                    ২ সেমিস্টার মোড
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      semesterMode === '2-semester'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-700'
                    }`}
                  >
                    অর্ধ-বার্ষিক ও বার্ষিক
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2.5">
                  বছরে দুটি প্রধান টার্ম: অর্ধ-বার্ষিক পরীক্ষা ও চূড়ান্ত বার্ষিক মূল্যায়ন।
                </p>
                <div className="flex flex-wrap gap-1 text-[10px] mb-2">
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60">
                    ১. অর্ধ-বার্ষিক পরীক্ষা
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60">
                    ২. বার্ষিক পরীক্ষা
                  </span>
                </div>
                <div className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 text-[10px] text-amber-900 dark:text-amber-200 font-semibold">
                  🎯 প্রমোশন ও রোল নীতি: শুধু ফাইনাল/বার্ষিক পরীক্ষার নম্বরের ভিত্তিতে
                </div>
              </div>

              {/* 3-Semester Mode */}
              <div
                onClick={() => setSemesterMode('3-semester')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  semesterMode === '3-semester'
                    ? 'border-emerald-600 bg-white dark:bg-slate-900 shadow-sm ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <input
                      type="radio"
                      name="semesterMode"
                      value="3-semester"
                      checked={semesterMode === '3-semester'}
                      onChange={() => setSemesterMode('3-semester')}
                      className="text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                    />
                    ৩ সেমিস্টার মোড
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      semesterMode === '3-semester'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-700'
                    }`}
                  >
                    টার্মিনাল সিস্টেম
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2.5">
                  বছরে তিনটি টার্ম: প্রথম সাময়িক, দ্বিতীয় সাময়িক এবং চূড়ান্ত বার্ষিক।
                </p>
                <div className="flex flex-wrap gap-1 text-[10px] mb-2">
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/60">
                    ১. ১ম সাময়িক
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/60">
                    ২. ২য় সাময়িক
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/60">
                    ৩. বার্ষিক পরীক্ষা
                  </span>
                </div>
                <div className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 text-[10px] text-amber-900 dark:text-amber-200 font-semibold">
                  🎯 প্রমোশন ও রোল নীতি: শুধু ফাইনাল/বার্ষিক পরীক্ষার নম্বরের ভিত্তিতে
                </div>
              </div>

              {/* 4-Semester Mode */}
              <div
                onClick={() => setSemesterMode('4-semester')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  semesterMode === '4-semester'
                    ? 'border-emerald-600 bg-white dark:bg-slate-900 shadow-sm ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <input
                      type="radio"
                      name="semesterMode"
                      value="4-semester"
                      checked={semesterMode === '4-semester'}
                      onChange={() => setSemesterMode('4-semester')}
                      className="text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                    />
                    ৪ সেমিস্টার মোড
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      semesterMode === '4-semester'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-700'
                    }`}
                  >
                    ৪ সেমিস্টার সিস্টেম
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2.5">
                  বছরে ৪টি সেমিস্টার পরীক্ষা: ১ম সেমিস্টার, ২য় সেমিস্টার, ৩য় সেমিস্টার এবং ৪র্থ সেমিস্টার।
                </p>
                <div className="flex flex-wrap gap-1 text-[10px] mb-2">
                  <span className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/60">
                    ১. ১ম সেমিস্টার
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/60">
                    ২. ২য় সেমিস্টার
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/60">
                    ৩. ৩য় সেমিস্টার
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/60">
                    ৪. ৪র্থ সেমিস্টার
                  </span>
                </div>
                <div className="p-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/50 text-[10px] text-purple-900 dark:text-purple-200 font-semibold">
                  🎯 প্রমোশন ও রোল নীতি: ৪টি সেমিস্টারের (১ম, ২য়, ৩য় ও ৪র্থ সেমিস্টার) প্রাপ্ত নম্বর যোগ করে সমন্বিত ফলাফলে
                </div>
              </div>
            </div>

            {/* Status and interconnected modules notice */}
            <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
              <span className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                বর্তমান সক্রিয় ইঞ্জিন:{' '}
                <strong className="text-emerald-700 dark:text-emerald-400">
                  {semesterMode === '2-semester'
                    ? '২ সেমিস্টার মোড (অর্ধ-বার্ষিক ও বার্ষিক)'
                    : semesterMode === '3-semester'
                    ? '৩ সেমিস্টার মোড'
                    : '৪ সেমিস্টার মোড'}
                </strong>{' '}
                (সেশন: {currentSession})
              </span>
              <span className="text-slate-400">
                সংযুক্ত মডিউল: রেজাল্ট ইঞ্জিন • মার্ক এন্ট্রি • ট্রান্সক্রিপ্ট • ডকুমেন্ট জেনারেটর
              </span>
            </div>
          </div>

          <AcademicDepartmentsClassesPanel
            onOpenRoutine={(id) => setRoutineClassId(id)}
            onOpenAssignSubjects={(id) => setAssignSubjectClassId(id)}
          />

          <AcademicSubjectsPanel />
        </div>
      </div>

      {assignSubjectClassId && (
        <AcademicAssignSubjectModal
          classId={assignSubjectClassId}
          onClose={() => setAssignSubjectClassId(null)}
        />
      )}

      {routineClassId && (
        <AcademicRoutineModal
          classId={routineClassId}
          onClose={() => setRoutineClassId(null)}
        />
      )}
    </>
  );
};
