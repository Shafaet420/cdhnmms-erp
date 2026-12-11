import React, { useState, useRef, useEffect } from 'react';
import { Calendar, Printer, AlertTriangle } from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { useAcademic } from '../../../context/AcademicContext';

interface AcademicRoutineModalProps {
  classId: string;
  onClose: () => void;
}

const WEEK_DAYS = ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার'];

export const AcademicRoutineModal: React.FC<AcademicRoutineModalProps> = ({
  classId,
  onClose,
}) => {
  const { institution, showToast } = useERP();
  const { classes, subjects, routines, addRoutine, deleteRoutine, teachers } = useAcademic();

  const [routineFormDay, setRoutineFormDay] = useState('শনিবার');
  const [routineFormPeriod, setRoutineFormPeriod] = useState(1);
  const [routineFormStartTime, setRoutineFormStartTime] = useState('09:00');
  const [routineFormEndTime, setRoutineFormEndTime] = useState('09:45');
  const [routineFormSubject, setRoutineFormSubject] = useState('');
  const [routineFormTeacher, setRoutineFormTeacher] = useState('');
  const [routineFormRoom, setRoutineFormRoom] = useState('');
  const [routineOverlapWarning, setRoutineOverlapWarning] = useState<string | null>(null);
  const routinePrintRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!classId || !routineFormDay || !routineFormStartTime || !routineFormEndTime) {
      setRoutineOverlapWarning(null);
      return;
    }
    const parseMinutes = (raw: string): number | null => {
      if (!raw) return null;
      const normalized = raw
        .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
        .trim()
        .toUpperCase();
      const match = normalized.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/);
      if (!match) return null;
      let h = Number(match[1]);
      const m = Number(match[2]);
      const meridiem = match[3];
      if (meridiem === 'PM' && h < 12) h += 12;
      if (meridiem === 'AM' && h === 12) h = 0;
      return h * 60 + m;
    };
    const startMins = parseMinutes(routineFormStartTime);
    const endMins = parseMinutes(routineFormEndTime);
    if (startMins !== null && endMins !== null && endMins <= startMins) {
      setRoutineOverlapWarning('সতর্কতা: ক্লাস শেষের সময় শুরুর সময়ের পরে হতে হবে।');
      return;
    }
    const classRoutines = (routines || []).filter(
      (r) => r.class_id === classId && r.day_of_week === routineFormDay
    );
    const hasOverlap = classRoutines.some((r) => {
      if (r.period_no === routineFormPeriod) return true;
      const rStart = parseMinutes(r.start_time);
      const rEnd = parseMinutes(r.end_time);
      if (startMins !== null && endMins !== null && rStart !== null && rEnd !== null) {
        return startMins < rEnd && endMins > rStart;
      }
      return routineFormStartTime < r.end_time && routineFormEndTime > r.start_time;
    });
    if (hasOverlap) {
      setRoutineOverlapWarning(
        `সতর্কতা: ${routineFormDay}-এ ${routineFormPeriod}ম পিরিয়ড বা নির্ধারিত সময়ে (${routineFormStartTime}-${routineFormEndTime}) ইতিমধ্যে আরেকটি ক্লাস স্লট রয়েছে।`
      );
    } else {
      setRoutineOverlapWarning(null);
    }
  }, [classId, routineFormDay, routineFormPeriod, routineFormStartTime, routineFormEndTime, routines]);

  const handlePrintRoutine = () => {
    import('../../../utils/printUtils').then(({ printElement }) =>
      printElement(routinePrintRef.current, 'Class_Routine')
    );
  };

  const className = classes.find((c) => c.id === classId)?.name_bn;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-5xl overflow-hidden border border-slate-200 dark:border-slate-700 flex flex-col max-h-[90vh]">
        <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
          <div>
            <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-amber-600" />
              {className} - ক্লাস রুটিন
            </h3>
            <p className="text-xs text-slate-500 mt-1">সপ্তাহের দিন ও সময় অনুযায়ী রুটিন সেট করুন</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => handlePrintRoutine()}
              className="px-3 py-1.5 flex items-center gap-2 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-sm"
            >
              <Printer className="w-4 h-4" />
              প্রিন্ট / PDF
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-6">
          {/* Add Routine Form */}
          <div className="bg-amber-50 dark:bg-amber-900/10 p-4 rounded-xl border border-amber-100 dark:border-amber-800/30">
            <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-500 mb-3">
              নতুন ক্লাস শিডিউল যুক্ত করুন
            </h4>
            {routineOverlapWarning && (
              <div className="mb-3 px-3 py-2 bg-red-50 text-red-600 rounded-lg border border-red-100 text-xs font-medium flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                {routineOverlapWarning}
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              <div className="lg:col-span-1">
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">দিন</label>
                <select
                  value={routineFormDay}
                  onChange={(e) => setRoutineFormDay(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                >
                  {WEEK_DAYS.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-1">
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">পিরিয়ড</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={routineFormPeriod}
                  onChange={(e) => setRoutineFormPeriod(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>
              <div className="lg:col-span-1">
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">শুরু</label>
                <input
                  type="time"
                  value={routineFormStartTime}
                  onChange={(e) => setRoutineFormStartTime(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>
              <div className="lg:col-span-1">
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">শেষ</label>
                <input
                  type="time"
                  value={routineFormEndTime}
                  onChange={(e) => setRoutineFormEndTime(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>
              <div className="lg:col-span-1">
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">বিষয়</label>
                <select
                  value={routineFormSubject}
                  onChange={(e) => setRoutineFormSubject(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                >
                  <option value="">নির্বাচন করুন</option>
                  {subjects
                    .filter((s) => s.class_id === classId || s.class_id === 'all')
                    .map((sub) => (
                      <option key={sub.id} value={sub.name_bn}>
                        {sub.name_bn}
                      </option>
                    ))}
                </select>
              </div>
              <div className="lg:col-span-1">
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">শিক্ষক</label>
                <select
                  value={routineFormTeacher}
                  onChange={(e) => setRoutineFormTeacher(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                >
                  <option value="">নির্বাচন করুন</option>
                  {teachers?.map((t) => (
                    <option key={t.id} value={t.name_bn}>
                      {t.name_bn}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-1">
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">রুম নং</label>
                <input
                  type="text"
                  value={routineFormRoom}
                  onChange={(e) => setRoutineFormRoom(e.target.value)}
                  placeholder="e.g. 101"
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                disabled={!!routineOverlapWarning}
                onClick={() => {
                  if (!routineFormSubject || !routineFormDay || !routineFormStartTime) {
                    showToast('দিন, সময় এবং বিষয় নির্বাচন আবশ্যক।', 'error');
                    return;
                  }
                  if (routineOverlapWarning) {
                    showToast(routineOverlapWarning, 'warning');
                    return;
                  }
                  addRoutine({
                    class_id: classId,
                    day_of_week: routineFormDay,
                    period_no: routineFormPeriod,
                    start_time: routineFormStartTime,
                    end_time: routineFormEndTime,
                    subject_name: routineFormSubject,
                    teacher_name: routineFormTeacher || 'নির্ধারিত নয়',
                    room_no: routineFormRoom || '-',
                  });

                  // Auto-increment period and advance time for convenience
                  setRoutineFormPeriod((prev) => prev + 1);
                  setRoutineFormStartTime(routineFormEndTime);

                  const [h, m] = routineFormEndTime.split(':').map(Number);
                  const totalMins = h * 60 + m + 45;
                  const nextH = Math.floor(totalMins / 60)
                    .toString()
                    .padStart(2, '0');
                  const nextM = (totalMins % 60).toString().padStart(2, '0');
                  setRoutineFormEndTime(`${nextH}:${nextM}`);
                }}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors shadow-sm ${
                  routineOverlapWarning
                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                    : 'bg-amber-600 text-white hover:bg-amber-700'
                }`}
              >
                যুক্ত করুন
              </button>
            </div>
          </div>

          {/* Routine Display */}
          <div ref={routinePrintRef} className="print:p-8 print:bg-white print:text-black">
            <div className="hidden print:block text-center mb-6 border-b pb-4">
              <h2 className="text-2xl font-bold ">{institution.name_bn}</h2>
              <p className="text-sm">{institution.address_bn || institution.address_en}</p>
              <h3 className="text-xl font-bold mt-4 bg-slate-100 inline-block px-4 py-1 rounded-lg border border-slate-300">
                {className} - ক্লাস রুটিন
              </h3>
            </div>
            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-3 print:hidden">সাপ্তাহিক রুটিন</h4>
            <div className="grid gap-4 print:gap-2">
              {WEEK_DAYS.map((day) => {
                const dayRoutines =
                  routines
                    ?.filter((r) => r.class_id === classId && r.day_of_week === day)
                    .sort((a, b) => a.period_no - b.period_no) || [];
                if (dayRoutines.length === 0) return null;

                return (
                  <div
                    key={day}
                    className="bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden"
                  >
                    <div className="bg-slate-100 dark:bg-slate-700/50 px-4 py-2 border-b border-slate-200 dark:border-slate-700 font-bold text-xs text-slate-700 dark:text-slate-200">
                      {day}
                    </div>
                    <div className="p-3">
                      <div className="flex flex-wrap gap-3">
                        {dayRoutines.map((rtn) => (
                          <div
                            key={rtn.id}
                            className="bg-white dark:bg-slate-800 print:bg-white border border-slate-200 dark:border-slate-700 print:border-slate-300 rounded-lg p-3 min-w-[150px] relative group shadow-xs print:shadow-none print:break-inside-avoid"
                          >
                            <button
                              onClick={() => {
                                deleteRoutine(rtn.id);
                              }}
                              className="absolute -top-2 -right-2 w-5 h-5 bg-red-100 text-red-600 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-bold border border-red-200 print:hidden cursor-pointer"
                              title="স্লট মুছুন"
                            >
                              ✕
                            </button>
                            <div className="text-[10px] text-slate-500 font-medium mb-1 flex items-center justify-between">
                              <span>
                                {rtn.start_time} - {rtn.end_time}
                              </span>
                              <span className="bg-slate-100 dark:bg-slate-700 px-1.5 rounded text-[9px]">
                                {rtn.period_no}ম
                              </span>
                            </div>
                            <div className="font-bold text-sm text-slate-800 dark:text-slate-200">
                              {rtn.subject_name}
                            </div>
                            <div className="text-[10px] text-slate-500 mt-1 flex flex-col gap-0.5">
                              <span className="flex items-center gap-1">👤 {rtn.teacher_name}</span>
                              <span className="flex items-center gap-1">🚪 {rtn.room_no}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}

              {(!routines || routines.filter((r) => r.class_id === classId).length === 0) && (
                <div className="text-center py-8 text-slate-400 text-sm bg-slate-50 dark:bg-slate-800/30 rounded-xl border border-slate-200 dark:border-slate-700 border-dashed">
                  কোনো রুটিন তৈরি করা হয়নি।
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
