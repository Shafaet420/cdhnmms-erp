import React from 'react';
import {
  CheckCircle2,
  Eye,
  Lock,
  RefreshCw,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { calculateGradeAndPoint, MarkEntryRowState } from './examResultHelpers';
import { toBengaliDigits } from '../../../utils/numberValidation';
import { isDemoSeedEnabled } from '../../../utils/seedPolicy';
import { StudentSortMode } from '../../../utils/studentSort';

interface ExamMarksEntryTabProps {
  exams: any[];
  classes: any[];
  departments: any[];
  subjects: any[];
  classStudents: any[];
  classSubjects: any[];
  selectedExamId: string;
  setSelectedExamId: (id: string) => void;
  selectedClassId: string;
  setSelectedClassId: (id: string) => void;
  selectedSubjectId: string;
  setSelectedSubjectId: (id: string) => void;
  isExamLocked: boolean;
  isMadrasa: boolean;
  marksState: Record<string, MarkEntryRowState>;
  dirtyMarksMap: Record<string, boolean>;
  dirtyCount: number;
  isSavingMarks: boolean;
  activeSubjFull: number;
  activeSubjPass?: number;
  marksPage: number;
  setMarksPage: React.Dispatch<React.SetStateAction<number>>;
  marksPageSize: 25 | 50 | 100;
  setMarksPageSize: (size: 25 | 50 | 100) => void;
  studentSortBy: StudentSortMode;
  setStudentSortBy: (mode: StudentSortMode) => void;
  unlockExamResults: (examId: string) => void;
  handleScoreChange: (studentId: string, field: 'written' | 'mcq' | 'viva', rawInput: string) => void;
  handleToggleAbsent: (studentId: string, isAbsent: boolean) => void;
  handleAutoFillSampleMarks: () => void;
  handleClearMarks: () => void;
  handleSaveMarks: () => Promise<boolean> | void;
  handleOpenMarksheet: (student: any) => void;
  canEnterMarks: boolean;
  canPublishUnlockDeletePromote: boolean;
  teacherScopeWarning?: string | null;
}

export const ExamMarksEntryTab: React.FC<ExamMarksEntryTabProps> = ({
  exams,
  classes,
  departments,
  classStudents,
  classSubjects,
  selectedExamId,
  setSelectedExamId,
  selectedClassId,
  setSelectedClassId,
  selectedSubjectId,
  setSelectedSubjectId,
  isExamLocked,
  isMadrasa,
  marksState,
  dirtyMarksMap,
  dirtyCount,
  isSavingMarks,
  activeSubjFull,
  activeSubjPass,
  marksPage,
  setMarksPage,
  marksPageSize,
  setMarksPageSize,
  studentSortBy,
  setStudentSortBy,
  unlockExamResults,
  handleScoreChange,
  handleToggleAbsent,
  handleAutoFillSampleMarks,
  handleClearMarks,
  handleSaveMarks,
  handleOpenMarksheet,
  canEnterMarks,
  canPublishUnlockDeletePromote,
  teacherScopeWarning,
}) => {
  const totalPages = Math.max(1, Math.ceil(classStudents.length / marksPageSize));
  const safePage = Math.min(Math.max(1, marksPage), totalPages);
  const paginatedStudents = classStudents.slice((safePage - 1) * marksPageSize, safePage * marksPageSize);
  const effectivePassDisplay = activeSubjPass ?? Math.round(activeSubjFull * 0.33 * 100) / 100;
  const activeExamStatus = exams.find((e) => e.id === selectedExamId)?.status;
  const isReadOnlyMode =
    isExamLocked || !canEnterMarks || Boolean(teacherScopeWarning) || classSubjects.length === 0;

  return (
    <div className="space-y-4">
      {/* Exam Locked / Published Notice Banner */}
      {isExamLocked && (
        <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 bg-amber-200 dark:bg-amber-900 rounded-lg text-amber-800 dark:text-amber-200">
              <Lock className="w-4 h-4" />
            </span>
            <div>
              <span className="font-extrabold text-sm block">
                {activeExamStatus === 'Published'
                  ? 'পরীক্ষার ফলাফল প্রকাশিত ও সুরক্ষিত (Published & Locked)'
                  : 'পরীক্ষার নম্বর এন্ট্রি বর্তমানে লকড (Marks Locked)'}
              </span>
              <span className="text-slate-600 dark:text-slate-400 text-[11px]">
                অনাকাঙ্ক্ষিত পরিবর্তন রোধে নম্বর এন্ট্রি বন্ধ রয়েছে। {canPublishUnlockDeletePromote ? 'নম্বর পরিবর্তন বা পুনঃসংরক্ষণের জন্য কারণ উল্লেখ করে আনলক করুন।' : 'নম্বর সংশোধনের প্রয়োজন হলে অধ্যক্ষ বা প্রতিষ্ঠান অ্যাডমিনের সাথে যোগাযোগ করুন।'}
              </span>
            </div>
          </div>
          {canPublishUnlockDeletePromote && (
            <button
              type="button"
              onClick={() => unlockExamResults(selectedExamId)}
              className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors shrink-0 cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>আনলক করুন</span>
            </button>
          )}
        </div>
      )}

      {!isExamLocked && teacherScopeWarning && (
        <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-2xl flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <Lock className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
          <span className="font-semibold">{teacherScopeWarning}</span>
        </div>
      )}

      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[10px] font-semibold text-slate-400 mb-1">পরীক্ষা নির্বাচন</label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title_bn || ex.title}{' '}
                  {ex.status === 'Marks Locked' ? '🔒 (লকড)' : ex.status === 'Published' ? '✅ (প্রকাশিত)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-slate-400 mb-1">শ্রেণি নির্বাচন</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              {classes.map((c) => {
                const dept = departments.find((d) => d.id === c.department);
                return (
                  <option key={c.id} value={c.id}>
                    {c.name_bn || c.name} {dept ? `(${dept.name_bn})` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-slate-400 mb-1">
              পাঠ্য বিষয় (পূর্ণমান: {toBengaliDigits(activeSubjFull)} • পাস: {toBengaliDigits(effectivePassDisplay)})
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              disabled={classSubjects.length === 0}
              className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white disabled:opacity-60"
            >
              {classSubjects.length === 0 ? (
                <option value="">এই শ্রেণিতে কোনো বিষয় নির্ধারিত নেই</option>
              ) : (
                classSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name_bn} ({s.code}) — পূর্ণমান {toBengaliDigits(Number(s.full_marks ?? s.total_marks ?? 100) || 100)}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-slate-400 mb-1">শিক্ষার্থীর ক্রম</label>
            <select
              value={studentSortBy}
              onChange={(e) => setStudentSortBy(e.target.value as StudentSortMode)}
              className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value="roll">রোল নং অনুযায়ী</option>
              <option value="id">আইডি নং অনুযায়ী</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dirtyCount > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-[11px] font-bold text-amber-700 dark:text-amber-300">
              {toBengaliDigits(dirtyCount)} জন অসংরক্ষিত
            </span>
          )}

          {canPublishUnlockDeletePromote && isDemoSeedEnabled() && (
            <button
              type="button"
              onClick={handleAutoFillSampleMarks}
              disabled={isReadOnlyMode || isSavingMarks}
              className="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors disabled:opacity-50"
              title="নমুনা নম্বর দিয়ে পূরণ করুন (কনফার্মেশনসহ)"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>নমুনা নম্বর পূরণ</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleClearMarks}
            disabled={isReadOnlyMode || isSavingMarks}
            className="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors disabled:opacity-50"
            title="অসংরক্ষিত নম্বর রিসেট করুন"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
            <span>রিসেট</span>
          </button>

          <button
            type="button"
            onClick={handleSaveMarks}
            disabled={isReadOnlyMode || isSavingMarks}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              {isSavingMarks
                ? 'সংরক্ষণ হচ্ছে...'
                : dirtyCount > 0
                ? `নম্বর সংরক্ষণ করুন (${toBengaliDigits(dirtyCount)})`
                : 'নম্বর ও ফলাফল সংরক্ষণ করুন'}
            </span>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
        {/* Mobile Touch-Friendly Card View (< 640px) */}
        <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-700">
          {classStudents.length === 0 ? (
            <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-xs">
              এই শ্রেণিতে বর্তমানে কোনো শিক্ষার্থী নিবন্ধিত নেই। শিক্ষার্থী ব্যবস্থাপনা থেকে শিক্ষার্থী যুক্ত করুন।
            </div>
          ) : (
            paginatedStudents.map((std, idx) => {
              const serialNo = toBengaliDigits((safePage - 1) * marksPageSize + idx + 1);
              const row = marksState[std.id];
              const isAbsent = Boolean(row?.is_absent);
              const writtenText = row?.writtenText ?? '';
              const mcqText = row?.mcqText ?? '';
              const vivaText = row?.vivaText ?? '';
              const written = row?.written ?? 0;
              const mcq = row?.mcq ?? 0;
              const viva = row?.viva ?? 0;
              const isDirty = Boolean(dirtyMarksMap[std.id]);
              const isPendingDelete =
                isDirty &&
                !isAbsent &&
                Boolean(row?.hasSavedRecord) &&
                writtenText === '' &&
                mcqText === '' &&
                vivaText === '';
              const isUntouchedBlank =
                !isAbsent && !row?.hasSavedRecord && writtenText === '' && mcqText === '' && vivaText === '';
              const total = isAbsent ? 0 : Math.round((written + mcq + viva) * 100) / 100;
              const res = calculateGradeAndPoint(total, isAbsent, activeSubjFull, isMadrasa, activeSubjPass);

              return (
                <div
                  key={`mob-mark-${std.id}`}
                  className={`p-3.5 space-y-3 ${
                    isAbsent
                      ? 'bg-amber-50/40 dark:bg-amber-950/20'
                      : isDirty
                      ? 'bg-purple-50/40 dark:bg-purple-950/20'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-md bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200 text-[10px] font-extrabold shrink-0">
                          {serialNo}
                        </span>
                        <span>{std.name_bn}</span>
                        {isDirty && (
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" title="অসংরক্ষিত পরিবর্তন" />
                        )}
                      </p>
                      <span className="text-[10px] text-slate-400 font-mono block">
                        রোল: {std.roll_no} • {std.student_id}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isPendingDelete ? (
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/50">
                          মুছে ফেলা হবে
                        </span>
                      ) : isUntouchedBlank ? (
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-900">
                          অপ্রকাশিত
                        </span>
                      ) : (
                        <span className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${res.color} bg-slate-100 dark:bg-slate-900`}>
                          {res.grade} ({isAbsent ? '-' : res.gpa.toFixed(2)})
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenMarksheet(std)}
                        className="p-1.5 rounded-lg text-purple-600 bg-purple-50 dark:bg-slate-700 cursor-pointer"
                        title="মার্কশিট"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 items-center">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-1">লিখিত নম্বর</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        disabled={isReadOnlyMode || isAbsent}
                        value={isAbsent ? '' : writtenText}
                        placeholder={isAbsent ? '-' : 'লিখুন'}
                        onChange={(e) => handleScoreChange(std.id, 'written', e.target.value)}
                        className="w-full p-1.5 text-center text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 disabled:opacity-40 focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-1">MCQ নম্বর</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        disabled={isReadOnlyMode || isAbsent}
                        value={isAbsent ? '' : mcqText}
                        placeholder={isAbsent ? '-' : 'MCQ'}
                        onChange={(e) => handleScoreChange(std.id, 'mcq', e.target.value)}
                        className="w-full p-1.5 text-center text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 disabled:opacity-40 focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-1">মৌখিক/ব্যবহারিক</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        disabled={isReadOnlyMode || isAbsent}
                        value={isAbsent ? '' : vivaText}
                        placeholder={isAbsent ? '-' : 'লিখুন'}
                        onChange={(e) => handleScoreChange(std.id, 'viva', e.target.value)}
                        className="w-full p-1.5 text-center text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 disabled:opacity-40 focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <div className="text-center">
                      <span className="block text-[10px] font-bold text-slate-400 mb-1">
                        মোট ({toBengaliDigits(activeSubjFull)})
                      </span>
                      <span className="inline-block px-2.5 py-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/60 font-mono font-black text-xs text-purple-800 dark:text-purple-300">
                        {isAbsent ? 'অনুপস্থিত' : isUntouchedBlank || isPendingDelete ? '-' : total}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={isReadOnlyMode}
                        checked={isAbsent}
                        onChange={(e) => handleToggleAbsent(std.id, e.target.checked)}
                        className="rounded border-slate-300 text-amber-600 focus:ring-amber-500 w-3.5 h-3.5 cursor-pointer"
                      />
                      <span className={`text-[11px] font-bold ${isAbsent ? 'text-amber-700 dark:text-amber-300' : 'text-slate-500'}`}>
                        {isAbsent ? 'পরীক্ষায় অনুপস্থিত' : 'পরীক্ষায় উপস্থিত'}
                      </span>
                    </label>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table (>= 640px) */}
        <table className="hidden sm:table w-full text-xs text-left">
          <thead className="bg-purple-900 text-white font-bold border-b border-purple-950">
            <tr>
              <th className="p-3.5 text-center w-14">ক্রমিক</th>
              <th className="p-3.5 text-center w-16">রোল</th>
              <th className="p-3.5">শিক্ষার্থীর নাম</th>
              <th className="p-3.5 text-center w-24">অনুপস্থিত?</th>
              <th className="p-3.5 text-center w-24">লিখিত</th>
              <th className="p-3.5 text-center w-24">MCQ</th>
              <th className="p-3.5 text-center w-28">মৌখিক / ব্যবহারিক</th>
              <th className="p-3.5 text-center w-24">মোট ({toBengaliDigits(activeSubjFull)})</th>
              <th className="p-3.5 text-center w-32">লেটার গ্রেড</th>
              <th className="p-3.5 text-center w-24">জিপিএ (GPA)</th>
              <th className="p-3.5 text-right">মার্কশিট</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {classStudents.length === 0 ? (
              <tr>
                <td colSpan={11} className="p-8 text-center text-slate-400 dark:text-slate-500 text-xs">
                  এই শ্রেণিতে বর্তমানে কোনো শিক্ষার্থী নিবন্ধিত নেই। শিক্ষার্থী ব্যবস্থাপনা থেকে শিক্ষার্থী যুক্ত করুন।
                </td>
              </tr>
            ) : (
              paginatedStudents.map((std, idx) => {
                const serialNo = toBengaliDigits((safePage - 1) * marksPageSize + idx + 1);
                const row = marksState[std.id];
                const isAbsent = Boolean(row?.is_absent);
                const writtenText = row?.writtenText ?? '';
                const mcqText = row?.mcqText ?? '';
                const vivaText = row?.vivaText ?? '';
                const written = row?.written ?? 0;
                const mcq = row?.mcq ?? 0;
                const viva = row?.viva ?? 0;
                const isDirty = Boolean(dirtyMarksMap[std.id]);
                const isPendingDelete =
                  isDirty &&
                  !isAbsent &&
                  Boolean(row?.hasSavedRecord) &&
                  writtenText === '' &&
                  mcqText === '' &&
                  vivaText === '';
                const isUntouchedBlank =
                  !isAbsent && !row?.hasSavedRecord && writtenText === '' && mcqText === '' && vivaText === '';
                const total = isAbsent ? 0 : Math.round((written + mcq + viva) * 100) / 100;
                const res = calculateGradeAndPoint(total, isAbsent, activeSubjFull, isMadrasa, activeSubjPass);

                return (
                  <tr
                    key={std.id}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-700/40 ${
                      isAbsent
                        ? 'bg-amber-50/40 dark:bg-amber-950/20'
                        : isDirty
                        ? 'bg-purple-50/30 dark:bg-purple-950/15'
                        : ''
                    }`}
                  >
                    <td className="p-3.5 text-center font-bold text-slate-500 dark:text-slate-400">{serialNo}</td>
                    <td className="p-3.5 text-center font-bold font-mono text-slate-800 dark:text-slate-200">{std.roll_no}</td>
                    <td className="p-3.5 font-bold text-slate-900 dark:text-white">
                      <span className="inline-flex items-center gap-1.5">
                        <span>{std.name_bn}</span>
                        {isDirty && (
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" title="অসংরক্ষিত পরিবর্তন" />
                        )}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono block">{std.student_id}</span>
                    </td>
                    <td className="p-3.5 text-center">
                      <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 cursor-pointer hover:border-amber-400 transition-colors">
                        <input
                          type="checkbox"
                          disabled={isReadOnlyMode}
                          checked={isAbsent}
                          onChange={(e) => handleToggleAbsent(std.id, e.target.checked)}
                          className="rounded border-slate-300 text-amber-600 focus:ring-amber-500 w-3.5 h-3.5 cursor-pointer"
                        />
                        <span className={`text-[11px] font-bold ${isAbsent ? 'text-amber-700 dark:text-amber-300' : 'text-slate-500'}`}>
                          {isAbsent ? 'অনুপস্থিত' : 'উপস্থিত'}
                        </span>
                      </label>
                    </td>
                    <td className="p-3.5 text-center">
                      <input
                        type="text"
                        inputMode="decimal"
                        disabled={isReadOnlyMode || isAbsent}
                        value={isAbsent ? '' : writtenText}
                        placeholder={isAbsent ? '-' : 'লিখুন'}
                        onChange={(e) => handleScoreChange(std.id, 'written', e.target.value)}
                        className="w-20 p-1.5 text-center font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 disabled:opacity-40 disabled:cursor-not-allowed focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                      />
                    </td>
                    <td className="p-3.5 text-center">
                      <input
                        type="text"
                        inputMode="decimal"
                        disabled={isReadOnlyMode || isAbsent}
                        value={isAbsent ? '' : mcqText}
                        placeholder={isAbsent ? '-' : 'MCQ'}
                        onChange={(e) => handleScoreChange(std.id, 'mcq', e.target.value)}
                        className="w-18 p-1.5 text-center font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 disabled:opacity-40 disabled:cursor-not-allowed focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                      />
                    </td>
                    <td className="p-3.5 text-center">
                      <input
                        type="text"
                        inputMode="decimal"
                        disabled={isReadOnlyMode || isAbsent}
                        value={isAbsent ? '' : vivaText}
                        placeholder={isAbsent ? '-' : 'লিখুন'}
                        onChange={(e) => handleScoreChange(std.id, 'viva', e.target.value)}
                        className="w-20 p-1.5 text-center font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 disabled:opacity-40 disabled:cursor-not-allowed focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                      />
                    </td>
                    <td className="p-3.5 text-center font-bold text-sm font-mono text-purple-900 dark:text-purple-300">
                      {isAbsent ? (
                        <span className="text-xs text-amber-600 font-sans font-bold">অনুপস্থিত</span>
                      ) : isUntouchedBlank || isPendingDelete ? (
                        <span className="text-xs text-slate-400 font-sans">-</span>
                      ) : (
                        total
                      )}
                    </td>
                    <td
                      className={`p-3.5 text-center font-bold ${
                        isPendingDelete
                          ? 'text-rose-600'
                          : isUntouchedBlank
                          ? 'text-slate-400'
                          : res.color
                      }`}
                    >
                      {isPendingDelete ? 'মুছে ফেলা হবে' : isUntouchedBlank ? 'অপ্রকাশিত' : res.grade}
                    </td>
                    <td className="p-3.5 text-center font-bold font-mono text-slate-800 dark:text-slate-200">
                      {isAbsent || isUntouchedBlank || isPendingDelete ? (
                        <span className="text-xs text-slate-400">-</span>
                      ) : (
                        res.gpa.toFixed(2)
                      )}
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenMarksheet(std)}
                        className="p-1.5 rounded-lg text-purple-600 hover:bg-purple-50 dark:hover:bg-slate-700 cursor-pointer"
                        title="মার্কশিট ও ট্রান্সক্রিপ্ট প্রিন্ট"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Smart Pagination Footer for Marks Entry */}
        {classStudents.length > 0 && (
          <div className="p-3.5 bg-slate-50/80 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
              <span>প্রদর্শিত:</span>
              <select
                value={marksPageSize}
                onChange={(e) => {
                  setMarksPageSize(Number(e.target.value) as 25 | 50 | 100);
                  setMarksPage(1);
                }}
                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
              >
                <option value={25}>২৫ জন / পেজ</option>
                <option value={50}>৫০ জন / পেজ</option>
                <option value={100}>১০০ জন / পেজ</option>
              </select>
              <span className="font-mono">(মোট {classStudents.length} জন)</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setMarksPage(Math.max(1, safePage - 1))}
                className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 cursor-pointer"
              >
                পূর্ববর্তী
              </button>
              <span className="px-2.5 py-1 font-mono font-bold text-purple-700 dark:text-purple-300">
                পৃষ্ঠা {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setMarksPage(Math.min(totalPages, safePage + 1))}
                className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 cursor-pointer"
              >
                পরবর্তী
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
