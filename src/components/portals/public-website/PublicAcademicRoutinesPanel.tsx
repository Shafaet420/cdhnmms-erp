import React, { useState } from 'react';
import { Award, BookOpen, Clock, GraduationCap, Printer } from 'lucide-react';
import { printElement } from '../../../utils/printUtils';

interface PublicAcademicRoutinesPanelProps {
  institution: any;
  instClasses: any[];
  instRoutines: any[];
  activeTeachers: any[];
  selectedClassForRoutine: string;
  setSelectedClassForRoutine: (classId: string) => void;
}

export const PublicAcademicRoutinesPanel: React.FC<PublicAcademicRoutinesPanelProps> = ({
  institution,
  instClasses,
  instRoutines,
  activeTeachers,
  selectedClassForRoutine,
  setSelectedClassForRoutine,
}) => {
  const [routineDay, setRoutineDay] = useState<string>('শনিবার');

  const activeClassId = selectedClassForRoutine || instClasses[0]?.id || '';
  const activeClassObj = instClasses.find((c) => c.id === activeClassId);

  const matchDay = (rtDay: string, targetDay: string) => {
    if (!rtDay || !targetDay) return false;
    const d = rtDay.trim().toLowerCase();
    const t = targetDay.trim().toLowerCase();
    if (d === t) return true;
    const dayMap: Record<string, string> = {
      'রবিবার': 'sunday',
      'সোমবার': 'monday',
      'মঙ্গলবার': 'tuesday',
      'বুধবার': 'wednesday',
      'বৃহস্পতিবার': 'thursday',
      'শুক্রবার': 'friday',
      'শনিবার': 'saturday',
    };
    return dayMap[targetDay] === d || dayMap[d] === t;
  };

  const dayRoutines = instRoutines
    .filter((r) => r.class_id === activeClassId && matchDay(r.day_of_week, routineDay))
    .sort((a, b) => (a.period_no || 0) - (b.period_no || 0));

  return (
    <div id="public-routine-print-sheet" className="space-y-6 print-area erp-a4-single-page">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-600" />
            সাপ্তাহিক দৈনিক ক্লাস রুটিন ও সময়সূচী
          </h3>
          <p className="text-xs text-slate-500">
            সংশ্লিষ্ট শ্রেণির পিরিয়ড অনুযায়ী বিষয়ভিত্তিক পাঠদান সময় ও দায়িত্বপ্রাপ্ত শিক্ষক।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <select
            value={selectedClassForRoutine || instClasses[0]?.id || ''}
            onChange={(e) => setSelectedClassForRoutine(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-bold"
          >
            {instClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name_bn}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() =>
              printElement(
                document.getElementById('public-routine-print-sheet'),
                `সাপ্তাহিক ক্লাস রুটিন - ${institution.name_bn}`
              )
            }
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5 text-slate-700 dark:text-slate-300 shadow-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-emerald-600" />
            <span>রুটিন প্রিন্ট</span>
          </button>
        </div>
      </div>

      {/* Day Selector Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার'].map((day) => (
          <button
            key={day}
            onClick={() => setRoutineDay(day)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              routineDay === day
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            {day}
          </button>
        ))}
      </div>

      {/* Selected Day Timetable Cards */}
      {dayRoutines.length === 0 ? (
        <div className="p-12 text-center text-slate-400 space-y-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
          <Clock className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
          <div>
            <p className="font-bold text-sm text-slate-700 dark:text-slate-300">
              {activeClassObj ? activeClassObj.name_bn : 'এই শ্রেণি'}-এর {routineDay}র কোনো রুটিন পাওয়া যায়নি
            </p>
            <p className="text-xs text-slate-500 mt-1">
              প্রশাসনিক সেটিংস প্যানেল থেকে এই ক্লাসের সাপ্তাহিক পিরিয়ড রুটিন সংযোজন করুন।
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span>
              শ্রেণি: <strong className="text-slate-800 dark:text-slate-200">{activeClassObj?.name_bn}</strong> • দিন:{' '}
              <strong className="text-emerald-700 dark:text-emerald-400">{routineDay}</strong>
            </span>
            <span>মোট {dayRoutines.length}টি পিরিয়ড</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {dayRoutines.map((item) => {
              const routineTeacher = activeTeachers.find(
                (t) =>
                  t.name_bn === item.teacher_name ||
                  t.name_en === item.teacher_name ||
                  (item.teacher_name &&
                    (t.name_bn.includes(item.teacher_name) || item.teacher_name.includes(t.name_bn)))
              );

              return (
                <div
                  key={item.id}
                  className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-mono">
                      পিরিয়ড #{item.period_no}
                    </span>
                    <div className="flex items-center gap-1 text-[11px] text-slate-500 font-mono font-semibold">
                      <Clock className="w-3 h-3 text-emerald-600" />
                      <span>
                        {item.start_time} - {item.end_time}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{item.subject_name}</span>
                    </h4>
                    <div className="space-y-0.5 mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-700/60">
                      <p className="text-xs text-slate-700 dark:text-slate-200 flex items-center gap-1.5 font-semibold">
                        <GraduationCap className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{item.teacher_name || 'নির্ধারিত শিক্ষক'}</span>
                        {routineTeacher && (
                          <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold px-1.5 py-0.2 rounded-md bg-emerald-50 dark:bg-emerald-950">
                            {routineTeacher.designation}
                          </span>
                        )}
                      </p>
                      {routineTeacher && routineTeacher.qualification && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium pl-5">
                          <Award className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                          <span>{routineTeacher.qualification}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {item.room_no && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between text-[11px] text-slate-400">
                      <span>কক্ষ নম্বর</span>
                      <span className="font-bold text-slate-700 dark:text-slate-300 font-mono">
                        রুম {item.room_no}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
