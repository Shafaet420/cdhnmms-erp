import React from 'react';
import { AlertTriangle, CheckCircle2, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { AcademicClass, Exam, Teacher } from '../../../types';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

export interface SeatingRoomConfigRow {
  room_no: string;
  benches: number;
  per_bench: number;
  teacher_id?: string;
  teacher_name?: string;
}

interface ExamSeatingGeneratorModalProps {
  isMadrasa: boolean;
  exams: Exam[];
  classes: AcademicClass[];
  teachers: Teacher[];
  eligibleStudentsCount?: number;
  selectedExamId: string;
  setSelectedExamId: (id: string) => void;
  selectedClassIds: string[];
  onToggleClass: (classId: string) => void;
  roomsConfig: SeatingRoomConfigRow[];
  setRoomsConfig: React.Dispatch<React.SetStateAction<SeatingRoomConfigRow[]>>;
  onAddRoomRow: () => void;
  onRemoveRoomRow: (index: number) => void;
  onSubmit: (e: React.FormEvent) => void | Promise<void>;
  onClose: () => void;
}

export const ExamSeatingGeneratorModal: React.FC<ExamSeatingGeneratorModalProps> = ({
  isMadrasa,
  exams,
  classes,
  teachers,
  eligibleStudentsCount = 0,
  selectedExamId,
  setSelectedExamId,
  selectedClassIds,
  onToggleClass,
  roomsConfig,
  setRoomsConfig,
  onAddRoomRow,
  onRemoveRoomRow,
  onSubmit,
  onClose,
}) => {
  const { isSubmitting, runWithLock } = useSubmitLock();

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runWithLock(() => onSubmit(e));
  };

  const totalConfiguredSeats = roomsConfig.reduce(
    (sum, r) => sum + Math.max(1, Number(r.benches) || 1) * Math.max(1, Number(r.per_bench) || 2),
    0
  );
  const seatShortfall = Math.max(0, eligibleStudentsCount - totalConfiguredSeats);

  const invigilatorCounts = new Map<string, { name: string; count: number }>();
  roomsConfig.forEach((r) => {
    const tid = String(r.teacher_id || '').trim();
    if (!tid) return;
    const prev = invigilatorCounts.get(tid);
    invigilatorCounts.set(tid, {
      name: r.teacher_name || tid,
      count: (prev?.count || 0) + 1,
    });
  });
  const duplicateInvigilators = Array.from(invigilatorCounts.values())
    .filter((v) => v.count > 1)
    .map((v) => `${v.name} (${v.count}টি রুম)`);
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-600" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              স্বয়ংক্রিয় পরীক্ষার সিটিং প্ল্যান জেনারেটর
            </h3>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
          {/* Exam */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              পরীক্ষা নির্বাচন করুন:
            </label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title_bn || ex.title}
                </option>
              ))}
            </select>
          </div>

          {/* Class Selection */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              যেসব শ্রেণির শিক্ষার্থীদের আসন বণ্টন করবেন:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-2xl border border-slate-200 dark:border-slate-700">
              {classes.map((cls) => {
                const isSelected = selectedClassIds.includes(cls.id);
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => onToggleClass(cls.id)}
                    className={`p-2 rounded-xl border text-left font-bold transition-all flex items-center justify-between ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <span className="truncate">{cls.name_bn}</span>
                    {isSelected && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Rooms Configuration */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-700 dark:text-slate-300">
                পরীক্ষার হল রুম ও বেঞ্চ সংখ্যা কনফিগারেশন:
              </label>
              <button
                type="button"
                onClick={onAddRoomRow}
                className="px-2.5 py-1 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 rounded-lg text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-200"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>রুম যোগ করুন</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {roomsConfig.map((room, rIdx) => (
                <div
                  key={rIdx}
                  className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                >
                  <div className="sm:col-span-5">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      কক্ষ নাম / নম্বর:
                    </label>
                    <input
                      type="text"
                      value={room.room_no}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRoomsConfig((prev) =>
                          prev.map((r, i) => (i === rIdx ? { ...r, room_no: val } : r))
                        );
                      }}
                      className="w-full p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-bold text-xs text-slate-900 dark:text-white"
                      required
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      বেঞ্চ সংখ্যা:
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={room.benches}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(100, Number(e.target.value) || 1));
                        setRoomsConfig((prev) =>
                          prev.map((r, i) => (i === rIdx ? { ...r, benches: val } : r))
                        );
                      }}
                      className="w-full p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-mono text-center font-bold text-xs text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      {isMadrasa ? 'কক্ষ পরিদর্শক উস্তাদ:' : 'কক্ষ পরিদর্শক শিক্ষক:'}
                    </label>
                    <select
                      value={room.teacher_id || ''}
                      onChange={(e) => {
                        const tId = e.target.value;
                        const tObj = teachers.find((t) => t.teacher_id === tId);
                        setRoomsConfig((prev) =>
                          prev.map((r, i) =>
                            i === rIdx
                              ? { ...r, teacher_id: tId, teacher_name: tObj?.name_bn || 'কক্ষ পরিদর্শক' }
                              : r
                          )
                        );
                      }}
                      className="w-full p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-white"
                    >
                      {teachers.length === 0 ? (
                        <option value="">কোনো সক্রিয় শিক্ষক নেই</option>
                      ) : (
                        teachers.map((t) => (
                          <option key={t.teacher_id} value={t.teacher_id}>
                            {t.name_bn}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="sm:col-span-1 text-center">
                    {roomsConfig.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onRemoveRoomRow(rIdx)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg mt-3"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Pre-Generation Validation & Capacity Summary */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
              <span className="text-slate-700 dark:text-slate-300">
                নির্বাচিত সক্রিয় পরীক্ষার্থী: <strong className="text-slate-900 dark:text-white">{eligibleStudentsCount} জন</strong>
              </span>
              <span className={seatShortfall > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}>
                কনফিগারকৃত আসন: <strong>{totalConfiguredSeats} টি</strong>
              </span>
            </div>

            {seatShortfall > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/40 p-3 rounded-xl border border-amber-300 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                <span>
                  <strong>আসন স্বল্পতা সতর্কতা:</strong> নির্বাচিত শ্রেণিগুলোর জন্য আরও <strong>{seatShortfall}টি আসন</strong> প্রয়োজন। সব শিক্ষার্থীকে বসাতে নতুন রুম যোগ করুন অথবা বেঞ্চ সংখ্যা বাড়ান।
                </span>
              </div>
            )}

            {duplicateInvigilators.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/40 p-3 rounded-xl border border-amber-300 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                <span>
                  <strong>ডুপ্লিকেট পরিদর্শক সতর্কতা:</strong> একই পরিদর্শক একাধিক কক্ষে নির্ধারিত হয়েছেন — {duplicateInvigilators.join(', ')}। প্রতিটি কক্ষে আলাদা পরিদর্শক নির্বাচন করা উত্তম।
                </span>
              </div>
            )}

            <div className="bg-emerald-50 dark:bg-emerald-950/40 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>
                সিস্টেম স্বয়ংক্রিয়ভাবে শিক্ষার্থীদের শ্রেণি এবং রোল অনুযায়ী পাশাপাশি বিপরীত শ্রেণিতে বসিয়ে নকলমুক্ত পরীক্ষার উপযুক্ত আসন বিন্যাস তৈরি করবে।
              </span>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isSubmitting}
              label="সিটিং প্ল্যান তৈরি করুন"
              loadingLabel="তৈরি হচ্ছে..."
              className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs"
            />
          </div>
        </form>
      </div>
    </div>
  );
};
