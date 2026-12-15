import React from 'react';
import { BarChart3, Eye, Trophy } from 'lucide-react';
import { TabulationRowItem } from './examResultHelpers';

interface ExamTabulationAnalyticsProps {
  tabulationData: TabulationRowItem[];
  handleOpenMarksheet: (student: any) => void;
}

export const ExamTabulationAnalytics: React.FC<ExamTabulationAnalyticsProps> = ({
  tabulationData,
  handleOpenMarksheet,
}) => {
  const evaluatedList = tabulationData.filter((i) => i.enteredCount > 0);
  const passedList = evaluatedList.filter((i) => i.isPassed);
  const failedList = evaluatedList.filter((i) => !i.isPassed);

  return (
    <>
      {/* Metric Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
          <span className="text-[10px] font-bold text-slate-400 block mb-1">মোট শিক্ষার্থী</span>
          <span className="text-lg font-black font-mono text-slate-800 dark:text-white">
            {tabulationData.length} জন
          </span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/20">
          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 block mb-1">
            উত্তীর্ণ (Passed)
          </span>
          <span className="text-lg font-black font-mono text-emerald-700 dark:text-emerald-400">
            {passedList.length} জন
          </span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-rose-200 dark:border-rose-800/50 bg-rose-50/20">
          <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 block mb-1">
            অনুত্তীর্ণ (Failed)
          </span>
          <span className="text-lg font-black font-mono text-rose-700 dark:text-rose-400">
            {failedList.length} জন
          </span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-purple-200 dark:border-purple-800/50 bg-purple-50/20">
          <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400 block mb-1">
            সর্বোচ্চ প্রাপ্ত নম্বর
          </span>
          <span className="text-lg font-black font-mono text-purple-700 dark:text-purple-300">
            {tabulationData.length > 0 ? Math.max(...tabulationData.map((i) => i.totalObtained)) : 0}
          </span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-indigo-200 dark:border-indigo-800/50 bg-indigo-50/20">
          <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 block mb-1">পাসের হার</span>
          <span className="text-lg font-black font-mono text-indigo-700 dark:text-indigo-400">
            {evaluatedList.length > 0 ? Math.round((passedList.length / evaluatedList.length) * 100) : 0}%
          </span>
        </div>
      </div>

      {/* Top-3 Merit Podium & Grade Distribution Analytics */}
      {tabulationData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Top-3 Merit Podium */}
          <div className="lg:col-span-7 bg-gradient-to-br from-amber-50/80 via-white to-purple-50/60 dark:from-slate-800 dark:via-slate-800 dark:to-slate-900 p-4 rounded-2xl border border-amber-200/70 dark:border-slate-700 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-extrabold text-slate-800 dark:text-white flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-500" />
                সেরা ৩ মেধাবী শিক্ষার্থী সম্মাননা পডিয়াম (Top 3 Merit Showcase)
              </h4>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300">
                মেধা তালিকা
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {passedList
                .slice()
                .sort((a, b) => a.meritPosition - b.meritPosition)
                .slice(0, 3)
                .map((topItem) => {
                  const isFirst = topItem.meritPosition === 1;
                  const isSecond = topItem.meritPosition === 2;
                  return (
                    <div
                      key={topItem.student.id}
                      className={`p-3 rounded-xl border transition-all flex flex-col justify-between ${
                        isFirst
                          ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700/70 shadow-xs'
                          : isSecond
                          ? 'bg-slate-50/90 dark:bg-slate-800/80 border-slate-300 dark:border-slate-600'
                          : 'bg-orange-50/60 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800/60'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              isFirst
                                ? 'bg-amber-500 text-white'
                                : isSecond
                                ? 'bg-slate-600 text-white'
                                : 'bg-orange-600 text-white'
                            }`}
                          >
                            {isFirst ? '১ম স্থান (1st)' : isSecond ? '২য় স্থান (2nd)' : '৩য় স্থান (3rd)'}
                          </span>
                          <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">
                            রোল: {topItem.student.roll_no}
                          </span>
                        </div>
                        <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate" title={topItem.student.name_bn}>
                          {topItem.student.name_bn}
                        </p>
                        <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                          মোট: <strong className="text-purple-700 dark:text-purple-300">{topItem.totalObtained}</strong>/
                          {topItem.totalFull} • GPA:{' '}
                          <strong className="text-emerald-700 dark:text-emerald-400">{topItem.gpa.toFixed(2)}</strong> ({topItem.grade})
                        </p>
                      </div>
                      <button
                        onClick={() => handleOpenMarksheet(topItem.student)}
                        className="mt-2.5 w-full py-1 px-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-purple-50 dark:hover:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60 text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        ট্রান্সক্রিপ্ট ও সনদ
                      </button>
                    </div>
                  );
                })}
              {passedList.length === 0 && (
                <div className="col-span-3 text-center py-4 text-xs text-slate-400">
                  এখনো কোনো উত্তীর্ণ শিক্ষার্থীর মেধাক্রম তৈরি হয়নি।
                </div>
              )}
            </div>
          </div>

          {/* Grade Distribution Analytics Bar */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h4 className="text-xs font-extrabold text-slate-800 dark:text-white flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-purple-600" />
                  গ্রেড ভিত্তিক ফলাফল বিশ্লেষণ (Grade Breakdown)
                </h4>
                <span className="text-[10px] font-mono text-slate-400">
                  মূল্যায়িত {evaluatedList.length} / {tabulationData.length} জন
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {(['A+', 'A', 'A-', 'B', 'C', 'D', 'F'] as const).map((g) => {
                  const count = evaluatedList.filter(
                    (item) =>
                      g === 'F'
                        ? !item.isPassed || item.grade.startsWith('F')
                        : item.isPassed && item.grade.startsWith(g) && (g !== 'A' || item.grade === 'A' || item.grade.startsWith('A ('))
                  ).length;
                  const pct = evaluatedList.length > 0 ? Math.round((count / evaluatedList.length) * 100) : 0;
                  return (
                    <div
                      key={g}
                      className={`p-2 rounded-xl border ${
                        g === 'F'
                          ? 'bg-rose-50/60 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60'
                          : g === 'A+'
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
                          : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-black block ${
                          g === 'F'
                            ? 'text-rose-600 dark:text-rose-400'
                            : g === 'A+'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {g}
                      </span>
                      <span className="text-xs font-mono font-bold text-slate-900 dark:text-white block mt-0.5">
                        {count}
                      </span>
                      <span className="text-[9px] font-mono text-slate-400 block">{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Stacked Visual Progress Bar */}
            <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-700/60">
              <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden flex">
                <div
                  style={{
                    width: `${evaluatedList.length > 0 ? (passedList.length / evaluatedList.length) * 100 : 0}%`,
                  }}
                  className="bg-emerald-500 h-full transition-all duration-500"
                  title="উত্তীর্ণ (Passed)"
                />
                <div
                  style={{
                    width: `${evaluatedList.length > 0 ? (failedList.length / evaluatedList.length) * 100 : 0}%`,
                  }}
                  className="bg-rose-500 h-full transition-all duration-500"
                  title="অনুত্তীর্ণ (Failed)"
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
                <span>
                  গড় জিপিএ: {evaluatedList.length > 0 ? (evaluatedList.reduce((acc, cur) => acc + cur.gpa, 0) / evaluatedList.length).toFixed(2) : '0.00'}
                </span>
                <span>সর্বোচ্চ নম্বর: {Math.max(...tabulationData.map((i) => i.totalObtained), 0)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
