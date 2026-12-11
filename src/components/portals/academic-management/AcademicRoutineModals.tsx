import React from 'react';
import { AlertTriangle, Clock, Copy, X } from 'lucide-react';
import { AcademicRoutine } from '../../../types';
import { DAYS_OF_WEEK, STANDARD_PERIOD_PRESETS } from './academicManagementHelpers';

interface AcademicRoutineModalsProps {
  isMadrasa: boolean;
  classes: any[];
  classSubjects: any[];
  teachers: any[];
  showAddEditModal: boolean;
  setShowAddEditModal: (open: boolean) => void;
  editingSlot: AcademicRoutine | null;
  teacherConflict: AcademicRoutine | null | undefined;
  roomConflict: AcademicRoutine | null | undefined;
  formClassId: string;
  setFormClassId: (val: string) => void;
  formDay: string;
  setFormDay: (val: string) => void;
  formPeriod: number;
  setFormPeriod: (val: number) => void;
  formStartTime: string;
  setFormStartTime: (val: string) => void;
  formEndTime: string;
  setFormEndTime: (val: string) => void;
  formSubject: string;
  setFormSubject: (val: string) => void;
  formTeacher: string;
  setFormTeacher: (val: string) => void;
  formRoom: string;
  setFormRoom: (val: string) => void;
  onSaveRoutineSlot: () => void;
  showCopyModal: boolean;
  setShowCopyModal: (open: boolean) => void;
  copySourceDay: string;
  setCopySourceDay: (val: string) => void;
  copyTargetDays: string[];
  setCopyTargetDays: React.Dispatch<React.SetStateAction<string[]>>;
  onExecuteCopy: () => void;
}

export const AcademicRoutineModals: React.FC<AcademicRoutineModalsProps> = ({
  isMadrasa,
  classes,
  classSubjects,
  teachers,
  showAddEditModal,
  setShowAddEditModal,
  editingSlot,
  teacherConflict,
  roomConflict,
  formClassId,
  setFormClassId,
  formDay,
  setFormDay,
  formPeriod,
  setFormPeriod,
  formStartTime,
  setFormStartTime,
  formEndTime,
  setFormEndTime,
  formSubject,
  setFormSubject,
  formTeacher,
  setFormTeacher,
  formRoom,
  setFormRoom,
  onSaveRoutineSlot,
  showCopyModal,
  setShowCopyModal,
  copySourceDay,
  setCopySourceDay,
  copyTargetDays,
  setCopyTargetDays,
  onExecuteCopy,
}) => {
  return (
    <>
      {showAddEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  {editingSlot ? 'ক্লাস রুটিন স্লট সম্পাদনা' : 'নতুন ক্লাস পিরিয়ড যুক্ত করুন'}
                </h3>
              </div>
              <button
                onClick={() => setShowAddEditModal(false)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Conflict Warnings */}
            {teacherConflict && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">শিক্ষক কনফ্লিক্ট সতর্কতা:</span> {teacherConflict.teacher_name} ইতিমধ্যে{' '}
                  {teacherConflict.day_of_week} {teacherConflict.start_time}-এ{' '}
                  {classes.find((c) => c.id === teacherConflict.class_id)?.name_bn || 'অন্য ক্লাসে'} ক্লাস নিচ্ছেন!
                </div>
              </div>
            )}

            {roomConflict && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">রুম কনফ্লিক্ট সতর্কতা:</span> রুম নং {formRoom} এ এই সময়ে অন্য একটি ক্লাস নির্ধারিত রয়েছে।
                </div>
              </div>
            )}

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">শ্রেণি</label>
                  <select
                    value={formClassId}
                    onChange={(e) => setFormClassId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-medium outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name_bn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">বার / দিন</label>
                  <select
                    value={formDay}
                    onChange={(e) => setFormDay(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-medium outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Period Quick Select */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  পিরিয়ড নম্বর ও পূর্বনির্ধারিত সময়
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {STANDARD_PERIOD_PRESETS.map((preset) => (
                    <button
                      key={preset.period}
                      type="button"
                      onClick={() => {
                        setFormPeriod(preset.period);
                        setFormStartTime(preset.start);
                        setFormEndTime(preset.end);
                      }}
                      className={`p-2 rounded-xl text-center border transition-all ${
                        formPeriod === preset.period
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="font-bold text-[11px]">{preset.label}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{preset.start}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Timings */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">শুরুর সময়</label>
                  <input
                    type="text"
                    value={formStartTime}
                    onChange={(e) => setFormStartTime(e.target.value)}
                    placeholder="যেমন: ০৮:০০ AM"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">শেষের সময়</label>
                  <input
                    type="text"
                    value={formEndTime}
                    onChange={(e) => setFormEndTime(e.target.value)}
                    placeholder="যেমন: ০৮:৪৫ AM"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Subject Selection */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">পাঠ্য বিষয়</label>
                <div className="flex gap-2">
                  <select
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-medium outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">বিষয় নির্বাচন করুন...</option>
                    {classSubjects.map((sub) => (
                      <option key={sub.id} value={sub.name_bn}>
                        {sub.name_bn} ({sub.code})
                      </option>
                    ))}
                    {isMadrasa && <option value="দ্বীনিয়াত ও মাসনূন দুয়া">দ্বীনিয়াত ও মাসনূন দুয়া</option>}
                    <option value="হাতের লেখা ও চিত্রাঙ্কন">হাতের লেখা ও চিত্রাঙ্কন</option>
                    <option value="সাপ্তাহিক মূল্যায়ন ও বিশেষ কুইজ">সাপ্তাহিক মূল্যায়ন ও বিশেষ কুইজ</option>
                    <option value="টিফিন / মধ্যাহ্ন বিরতি">টিফিন / মধ্যাহ্ন বিরতি</option>
                  </select>
                </div>
              </div>

              {/* Teacher & Room */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    দায়িত্বপ্রাপ্ত শিক্ষক
                  </label>
                  <select
                    value={formTeacher}
                    onChange={(e) => setFormTeacher(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-medium outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">শিক্ষক নির্বাচন...</option>
                    {formTeacher &&
                      formTeacher !== 'নির্ধারিত নয়' &&
                      !teachers.some((t) => t.name_bn === formTeacher) && (
                        <option value={formTeacher}>{formTeacher}</option>
                      )}
                    {teachers.map((t) => (
                      <option key={t.id} value={t.name_bn}>
                        {t.name_bn} ({t.designation})
                      </option>
                    ))}
                    <option value="নির্ধারিত নয়">নির্ধারিত নয়</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">রুম / কক্ষ নম্বর</label>
                  <input
                    type="text"
                    value={formRoom}
                    onChange={(e) => setFormRoom(e.target.value)}
                    placeholder="যেমন: ১০১"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-medium outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setShowAddEditModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={onSaveRoutineSlot}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
              >
                {editingSlot ? 'পরিবর্তন সংরক্ষণ করুন' : 'রুটিনে যুক্ত করুন'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: COPY DAY ROUTINE */}
      {showCopyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <Copy className="w-5 h-5 text-amber-600" />
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  দিনের রুটিন অন্য দিনে কপি করুন
                </h3>
              </div>
              <button
                onClick={() => setShowCopyModal(false)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              একটি দিনের রুটিনের সকল পিরিয়ড এক ক্লিকে অন্যান্য দিনে রেপ্লিকেট করুন।
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  উৎস দিন (যেখান থেকে কপি হবে)
                </label>
                <select
                  value={copySourceDay}
                  onChange={(e) => {
                    const nextSource = e.target.value;
                    setCopySourceDay(nextSource);
                    setCopyTargetDays((prev) => prev.filter((d) => d !== nextSource));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold outline-none"
                >
                  {DAYS_OF_WEEK.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  লক্ষ্য দিনসমূহ (যেসব দিনে কপি বসবে)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {DAYS_OF_WEEK.filter((d) => d !== copySourceDay).map((day) => {
                    const isChecked = copyTargetDays.includes(day);
                    return (
                      <label
                        key={day}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-all ${
                          isChecked
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 font-bold'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setCopyTargetDays([...copyTargetDays, day]);
                            } else {
                              setCopyTargetDays(copyTargetDays.filter((d) => d !== day));
                            }
                          }}
                          className="rounded text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>{day}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setShowCopyModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={onExecuteCopy}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs"
              >
                কপি সম্পাদন করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
