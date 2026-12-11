import React from 'react';
import { Award, CheckCircle2, Eye } from 'lucide-react';
import { EvaluatedPromotionStudent } from './promotionEngineHelpers';

interface PromotionMatrixTableProps {
  sourceClass: any;
  defaultTargetClass: any;
  currentMode: string;
  classes: any[];
  filteredList: EvaluatedPromotionStudent[];
  hasEvaluatedStudents: boolean;
  canExecutePromotion?: boolean;
  duplicateRollStudentIds?: Set<string>;
  onStatusChange: (studentId: string, status: 'promoted' | 'retained' | 'conditional') => void;
  onTargetClassChange: (studentId: string, classId: string) => void;
  onRollChange: (studentId: string, val: string) => void;
  onOpenCertificate: (item: EvaluatedPromotionStudent) => void;
  onOpenConfirmModal: () => void;
}

export const PromotionMatrixTable: React.FC<PromotionMatrixTableProps> = ({
  sourceClass,
  defaultTargetClass,
  currentMode,
  classes,
  filteredList,
  hasEvaluatedStudents,
  canExecutePromotion = true,
  duplicateRollStudentIds,
  onStatusChange,
  onTargetClassChange,
  onRollChange,
  onOpenCertificate,
  onOpenConfirmModal,
}) => {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
      {/* Table Header Notice */}
      <div className="px-5 py-4 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base flex items-center gap-2">
            <Award className="w-4 h-4 text-purple-600" />
            <span>
              {sourceClass?.name_bn || sourceClass?.name} হতে {defaultTargetClass?.name_bn || defaultTargetClass?.name}
              -তে প্রমোশন রেজিস্টার
            </span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {currentMode === '4-semester'
              ? '৪টি সেমিস্টারের মোট নম্বরের ভিত্তিতে স্বয়ংক্রিয় সাজানো • সর্বোচ্চ নম্বর অনুযায়ী রোল ০১, ০২, ০৩ ধার্য করা হয়েছে'
              : 'শুধুমাত্র বার্ষিক/ফাইনাল পরীক্ষার প্রাপ্ত নম্বর ও জিপিএ এর ভিত্তিতে রোল ০১, ০২, ০৩ ধার্য করা হয়েছে (১ম/২য় টার্ম বাদ)'}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="px-3 py-1 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border border-purple-200">
            {currentMode === '4-semester' ? '৪ সেমিস্টার সমন্বিত হিসাব' : 'শুধু ফাইনাল পরীক্ষা হিসাব'}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-100 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700 uppercase tracking-wider text-[11px]">
            <tr>
              <th className="p-3 text-center w-16">মেধাক্রম</th>
              <th className="p-3 text-center w-16">বর্তমান রোল</th>
              <th className="p-3">শিক্ষার্থীর নাম ও আইডি</th>

              {currentMode === '4-semester' ? (
                <>
                  <th className="p-3 text-center">১ম সেমিস্টার</th>
                  <th className="p-3 text-center">২য় সেমিস্টার</th>
                  <th className="p-3 text-center">৩য় সেমিস্টার</th>
                  <th className="p-3 text-center">৪র্থ সেমিস্টার</th>
                  <th className="p-3 text-center bg-purple-50 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 font-extrabold">
                    ৪ সেমিস্টার যোগফল
                  </th>
                  <th className="p-3 text-center bg-purple-50 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 font-extrabold">
                    গড় জিপিএ
                  </th>
                </>
              ) : (
                <>
                  <th className="p-3 text-center bg-purple-50 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 font-extrabold">
                    বার্ষিক / ফাইনাল পরীক্ষা নম্বর
                  </th>
                  <th className="p-3 text-center bg-purple-50 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 font-extrabold">
                    ফাইনাল জিপিএ ও গ্রেড
                  </th>
                </>
              )}

              <th className="p-3 text-center w-36">প্রমোশন সিদ্ধান্ত</th>
              <th className="p-3 text-center w-40">উত্তীর্ণের শ্রেণি</th>
              <th className="p-3 text-center w-28 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-black">
                প্রস্তাবিত নতুন রোল
              </th>
              <th className="p-3 text-right">সনদপত্র</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {filteredList.length === 0 ? (
              <tr>
                <td colSpan={13} className="p-10 text-center text-slate-400">
                  কোনো শিক্ষার্থী পাওয়া যায়নি। শ্রেণি বা সার্চ কিওয়ার্ড পরিবর্তন করুন।
                </td>
              </tr>
            ) : (
              filteredList.map((item) => {
                const std = item.student;
                const is4Sem = currentMode === '4-semester';

                return (
                  <tr
                    key={std.id}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors ${
                      item.status === 'retained' ? 'bg-rose-50/20 dark:bg-rose-950/10' : ''
                    }`}
                  >
                    {/* Merit Rank */}
                    <td className="p-3 text-center">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-xl font-bold font-mono text-xs ${
                          item.meritPosition === 1
                            ? 'bg-amber-400 text-slate-950 font-black ring-2 ring-amber-300'
                            : item.meritPosition === 2
                            ? 'bg-slate-200 text-slate-800 font-extrabold'
                            : item.meritPosition === 3
                            ? 'bg-amber-100 text-amber-900 font-extrabold'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {item.meritPositionBn}
                      </span>
                    </td>

                    {/* Current Roll */}
                    <td className="p-3 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                      {std.roll_no}
                    </td>

                    {/* Name & ID */}
                    <td className="p-3">
                      <div className="font-bold text-slate-900 dark:text-white">{std.name_bn}</div>
                      <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                        <span>{std.student_id}</span>
                        {std.gender === 'Female' && (
                          <span className="px-1 rounded bg-pink-100 text-pink-700 text-[9px]">ছাত্রী</span>
                        )}
                      </div>
                    </td>

                    {/* Scores Breakdown */}
                    {is4Sem ? (
                      <>
                        <td className="p-3 text-center font-mono text-slate-700 dark:text-slate-300">{item.s1Total}</td>
                        <td className="p-3 text-center font-mono text-slate-700 dark:text-slate-300">{item.s2Total}</td>
                        <td className="p-3 text-center font-mono text-slate-700 dark:text-slate-300">{item.s3Total}</td>
                        <td className="p-3 text-center font-mono text-slate-700 dark:text-slate-300">{item.s4Total}</td>
                        <td className="p-3 text-center font-mono font-black text-sm text-purple-900 dark:text-purple-300 bg-purple-50/60 dark:bg-purple-950/20">
                          {item.evaluatedTotal}
                        </td>
                        <td className="p-3 text-center font-mono font-black text-xs text-purple-900 dark:text-purple-300 bg-purple-50/60 dark:bg-purple-950/20">
                          {item.evaluatedGpa.toFixed(2)}
                          <span className="block text-[9px] font-bold text-emerald-600">{item.grade}</span>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="p-3 text-center font-mono font-black text-sm text-purple-900 dark:text-purple-300 bg-purple-50/60 dark:bg-purple-950/20">
                          {item.evaluatedTotal}
                          <span className="block text-[9px] text-slate-400 font-sans">(শুধু বার্ষিক পরীক্ষা)</span>
                        </td>
                        <td className="p-3 text-center font-mono font-black text-xs text-purple-900 dark:text-purple-300 bg-purple-50/60 dark:bg-purple-950/20">
                          {item.evaluatedGpa.toFixed(2)}
                          <span className="block text-[10px] font-bold text-emerald-600">{item.grade}</span>
                        </td>
                      </>
                    )}

                    {/* Promotion Decision Dropdown */}
                    <td className="p-3 text-center">
                      <select
                        value={item.status}
                        onChange={(e) => onStatusChange(std.id, e.target.value as any)}
                        className={`w-full px-2 py-1 rounded-xl text-xs font-bold border transition-colors ${
                          item.status === 'promoted'
                            ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                            : item.status === 'conditional'
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : 'bg-rose-100 text-rose-900 border-rose-300'
                        }`}
                      >
                        <option value="promoted">উত্তীর্ণ (Promoted)</option>
                        <option value="conditional">শর্তসাপেক্ষ উত্তীর্ণ</option>
                        <option value="retained">একই ক্লাসে বহাল (Retained)</option>
                      </select>
                    </td>

                    {/* Target Class Dropdown */}
                    <td className="p-3 text-center">
                      <select
                        value={item.targetClassId}
                        onChange={(e) => onTargetClassChange(std.id, e.target.value)}
                        disabled={item.status === 'retained'}
                        className="w-full px-2 py-1 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 disabled:opacity-60"
                      >
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name_bn || c.name}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Proposed New Roll */}
                    <td className="p-3 text-center bg-emerald-50/40 dark:bg-emerald-950/20">
                      <input
                        type="text"
                        value={item.proposedRoll}
                        onChange={(e) => onRollChange(std.id, e.target.value)}
                        className={`w-16 mx-auto p-1.5 text-center font-black font-mono text-sm rounded-xl shadow-2xs outline-none ${
                          duplicateRollStudentIds?.has(std.id)
                            ? 'text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border-2 border-rose-500 ring-2 ring-rose-300'
                            : 'text-emerald-900 dark:text-emerald-200 bg-white dark:bg-slate-900 border-2 border-emerald-400 dark:border-emerald-600 focus:ring-2 focus:ring-emerald-500'
                        }`}
                      />
                      {duplicateRollStudentIds?.has(std.id) && (
                        <span className="block text-[9px] font-bold text-rose-600 mt-0.5">ডুপ্লিকেট রোল!</span>
                      )}
                    </td>

                    {/* Certificate Preview Button */}
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenCertificate(item)}
                        className="p-1.5 rounded-xl text-purple-600 hover:bg-purple-100 dark:hover:bg-slate-700 transition-colors"
                        title="প্রমোশন ও মেধা স্বীকৃতি সনদ দেখুন"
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
      </div>

      {/* Footer info bar */}
      <div className="p-4 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>
            প্রমোশন নিশ্চিত করার পূর্বে নতুন রোল নম্বর প্রয়োজনে পরিবর্তন করতে পারেন। অনুমোদন বাটনে ক্লিক করলে ডাটাবেজে
            স্থায়ীভাবে রোল ও শ্রেণি আপডেট হবে।
          </span>
        </div>

        {canExecutePromotion ? (
          <button
            type="button"
            onClick={onOpenConfirmModal}
            disabled={!hasEvaluatedStudents || Boolean(duplicateRollStudentIds && duplicateRollStudentIds.size > 0)}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-bold flex items-center gap-2 shadow-md transition-all whitespace-nowrap cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>প্রমোশন কার্যকর ও নতুন রোল অনুমোদন</span>
          </button>
        ) : (
          <span className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-bold whitespace-nowrap">
            প্রিন্সিপাল / অ্যাডমিন অনুমোদন প্রয়োজন
          </span>
        )}
      </div>
    </div>
  );
};
