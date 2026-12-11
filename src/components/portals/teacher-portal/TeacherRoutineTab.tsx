import React, { useState, useRef, useMemo } from 'react';
import { AcademicClass, AcademicRoutine, Institution, Teacher } from '../../../types';
import { printElement } from '../../../utils/printUtils';
import { Clock, Printer } from 'lucide-react';
import {
  ROUTINE_WEEKDAYS_BN,
  doesRoutineMatchTeacher,
  getDefaultRoutineWeekdayBn,
  sortTeacherRoutines,
} from './teacherPortalHelpers';

interface TeacherRoutineTabProps {
  teacher: Teacher;
  institution: Institution;
  isMadrasa: boolean;
  routines: AcademicRoutine[];
  classes: AcademicClass[];
}

export const TeacherRoutineTab: React.FC<TeacherRoutineTabProps> = ({
  teacher,
  institution,
  isMadrasa,
  routines,
  classes,
}) => {
  const [selectedTeacherRoutineDay, setSelectedTeacherRoutineDay] = useState<string>(() =>
    getDefaultRoutineWeekdayBn()
  );
  const teacherRoutinePrintRef = useRef<HTMLDivElement>(null);

  const teacherRoutines = useMemo(
    () => sortTeacherRoutines((routines || []).filter((r) => doesRoutineMatchTeacher(r, teacher))),
    [routines, teacher]
  );

  const assignedClassIds = Array.from(new Set(teacherRoutines.map((r) => r.class_id)));
  const assignedClassObjs = classes.filter((c) => assignedClassIds.includes(c.id));

  const daySlots = teacherRoutines
    .filter((r) => r.day_of_week === selectedTeacherRoutineDay)
    .sort((a, b) => (Number(a.period_no) || 0) - (Number(b.period_no) || 0));

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-6 animate-in slide-in-from-bottom-2">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-700 gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 rounded-xl">
            <Clock size={24} />
          </div>
          <div>
            <h3 className="font-bold text-lg text-slate-800 dark:text-slate-200">
              আমার সাপ্তাহিক পাঠদান সূচি ও রুটিন
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              সাপ্তাহিক মোট ক্লাস: <strong className="text-emerald-700 dark:text-emerald-400">{teacherRoutines.length}টি</strong> • শ্রেণি সমূহ: {assignedClassObjs.map((c) => c.name_bn).join(', ') || 'নির্ধারিত নয়'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (teacherRoutinePrintRef.current) {
              printElement(teacherRoutinePrintRef.current, `${teacher.name_bn}_Teaching_Routine`);
            }
          }}
          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-xs cursor-pointer"
        >
          <Printer size={15} />
          <span>রুটিন প্রিন্ট / ডাউনলোড</span>
        </button>
      </div>

      {/* Day Selector */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-50 dark:bg-slate-900/60 p-2 rounded-2xl border border-slate-200 dark:border-slate-700">
        {ROUTINE_WEEKDAYS_BN.map((day) => {
          const count = teacherRoutines.filter((r) => r.day_of_week === day).length;
          const isSelected = selectedTeacherRoutineDay === day;

          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedTeacherRoutineDay(day)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                isSelected
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <span>{day}</span>
              {count > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500'}`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Day Slots List */}
      {daySlots.length === 0 ? (
        <div className="p-10 text-center bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
          <Clock className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="font-bold text-sm text-slate-600 dark:text-slate-300">
            {selectedTeacherRoutineDay}-এ আপনার কোনো ক্লাস নির্ধারিত নেই
          </p>
          <p className="text-xs text-slate-400 mt-1">
            অন্যান্য দিনের পাঠদান তালিকা দেখতে ওপরের বারগুলো থেকে নির্বাচন করুন।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {daySlots.map((slot) => {
            const classObj = classes.find((c) => c.id === slot.class_id);
            return (
              <div
                key={slot.id}
                className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-emerald-500 transition-all shadow-xs space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    {slot.period_no}ম পিরিয়ড
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                    <Clock size={12} className="text-emerald-600" />
                    {slot.start_time} - {slot.end_time}
                  </span>
                </div>

                <div>
                  <h4 className="font-bold text-base text-slate-900 dark:text-white">
                    {slot.subject_name}
                  </h4>
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {classObj?.name_bn || 'শ্রেণি'}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
                  <span>রুম নম্বর: <strong className="text-slate-700 dark:text-slate-300">{slot.room_no || '-'}</strong></span>
                  <span className="font-mono text-[10px]">{slot.day_of_week}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Printable Teacher Schedule */}
      <div className="hidden">
        <div ref={teacherRoutinePrintRef} className="p-8 bg-white text-slate-900 max-w-4xl mx-auto space-y-6">
          <div className="text-center border-b-2 border-slate-800 pb-4">
            <h1 className="text-2xl font-black text-emerald-900">{institution.name_bn}</h1>
            <p className="text-sm font-semibold text-slate-600">{institution.name_en}</p>
            <div className="mt-3 inline-block px-4 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300">
              <h2 className="text-base font-bold text-emerald-950">
                শিক্ষক ব্যক্তিগত পাঠদান রুটিন — সেশন {institution.current_session || '২০২৬'}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
            <div><span className="text-slate-500">শিক্ষক:</span> <strong>{teacher.name_bn}</strong></div>
            <div><span className="text-slate-500">পদবি:</span> <strong>{teacher.designation}</strong></div>
            <div><span className="text-slate-500">আইডি:</span> <strong>{teacher.teacher_id}</strong></div>
            <div><span className="text-slate-500">মোট ক্লাস:</span> <strong>{teacherRoutines.length}টি</strong></div>
          </div>

          <table className="w-full text-xs text-left border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                <th className="p-2 border border-slate-300 text-center">দিন / বার</th>
                <th className="p-2 border border-slate-300">পিরিয়ড ও সময়</th>
                <th className="p-2 border border-slate-300">শ্রেণি</th>
                <th className="p-2 border border-slate-300">বিষয়</th>
                <th className="p-2 border border-slate-300 text-center">রুম</th>
              </tr>
            </thead>
            <tbody>
              {teacherRoutines.map((slot) => {
                const cObj = classes.find((c) => c.id === slot.class_id);
                return (
                  <tr key={slot.id} className="border-b border-slate-300">
                    <td className="p-2 border border-slate-300 text-center font-bold bg-slate-50">{slot.day_of_week}</td>
                    <td className="p-2 border border-slate-300 font-mono">{slot.period_no}ম ({slot.start_time} - {slot.end_time})</td>
                    <td className="p-2 border border-slate-300 font-bold">{cObj?.name_bn || slot.class_id}</td>
                    <td className="p-2 border border-slate-300">{slot.subject_name}</td>
                    <td className="p-2 border border-slate-300 text-center">{slot.room_no || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="flex justify-between items-end pt-10 text-xs">
            <div className="text-center">
              <div className="w-36 border-t border-dashed border-slate-700 pt-1 font-bold">শিক্ষকের স্বাক্ষর</div>
            </div>
            <div className="text-center">
              <div className="w-40 border-t border-dashed border-slate-700 pt-1 font-bold">{isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক'}</div>
              <div className="text-[10px] text-slate-400">{institution.name_bn}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
