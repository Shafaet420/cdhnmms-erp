import React from 'react';
import {
  Building,
  Clock,
  Copy,
  Edit2,
  Filter,
  GraduationCap,
  LayoutGrid,
  Plus,
  Printer,
  Sparkles,
  Table as TableIcon,
  Trash2,
  Users,
} from 'lucide-react';
import { AcademicRoutine, Institution } from '../../../types';
import { DAYS_OF_WEEK, STANDARD_PERIOD_PRESETS } from './academicManagementHelpers';

interface AcademicRoutineControlsAndMatrixProps {
  institution: Institution;
  departments: any[];
  classes: any[];
  filteredClasses: any[];
  selectedDeptId: string;
  setSelectedDeptId: (val: string) => void;
  selectedClassId: string;
  setSelectedClassId: (val: string) => void;
  selectedDay: string;
  setSelectedDay: (val: string) => void;
  routineViewMode: 'matrix' | 'daily';
  setRoutineViewMode: (val: 'matrix' | 'daily') => void;
  selectedClassObj: any;
  selectedDeptObj: any;
  classRoutines: AcademicRoutine[];
  dailyRoutines: AcademicRoutine[];
  onPrintRoutine: () => void;
  onOpenCopyModal: () => void;
  onAutoGenerate: () => void;
  onResetClassRoutine: (day?: string) => void;
  onOpenAddModal: (presetDay?: string, presetPeriod?: number) => void;
  onOpenEditModal: (slot: AcademicRoutine) => void;
  onDeleteSlot: (id: string, name: string) => void;
}

export const AcademicRoutineControlsAndMatrix: React.FC<AcademicRoutineControlsAndMatrixProps> = ({
  institution,
  departments,
  classes,
  filteredClasses,
  selectedDeptId,
  setSelectedDeptId,
  selectedClassId,
  setSelectedClassId,
  selectedDay,
  setSelectedDay,
  routineViewMode,
  setRoutineViewMode,
  selectedClassObj,
  selectedDeptObj,
  classRoutines,
  dailyRoutines,
  onPrintRoutine,
  onOpenCopyModal,
  onAutoGenerate,
  onResetClassRoutine,
  onOpenAddModal,
  onOpenEditModal,
  onDeleteSlot,
}) => {
  return (
    <>
      {/* Controls Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Selectors: Department & Class */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" /> বিভাগ:
              </span>
              <select
                value={selectedDeptId}
                onChange={(e) => {
                  setSelectedDeptId(e.target.value);
                  const matching =
                    e.target.value === 'all'
                      ? classes
                      : classes.filter((c) => c.department === e.target.value);
                  if (matching.length > 0) {
                    setSelectedClassId(matching[0].id);
                  }
                }}
                className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">সকল বিভাগ (All Departments)</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name_bn}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                <GraduationCap className="w-3.5 h-3.5" /> শ্রেণি:
              </span>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {filteredClasses.length === 0 ? (
                  <option value="">কোনো শ্রেণি নেই</option>
                ) : (
                  filteredClasses.map((c) => {
                    const dept = departments.find((d) => d.id === c.department);
                    return (
                      <option key={c.id} value={c.id}>
                        {c.name_bn} {dept ? `(${dept.name_bn})` : ''}
                      </option>
                    );
                  })
                )}
              </select>
            </div>

            {selectedClassObj && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <span>শাখা: {(selectedClassObj.sections || []).join(', ') || 'ক'}</span>
                <span>• মোট স্লট: {classRoutines.length}টি</span>
              </span>
            )}
          </div>

          {/* View Switcher & Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle */}
            <div className="flex p-1 bg-slate-100 dark:bg-slate-700/60 rounded-xl">
              <button
                onClick={() => setRoutineViewMode('matrix')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  routineViewMode === 'matrix'
                    ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
                title="সাপ্তাহিক পূর্ণাঙ্গ টাইমটেবিল গ্রিড"
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span>সাপ্তাহিক গ্রিড</span>
              </button>
              <button
                onClick={() => setRoutineViewMode('daily')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  routineViewMode === 'daily'
                    ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
                title="দিনভিত্তিক কার্ড ভিউ"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>দৈনিক ভিউ</span>
              </button>
            </div>

            {/* Print Button */}
            <button
              onClick={onPrintRoutine}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-white transition-all flex items-center gap-1.5 border border-slate-200 dark:border-slate-600 shadow-2xs"
              title="অফিসিয়াল ক্লাস রুটিন প্রিন্ট / পিডিএফ ডাউনলোড"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
              <span>প্রিন্ট / পিডিএফ</span>
            </button>

            {/* Copy Button */}
            <button
              onClick={onOpenCopyModal}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 transition-all flex items-center gap-1.5 border border-amber-200 dark:border-amber-800"
              title="দিনের রুটিন অন্যান্য দিনে কপি করুন"
            >
              <Copy className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>রুটিন কপি</span>
            </button>

            {/* Auto-Generate Button */}
            <button
              onClick={onAutoGenerate}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 transition-all flex items-center gap-1.5 border border-indigo-200 dark:border-indigo-800"
              title="অটো-জেনারেট সাপ্তাহিক রুটিন"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>অটো রুটিন</span>
            </button>

            {/* Add New Slot Button */}
            <button
              onClick={() => onOpenAddModal()}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-all flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন পিরিয়ড</span>
            </button>
          </div>
        </div>

        {/* Daily View Day Selector */}
        {routineViewMode === 'daily' && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {DAYS_OF_WEEK.map((day) => {
                const dayCount = classRoutines.filter((r) => r.day_of_week === day).length;
                return (
                  <button
                    key={day}
                    onClick={() => setSelectedDay(day)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                      selectedDay === day
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    <span>{day}</span>
                    {dayCount > 0 && (
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                          selectedDay === day
                            ? 'bg-white/30 text-white'
                            : 'bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {dayCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => onOpenAddModal(selectedDay)}
                className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> এই দিনে পিরিয়ড যোগ করুন
              </button>
              {dailyRoutines.length > 0 && (
                <button
                  onClick={() => onResetClassRoutine(selectedDay)}
                  className="text-xs font-medium text-rose-500 hover:underline"
                >
                  দিনটি রিসেট করুন
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* VIEW 1: WEEKLY MASTER TIMETABLE MATRIX */}
      {routineViewMode === 'matrix' && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/40">
            <div className="flex items-center gap-2">
              <TableIcon className="w-4 h-4 text-emerald-600" />
              <span className="font-bold text-sm text-slate-900 dark:text-white">
                {selectedClassObj?.name_bn || 'শ্রেণি'} - সাপ্তাহিক পূর্ণাঙ্গ টাইমটেবিল গ্রিড
              </span>
              {selectedDeptObj && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                  {selectedDeptObj.name_bn}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-3">
              <span>
                সেশন: <strong>{institution.current_session || '২০২৬'}</strong>
              </span>
              <button
                onClick={() => onResetClassRoutine()}
                className="text-rose-500 hover:text-rose-700 text-xs font-bold transition-colors"
              >
                সম্পূর্ণ রুটিন রিসেট
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-slate-100/80 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                  <th className="p-3 w-28 text-center border-r border-slate-200 dark:border-slate-700">দিন / বার</th>
                  {STANDARD_PERIOD_PRESETS.map((preset) => (
                    <th key={preset.period} className="p-2.5 text-center border-r border-slate-200 dark:border-slate-700">
                      <div>{preset.label}</div>
                      <div className="text-[10px] font-normal text-slate-400 font-mono">
                        {preset.start} - {preset.end}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {DAYS_OF_WEEK.map((day) => {
                  const daySlots = classRoutines.filter((r) => r.day_of_week === day);

                  return (
                    <tr key={day} className="hover:bg-slate-50/60 dark:hover:bg-slate-700/30 transition-colors">
                      {/* Day column */}
                      <td className="p-3 font-bold text-center bg-slate-50 dark:bg-slate-900/60 text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700">
                        <span>{day}</span>
                        <div className="text-[10px] font-normal text-slate-400 mt-0.5">
                          {daySlots.length > 0 ? `${daySlots.length}টি ক্লাস` : 'ছুটি/ফাঁকা'}
                        </div>
                      </td>

                      {/* Period Columns */}
                      {STANDARD_PERIOD_PRESETS.map((preset) => {
                        const slot = daySlots.find((r) => r.period_no === preset.period);

                        return (
                          <td
                            key={preset.period}
                            className="p-2 border-r border-slate-200 dark:border-slate-700 align-top relative group min-h-[90px]"
                          >
                            {slot ? (
                              <div className="bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl p-2.5 transition-all group-hover:border-emerald-500 shadow-2xs space-y-1 relative">
                                {/* Action buttons on hover */}
                                <div className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 bg-white/90 dark:bg-slate-800/90 rounded-md p-0.5 shadow-xs">
                                  <button
                                    onClick={() => onOpenEditModal(slot)}
                                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded"
                                    title="সম্পাদনা"
                                  >
                                    <Edit2 className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => onDeleteSlot(slot.id, slot.subject_name)}
                                    className="p-1 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-600 rounded"
                                    title="মুছে ফেলুন"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>

                                <div className="font-bold text-slate-900 dark:text-white text-xs line-clamp-1 pr-6">
                                  {slot.subject_name}
                                </div>

                                <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1">
                                  <Users className="w-3 h-3 text-emerald-600 shrink-0" />
                                  <span className="truncate">{slot.teacher_name}</span>
                                </div>

                                <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 pt-1 border-t border-emerald-200/50 dark:border-emerald-800/30">
                                  <span className="font-mono">রুম: {slot.room_no}</span>
                                  <span className="font-mono">{slot.start_time}</span>
                                </div>
                              </div>
                            ) : (
                              <button
                                onClick={() => onOpenAddModal(day, preset.period)}
                                className="w-full h-full min-h-[64px] border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-500 rounded-xl flex flex-col items-center justify-center p-2 text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-all group/btn"
                              >
                                <Plus className="w-4 h-4 group-hover/btn:scale-125 transition-transform" />
                                <span className="text-[10px] font-bold opacity-0 group-hover/btn:opacity-100 transition-opacity">
                                  যুক্ত করুন
                                </span>
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: DAILY CARD VIEW */}
      {routineViewMode === 'daily' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {dailyRoutines.length === 0 ? (
            <div className="col-span-full p-12 text-center bg-white dark:bg-slate-800 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-400">
              <Clock className="w-12 h-12 mx-auto text-slate-300 mb-2" />
              <p className="font-bold text-sm text-slate-600 dark:text-slate-300">
                {selectedDay}-এ {selectedClassObj?.name_bn}-এর কোনো পিরিয়ড নির্ধারিত নেই
              </p>
              <p className="text-xs text-slate-400 mt-1 mb-4">
                নতুন পিরিয়ড যোগ করুন অথবা ১-ক্লিকে শনিবার/রবিবারের রুটিন কপি করে আনুন।
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => onOpenAddModal(selectedDay)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
                >
                  <Plus className="w-4 h-4" /> পিরিয়ড যোগ করুন
                </button>
                <button
                  onClick={onAutoGenerate}
                  className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border border-indigo-200"
                >
                  <Sparkles className="w-4 h-4" /> সম্পূর্ণ রুটিন তৈরি করুন
                </button>
              </div>
            </div>
          ) : (
            dailyRoutines.map((item) => (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs hover:border-emerald-500 dark:hover:border-emerald-500 transition-all space-y-3 relative group"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="px-2.5 py-0.5 rounded-full font-bold text-[11px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    {item.period_no}ম পিরিয়ড
                  </span>
                  <div className="flex items-center gap-1 text-[11px] text-slate-400 font-mono">
                    <Clock className="w-3.5 h-3.5 text-emerald-600" />
                    <span>
                      {item.start_time} - {item.end_time}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">{item.subject_name}</h3>
                  <p className="text-[11px] text-slate-400">{selectedClassObj?.name_bn}</p>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-700">
                  <p className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      শিক্ষক: <strong className="text-slate-900 dark:text-white">{item.teacher_name}</strong>
                    </span>
                  </p>
                  <p className="flex items-center gap-2 text-slate-500">
                    <Building className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>
                      রুম নম্বর: <strong>{item.room_no}</strong>
                    </span>
                  </p>
                </div>

                {/* Quick Edit & Delete */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">
                  <button
                    onClick={() => onOpenEditModal(item)}
                    className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <Edit2 className="w-3 h-3" /> সম্পাদনা
                  </button>
                  <button
                    onClick={() => onDeleteSlot(item.id, item.subject_name)}
                    className="text-xs font-bold text-rose-500 hover:underline flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> মুছে ফেলুন
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </>
  );
};
