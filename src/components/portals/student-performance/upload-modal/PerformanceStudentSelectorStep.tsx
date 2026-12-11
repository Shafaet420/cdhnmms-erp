import React from 'react';
import { Check, Search } from 'lucide-react';
import { Student } from '../../../../types';

interface PerformanceStudentSelectorStepProps {
  classes: any[];
  studentsForModal: Student[];
  formClassId: string;
  setFormClassId: (val: string) => void;
  formStudentIds: string[];
  onToggleStudentSelection: (studentId: string) => void;
  studentSearchInForm: string;
  setStudentSearchInForm: (val: string) => void;
}

export const PerformanceStudentSelectorStep: React.FC<PerformanceStudentSelectorStepProps> = ({
  classes,
  studentsForModal,
  formClassId,
  setFormClassId,
  formStudentIds,
  onToggleStudentSelection,
  studentSearchInForm,
  setStudentSearchInForm,
}) => {
  return (
    <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs">
            ১
          </div>
          <label className="font-black text-sm text-slate-900 dark:text-white">
            নির্দিষ্ট শিক্ষার্থী নির্বাচন করুন <span className="text-rose-500">*</span>
          </label>
        </div>
        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
          নির্বাচিত: {formStudentIds.length} জন শিক্ষার্থী
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            শ্রেণি ফিল্টার
          </label>
          <select
            value={formClassId}
            onChange={(e) => setFormClassId(e.target.value)}
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">সকল শ্রেণি</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name_bn}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            শিক্ষার্থীর নাম বা রোল দিয়ে খুঁজুন
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="নাম বা আইডি লিখুন..."
              value={studentSearchInForm}
              onChange={(e) => setStudentSearchInForm(e.target.value)}
              className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Students Selectable Grid */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-2xl p-2.5 bg-white dark:bg-slate-900 max-h-48 overflow-y-auto space-y-1">
        {studentsForModal.length === 0 ? (
          <p className="text-center text-slate-400 py-4 font-bold">কোনো শিক্ষার্থী পাওয়া যায়নি</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {studentsForModal.map((s) => {
              const isSelected = formStudentIds.includes(s.id);
              return (
                <div
                  key={s.id}
                  onClick={() => onToggleStudentSelection(s.id)}
                  className={`p-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-500 shadow-xs'
                      : 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={s.photo_url}
                      alt={s.name_bn}
                      className="w-7 h-7 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900 dark:text-white truncate block text-[11px]">
                        {s.name_bn}
                      </span>
                      <span className="text-[10px] text-slate-400 block font-mono">
                        রোল: {s.roll_no || '০১'} • {s.student_id}
                      </span>
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-emerald-600 text-white' : 'border border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
