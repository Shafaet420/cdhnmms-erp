import React from 'react';
import { Lock, Sparkles } from 'lucide-react';
import { TabulationRowItem } from './examResultHelpers';

interface ExamAiRemarksTabProps {
  exams: any[];
  classes: any[];
  selectedExamId: string;
  setSelectedExamId: (id: string) => void;
  selectedClassId: string;
  setSelectedClassId: (id: string) => void;
  isMadrasa: boolean;
  isExamLocked?: boolean;
  canEnterMarks?: boolean;
  tabulationData: TabulationRowItem[];
  draftRemarks?: Record<string, string>;
  getActiveRemarkValue: (studentId: string, altStudentId?: string) => string;
  setDraftRemarks: React.Dispatch<React.SetStateAction<Record<string, string>>>;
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
  handleOpenMarksheet: (student: any) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const ExamAiRemarksTab: React.FC<ExamAiRemarksTabProps> = ({
  exams,
  classes,
  selectedExamId,
  setSelectedExamId,
  selectedClassId,
  setSelectedClassId,
  isMadrasa,
  isExamLocked = false,
  canEnterMarks = true,
  tabulationData,
  draftRemarks = {},
  getActiveRemarkValue,
  setDraftRemarks,
  saveExamRemark,
  saveExamRemarksBatch,
  handleOpenMarksheet,
  showToast,
}) => {
  const isReadOnly = isExamLocked || !canEnterMarks;
  const evaluatedStudents = tabulationData.filter((t) => t.enteredCount > 0);
  const passedStudents = evaluatedStudents.filter((t) => t.isPassed);
  const passRate = evaluatedStudents.length > 0 ? Math.round((passedStudents.length / evaluatedStudents.length) * 100) : 0;
  const gpa5Count = evaluatedStudents.filter((t) => t.gpa >= 5).length;

  const handleGenerateAllRemarks = async () => {
    if (isReadOnly) {
      showToast(
        isExamLocked
          ? 'পরীক্ষা লক বা প্রকাশিত অবস্থায় মন্তব্য পরিবর্তন করা যাবে না।'
          : 'মন্তব্য সম্পাদনার অনুমতি আপনার নেই।',
        'warning'
      );
      return;
    }
    if (evaluatedStudents.length === 0) {
      showToast('মন্তব্য তৈরি করার জন্য এই শ্রেণিতে কোনো মূল্যায়িত শিক্ষার্থী পাওয়া যায়নি।', 'warning');
      return;
    }
    const entries: Array<{ studentId: string; altStudentId?: string; remark: string }> = [];
    const nextDrafts: Record<string, string> = {};
    evaluatedStudents.forEach((item) => {
      const name = item.student.name_bn;
      let text = '';
      if (item.isPassed && item.gpa >= 5) {
        text = isMadrasa
          ? `মাশাআল্লাহ! হিফজ, আরবি ব্যাকরণ ও পাঠ্য বিষয়ে ${name} অনন্য মেধার স্বাক্ষর রেখেছে। মেধার এ ধারাবাহিকতা বজায় রাখার পরামর্শ দেওয়া হলো।`
          : `অভিনন্দন! সকল পাঠ্য বিষয়ে ${name} অনন্য মেধার স্বাক্ষর রেখেছে। মেধার এ ধারাবাহিকতা বজায় রাখার পরামর্শ দেওয়া হলো।`;
      } else if (item.isPassed && item.gpa >= 4) {
        text = `${name}-এর ফলাফল অত্যন্ত প্রশংসনীয় ও আশাব্যঞ্জক। নিয়মিত অনুশীলন অব্যাহত রাখলে সে আরও শীর্ষস্থান অর্জন করতে পারবে।`;
      } else if (item.isPassed && item.gpa >= 3) {
        text = isMadrasa
          ? `ফলাফল সন্তোষজনক। তবে গণিত, ইংরেজি ও তাজবীদের বিশুদ্ধতায় আরও সজাগ হওয়া এবং দৈনিক অন্তত ২ ঘণ্টা রিভিশন দেওয়া বাঞ্ছনীয়।`
          : `ফলাফল সন্তোষজনক। তবে গণিত, ইংরেজি ও বিজ্ঞান বিষয়ে আরও মনোযোগী হওয়া এবং দৈনিক অন্তত ২ ঘণ্টা রিভিশন দেওয়া বাঞ্ছনীয়।`;
      } else if (item.isPassed) {
        text = `${name} পরীক্ষায় উত্তীর্ণ হয়েছে। আরও ভালো ফলাফলের জন্য নিয়মিত অনুশীলন ও শিক্ষকদের দিকনির্দেশনা অনুসরণ করা প্রয়োজন।`;
      } else {
        text = `পড়াশোনায় বিশেষ মনোযোগ ও নিয়মিত উপস্থিতি বৃদ্ধি প্রয়োজন। দুর্বল বিষয়গুলোতে শিক্ষক ও অভিভাবকের যৌথ তত্ত্বাবধান অপরিহার্য।`;
      }
      entries.push({
        studentId: item.student.id,
        altStudentId: item.student.student_id,
        remark: text,
      });
      nextDrafts[`${selectedExamId}::${item.student.id}`] = text;
    });
    const ok = await saveExamRemarksBatch(selectedExamId, entries);
    if (ok === false) return;
    setDraftRemarks((prev) => ({ ...prev, ...nextDrafts }));
    showToast(
      `✨ মূল্যায়িত ${evaluatedStudents.length} জন শিক্ষার্থীর জন্য পরীক্ষা-ভিত্তিক মন্তব্য সার্ভারে সংরক্ষিত হয়েছে!`,
      'success'
    );
  };

  const handleSaveSingleRemark = async (
    studentId: string,
    studentName: string,
    altStudentId?: string,
    fallbackRemark?: string
  ) => {
    if (isReadOnly) {
      showToast(
        isExamLocked
          ? 'পরীক্ষা লক বা প্রকাশিত অবস্থায় মন্তব্য পরিবর্তন করা যাবে না।'
          : 'মন্তব্য সংরক্ষণের অনুমতি আপনার নেই।',
        'warning'
      );
      return;
    }
    const draftKey = `${selectedExamId}::${studentId}`;
    const hasExplicitDraft = Object.prototype.hasOwnProperty.call(draftRemarks, draftKey);
    const rawValue = hasExplicitDraft
      ? draftRemarks[draftKey]
      : getActiveRemarkValue(studentId, altStudentId) || fallbackRemark || '';
    const remark = rawValue.trim();
    if (!remark) {
      showToast('মন্তব্য ফাঁকা রাখা যাবে না।', 'error');
      return;
    }
    const ok = await saveExamRemark(selectedExamId, studentId, remark, altStudentId);
    if (ok === false) return;
    setDraftRemarks((prev) => ({ ...prev, [`${selectedExamId}::${studentId}`]: remark }));
    showToast(`✅ ${studentName}-এর ফলাফল মন্তব্য সার্ভারে ও ট্রান্সক্রিপ্টে সংরক্ষিত হয়েছে।`, 'success');
  };

  return (
    <div className="space-y-6">
      {isReadOnly && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="font-bold">
            {isExamLocked
              ? 'এই পরীক্ষার ফলাফল লক বা প্রকাশিত অবস্থায় রয়েছে — মন্তব্য এখন কেবল প্রদর্শনযোগ্য (Read-only)। পরিবর্তনের জন্য অধ্যক্ষের আনলক প্রয়োজন।'
              : 'আপনার রোলের জন্য মন্তব্য সম্পাদনা সীমাবদ্ধ — কেবল দেখার অনুমতি রয়েছে।'}
          </span>
        </div>
      )}
      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">পরীক্ষা নির্বাচন:</label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="p-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title_bn || ex.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">শ্রেণি নির্বাচন:</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="p-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
            >
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name_bn}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto justify-end">
          <button
            onClick={handleGenerateAllRemarks}
            disabled={isReadOnly}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold shadow-md hover:shadow-lg transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>১-ক্লিক সকল শিক্ষার্থীর এআই মন্তব্য তৈরি করুন</span>
          </button>
        </div>
      </div>

      {/* Performance Analytics KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-emerald-50 dark:bg-emerald-950/40 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800">
          <span className="text-[11px] font-bold text-emerald-700 uppercase">মূল্যায়িত শিক্ষার্থী</span>
          <p className="text-2xl font-black text-emerald-950 dark:text-emerald-100 mt-1">{evaluatedStudents.length} জন</p>
          <p className="text-[10px] text-emerald-600 mt-0.5">মোট {tabulationData.length} জনের মধ্যে</p>
        </div>

        <div className="bg-purple-50 dark:bg-purple-950/40 p-4 rounded-2xl border border-purple-200 dark:border-purple-800">
          <span className="text-[11px] font-bold text-purple-700 uppercase">
            {isMadrasa ? 'জিপিএ ৫ (মুমতাজ / A+)' : 'জিপিএ ৫ (A+)'}
          </span>
          <p className="text-2xl font-black text-purple-950 dark:text-purple-100 mt-1">{gpa5Count} জন</p>
          <p className="text-[10px] text-purple-600 mt-0.5">সর্বোচ্চ গ্রেড প্রাপ্ত</p>
        </div>

        <div className="bg-blue-50 dark:bg-blue-950/40 p-4 rounded-2xl border border-blue-200 dark:border-blue-800">
          <span className="text-[11px] font-bold text-blue-700 uppercase">পাসের হার (%)</span>
          <p className="text-2xl font-black text-blue-950 dark:text-blue-100 mt-1">{passRate}%</p>
          <p className="text-[10px] text-blue-600 mt-0.5">উত্তীর্ণ: {passedStudents.length} জন</p>
        </div>

        <div className="bg-amber-50 dark:bg-amber-950/40 p-4 rounded-2xl border border-amber-200 dark:border-amber-800">
          <span className="text-[11px] font-bold text-amber-700 uppercase">মন্তব্য স্থিতি</span>
          <p className="text-2xl font-black text-amber-950 dark:text-amber-100 mt-1">
            {tabulationData.filter((t) => Boolean(getActiveRemarkValue(t.student.id, t.student.student_id))).length} /{' '}
            {tabulationData.length}
          </p>
          <p className="text-[10px] text-amber-600 mt-0.5">ট্রান্সক্রিপ্টে প্রিন্টযোগ্য</p>
        </div>
      </div>

      {/* Students AI Remarks Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <span>শিক্ষার্থীভিত্তিক পারফরম্যান্স ও এআই শিক্ষক মন্তব্য তালিকা</span>
          </h3>
          <span className="text-xs text-slate-500 font-medium">
            স্বয়ংক্রিয়ভাবে গ্রেড, প্রাপ্ত নম্বর ও মেধার ভিত্তিতে প্রস্তুত
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 font-bold border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3 text-center">মেধাক্রম</th>
                <th className="px-4 py-3">শিক্ষার্থীর বিবরণ</th>
                <th className="px-4 py-3 text-center">প্রাপ্ত নম্বর ও জিপিএ</th>
                <th className="px-4 py-3 text-center">লেটার গ্রেড</th>
                <th className="px-4 py-3 w-1/2">এআই পেডাগজিক্যাল মন্তব্য (সম্পাদনাযোগ্য)</th>
                <th className="px-4 py-3 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {tabulationData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400 text-xs">
                    এই শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি।
                  </td>
                </tr>
              ) : tabulationData.map((item) => {
                const draftKey = `${selectedExamId}::${item.student.id}`;
                const hasExplicitDraft = Object.prototype.hasOwnProperty.call(draftRemarks, draftKey);
                const savedOrDraft = getActiveRemarkValue(item.student.id, item.student.student_id);
                const autoFallbackRemark =
                  item.enteredCount === 0
                    ? ''
                    : item.isPassed && item.gpa >= 5
                    ? isMadrasa
                      ? `মাশাআল্লাহ! হিফজ ও পাঠ্য বিষয়ে ${item.student.name_bn} অনন্য মেধার স্বাক্ষর রেখেছে। একাগ্রতা প্রশংসনীয়।`
                      : `সকল পাঠ্য বিষয়ে ${item.student.name_bn} অনন্য মেধার স্বাক্ষর রেখেছে। একাগ্রতা প্রশংসনীয়।`
                    : item.isPassed && item.gpa >= 4
                    ? `${item.student.name_bn}-এর ফলাফল চমৎকার ও আশাব্যঞ্জক। নিয়মিত অনুশীলন অব্যাহত রাখুন।`
                    : item.isPassed && item.gpa >= 3
                    ? `ফলাফল ভালো। তবে গণিত ও ইংরেজি বিষয়ে নিয়মিত রিভিশন এবং হোমওয়ার্কে আরও সচেতনতা প্রয়োজন।`
                    : item.isPassed
                    ? `${item.student.name_bn} পরীক্ষায় উত্তীর্ণ হয়েছে। আরও ভালো ফলাফলের জন্য নিয়মিত অনুশীলন প্রয়োজন।`
                    : `শ্রেণিকক্ষে উপস্থিতি ও পড়াশোনায় বিশেষ যত্ন প্রয়োজন। দুর্বল বিষয়গুলোতে শিক্ষকের দিকনির্দেশনা গ্রহণ করুন।`;
                const currentRemark = hasExplicitDraft
                  ? draftRemarks[draftKey]
                  : savedOrDraft || autoFallbackRemark;

                return (
                  <tr key={item.student.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-750 transition-colors">
                    <td className="px-4 py-3 text-center font-black font-mono text-emerald-700 dark:text-emerald-400 text-sm">
                      {item.meritPosition > 0 ? `#${item.meritPosition}` : '-'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 dark:text-white">{item.student.name_bn}</div>
                      <div className="text-[11px] text-slate-500">
                        রোল: {item.student.roll_no} | আইডি: {item.student.student_id}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="font-bold font-mono text-slate-900 dark:text-white">
                        {item.enteredCount === 0 ? 'অপ্রকাশিত' : `${item.totalObtained} / ${item.totalFull}`}
                      </div>
                      <div className="text-[11px] font-black text-purple-600 font-mono">
                        {item.enteredCount === 0 ? 'GPA -' : `GPA ${item.gpa.toFixed(2)}`}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-black ${
                          item.enteredCount === 0
                            ? 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300'
                            : !item.isPassed
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
                            : item.gpa >= 5
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                            : item.gpa >= 4
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200'
                            : item.gpa >= 3
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {item.grade.split(' ')[0]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <textarea
                        rows={2}
                        value={currentRemark}
                        disabled={isReadOnly}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftRemarks((prev) => ({
                            ...prev,
                            [`${selectedExamId}::${item.student.id}`]: val,
                          }));
                        }}
                        className="w-full p-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 disabled:opacity-65 disabled:cursor-not-allowed focus:outline-emerald-600 font-medium text-slate-800 dark:text-slate-200"
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          disabled={isReadOnly}
                          onClick={() =>
                            handleSaveSingleRemark(
                              item.student.id,
                              item.student.name_bn,
                              item.student.student_id,
                              autoFallbackRemark
                            )
                          }
                          className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-xs"
                          title={isReadOnly ? 'সম্পাদনা বন্ধ রয়েছে' : 'মন্তব্য সংরক্ষণ করুন'}
                        >
                          সংরক্ষণ
                        </button>
                        <button
                          onClick={() => handleOpenMarksheet(item.student)}
                          className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold transition-all cursor-pointer"
                          title="মার্কশিট দেখুন"
                        >
                          মার্কশিট
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
