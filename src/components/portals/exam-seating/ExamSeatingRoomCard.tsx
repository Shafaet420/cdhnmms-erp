import React, { useState } from 'react';
import { Building, Layers, Printer, Trash2, User } from 'lucide-react';
import { ExamSeatingPlan } from '../../../types';

interface ExamSeatingRoomCardProps {
  plan: ExamSeatingPlan;
  canManageSeatingPlans?: boolean;
  onOpenPrint: (plan: ExamSeatingPlan, type: 'gate_notice' | 'bench_stickers') => void;
  onDeletePlan: (planId: string) => void;
}

export const ExamSeatingRoomCard: React.FC<ExamSeatingRoomCardProps> = ({
  plan,
  canManageSeatingPlans = true,
  onOpenPrint,
  onDeletePlan,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const benchMap: Record<number, typeof plan.allocated_students> = {};
  plan.allocated_students.forEach((s) => {
    if (!benchMap[s.bench_no]) benchMap[s.bench_no] = [];
    benchMap[s.bench_no].push(s);
  });

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
      {/* Room Header */}
      <div className="p-5 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
            <Building className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{plan.room_no}</h3>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <span className="flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                <User className="w-3.5 h-3.5" />
                কক্ষ পরিদর্শক: {plan.invigilator_name || 'নির্ধারিত নয়'}
              </span>
              <span>•</span>
              <span>মোট বেঞ্চ: {plan.total_benches} টি</span>
              <span>•</span>
              <span>
                বরাদ্দকৃত পরীক্ষার্থী:{' '}
                <strong className="text-slate-800 dark:text-white">{plan.allocated_students.length} জন</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onOpenPrint(plan, 'gate_notice')}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
            title="দরজায় টানানোর গেট নোটিশ প্রিন্ট করুন"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>গেট নোটিশ প্রিন্ট</span>
          </button>

          <button
            onClick={() => onOpenPrint(plan, 'bench_stickers')}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="বেঞ্চের স্টিকার প্রিন্ট করুন"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>বেঞ্চ স্টিকার</span>
          </button>

          {canManageSeatingPlans &&
            (confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onDeletePlan(plan.id);
                    setConfirmDelete(false);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
                >
                  নিশ্চিত মুছুন
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold cursor-pointer transition-colors"
                >
                  বাতিল
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                title="মুছে ফেলুন"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            ))}
        </div>
      </div>

      {/* Visual Bench Matrix */}
      <div className="p-5">
        <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
          <span className="font-bold text-slate-700 dark:text-slate-300">
            আসন বিন্যাস ছক (Classroom Seating Layout)
          </span>
          <span className="text-[11px]">প্রতি বেঞ্চে {plan.capacity_per_bench} জন শিক্ষার্থী</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {Array.from({ length: plan.total_benches }, (_, idx) => {
            const benchNo = idx + 1;
            const benchStudents = benchMap[benchNo] || [];

            return (
              <div
                key={benchNo}
                className="bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-200 dark:border-slate-700/80 p-3 space-y-2 hover:border-emerald-400 transition-colors"
              >
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-1 text-[11px]">
                  <span className="font-bold text-emerald-800 dark:text-emerald-400">
                    বেঞ্চ {String(benchNo).padStart(2, '0')}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {benchStudents.length}/{plan.capacity_per_bench} সিট
                  </span>
                </div>

                <div className="space-y-1.5">
                  {benchStudents.map((st, sIdx) => {
                    const seatLabel = st.seat_position
                      ? st.seat_position.includes(' - ')
                        ? st.seat_position.split(' - ').slice(1).join(' - ')
                        : st.seat_position
                      : sIdx === 0
                      ? 'বাম পাশ'
                      : sIdx === benchStudents.length - 1
                      ? 'ডান পাশ'
                      : `আসন ${sIdx + 1}`;
                    return (
                      <div
                        key={`${st.student_id || st.roll_no || 'std'}-${benchNo}-${sIdx}`}
                        className="bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-black text-emerald-700 dark:text-emerald-400 font-mono">
                            রোল: {st.roll_no}
                          </span>
                          <span className="text-[10px] text-slate-400 truncate">
                            {seatLabel}
                          </span>
                        </div>
                        <div className="font-bold text-slate-800 dark:text-slate-100 truncate mt-0.5">
                          {st.student_name}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {st.class_name}
                        </div>
                      </div>
                    );
                  })}

                  {benchStudents.length === 0 && (
                    <div className="text-center py-3 text-[11px] text-slate-400 italic">খালি সিট</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
