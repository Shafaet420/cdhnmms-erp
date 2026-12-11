import React, { useRef, useState } from 'react';
import { Clock, Printer, User } from 'lucide-react';
import { printElement } from '../../../utils/printUtils';
import { ROUTINE_DAYS } from './studentGuardianHelpers';

interface StudentProfileTabProps {
  student: any;
  guardian: any;
  fatherName: string;
  motherName: string;
  guardianMobile: string;
  presentAddress: string;
}

export const StudentProfileTab: React.FC<StudentProfileTabProps> = ({
  student,
  guardian,
  fatherName,
  motherName,
  guardianMobile,
  presentAddress,
}) => {
  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-6 animate-in slide-in-from-bottom-2">
      <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-700">
        <div className="p-2 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 rounded-lg">
          <User size={20} />
        </div>
        <h3 className="font-bold text-lg text-slate-900 dark:text-white">শিক্ষার্থীর প্রোফাইল</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div>
            <span className="text-slate-500 dark:text-slate-400 block text-xs mb-1">নাম (বাংলা)</span>
            <strong className="text-base text-slate-900 dark:text-white">{student.name_bn}</strong>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block text-xs mb-1">নাম (English)</span>
            <strong className="text-base text-slate-900 dark:text-white">{student.name_en}</strong>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block text-xs mb-1">জন্ম তারিখ</span>
            <strong className="text-base text-slate-900 dark:text-white">{student?.dob || 'তথ্য প্রদান করা হয়নি'}</strong>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block text-xs mb-1">রক্তের গ্রুপ</span>
            <strong className="text-base text-rose-600 font-bold">{student?.blood_group || 'তথ্য প্রদান করা হয়নি'}</strong>
          </div>
        </div>
        <div className="space-y-4">
          <div>
            <span className="text-slate-500 dark:text-slate-400 block text-xs mb-1">পিতার নাম</span>
            <strong className="text-base text-slate-900 dark:text-white">{fatherName}</strong>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block text-xs mb-1">মাতার নাম</span>
            <strong className="text-base text-slate-900 dark:text-white">{motherName}</strong>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block text-xs mb-1">অভিভাবকের মোবাইল</span>
            <strong className="text-base text-emerald-700 dark:text-emerald-400 font-mono">{guardianMobile}</strong>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block text-xs mb-1">বর্তমান ঠিকানা</span>
            <strong className="text-base text-slate-900 dark:text-white">{presentAddress}</strong>
          </div>
        </div>
      </div>

      {guardian && (
        <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-700/60 bg-slate-50 dark:bg-slate-700/30 p-4 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 dark:text-slate-400 font-medium">নিবন্ধিত অভিভাবক:</span>
            <strong className="text-slate-800 dark:text-slate-100">
              {guardian.father_name_bn || guardian.local_guardian_name}
            </strong>
            {guardian.occupation && <span className="text-slate-400">({guardian.occupation})</span>}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500 dark:text-slate-400 font-medium">জরুরি হটলাইন:</span>
            <strong className="font-mono text-emerald-700 dark:text-emerald-400">
              {guardian.emergency_contact || guardian.mobile}
            </strong>
          </div>
        </div>
      )}
    </div>
  );
};

interface StudentRoutineTabProps {
  student: any;
  classObj: any;
  className: string;
  institution: any;
  isMadrasa: boolean;
  routines: any[];
}

export const StudentRoutineTab: React.FC<StudentRoutineTabProps> = ({
  student,
  classObj,
  className,
  institution,
  isMadrasa,
  routines,
}) => {
  const [selectedRoutineDay, setSelectedRoutineDay] = useState<string>(() => {
    const dayMap: Record<number, string> = {
      0: 'রবিবার',
      1: 'সোমবার',
      2: 'মঙ্গলবার',
      3: 'বুধবার',
      4: 'বৃহস্পতিবার',
      5: 'শনিবার',
      6: 'শনিবার',
    };
    return dayMap[new Date().getDay()] || 'শনিবার';
  });
  const studentRoutinePrintRef = useRef<HTMLDivElement>(null);

  const classRoutines = (routines || []).filter(
    (r) => r.class_id === student?.class_id || r.class_id === classObj?.id
  );
  const maxPeriodNo = Math.max(
    5,
    ...classRoutines.map((r) => Number(r.period_no || 0)).filter((n) => Number.isFinite(n))
  );
  const periodNumbers = Array.from({ length: maxPeriodNo }, (_, idx) => idx + 1);

  const currentDaySlots = classRoutines
    .filter((r) => r.day_of_week === selectedRoutineDay)
    .sort((a, b) => Number(a.period_no || 0) - Number(b.period_no || 0));

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-6 animate-in slide-in-from-bottom-2">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-700 gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 rounded-xl">
            <Clock size={24} />
          </div>
          <div>
            <h3 className="font-bold text-lg text-slate-800 dark:text-slate-200">দৈনিক ও সাপ্তাহিক ক্লাস রুটিন</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              শ্রেণি: <span className="font-bold text-emerald-700 dark:text-emerald-400">{className}</span> • সেশন:{' '}
              {institution.current_session || '২০২৬'}
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            if (studentRoutinePrintRef.current) {
              printElement(studentRoutinePrintRef.current, `${student.name_bn}_Class_Routine`);
            }
          }}
          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-xs"
        >
          <Printer size={15} />
          <span>রুটিন প্রিন্ট / ডাউনলোড</span>
        </button>
      </div>

      {/* Day Selector */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-50 dark:bg-slate-900/60 p-2 rounded-2xl border border-slate-200 dark:border-slate-700">
        {ROUTINE_DAYS.map((day) => {
          const studentClassRoutines = (routines || []).filter(
            (r) => (r.class_id === student.class_id || r.class_id === classObj?.id) && r.day_of_week === day
          );
          const isSelected = selectedRoutineDay === day;

          return (
            <button
              key={day}
              onClick={() => setSelectedRoutineDay(day)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                isSelected
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <span>{day}</span>
              {studentClassRoutines.length > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500'
                  }`}
                >
                  {studentClassRoutines.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Day Routine Cards */}
      {currentDaySlots.length === 0 ? (
        <div className="p-10 text-center bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
          <Clock className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="font-bold text-sm text-slate-600 dark:text-slate-300">
            {selectedRoutineDay}-এ কোনো নির্ধারিত ক্লাস নেই
          </p>
          <p className="text-xs text-slate-400 mt-1">অন্যান্য দিনের রুটিন দেখতে ওপরের বারগুলো থেকে নির্বাচন করুন।</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {currentDaySlots.map((slot) => (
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
                <h4 className="font-bold text-base text-slate-900 dark:text-white">{slot.subject_name}</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">রুম: {slot.room_no}</p>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <User size={13} className="text-emerald-600 shrink-0" />
                <span>
                  শিক্ষক: <strong className="text-slate-800 dark:text-slate-200">{slot.teacher_name}</strong>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Hidden Printable Student Routine */}
      <div className="hidden">
        <div ref={studentRoutinePrintRef} className="p-8 bg-white text-slate-900 max-w-4xl mx-auto space-y-6">
          <div className="text-center border-b-2 border-slate-800 pb-4">
            <h1 className="text-2xl font-black text-emerald-900">{institution.name_bn}</h1>
            <p className="text-sm font-semibold text-slate-600">{institution.name_en}</p>
            <p className="text-xs text-slate-500 mt-1">{institution.address}</p>
            <div className="mt-3 inline-block px-4 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300">
              <h2 className="text-base font-bold text-emerald-950">
                শিক্ষার্থী ক্লাস রুটিন — সেশন {institution.current_session || '২০২৬'}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
            <div>
              <span className="text-slate-500">নাম:</span> <strong>{student.name_bn}</strong>
            </div>
            <div>
              <span className="text-slate-500">আইডি:</span> <strong>{student.student_id}</strong>
            </div>
            <div>
              <span className="text-slate-500">রোল:</span> <strong>{student.roll_no}</strong>
            </div>
            <div>
              <span className="text-slate-500">শ্রেণি:</span> <strong>{className}</strong>
            </div>
          </div>

          <table className="w-full text-xs text-left border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                <th className="p-2 border border-slate-300 text-center">দিন / বার</th>
                {periodNumbers.map((pNo) => (
                  <th key={pNo} className="p-2 border border-slate-300 text-center">
                    {pNo}ম পিরিয়ড
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROUTINE_DAYS.map((day) => {
                const daySlots = classRoutines.filter((r) => r.day_of_week === day);
                return (
                  <tr key={day} className="border-b border-slate-300">
                    <td className="p-2 font-bold text-center bg-slate-50 border border-slate-300">{day}</td>
                    {periodNumbers.map((pNo) => {
                      const slot = daySlots.find((r) => Number(r.period_no) === pNo);
                      return (
                        <td key={pNo} className="p-2 border border-slate-300 text-center align-top">
                          {slot ? (
                            <div>
                              <div className="font-bold text-slate-900">{slot.subject_name}</div>
                              <div className="text-[10px] text-slate-600">{slot.teacher_name}</div>
                              <div className="text-[9px] text-slate-400">
                                রুম: {slot.room_no} • {slot.start_time}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-300 text-[10px]">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="flex justify-between items-end pt-10 text-xs">
            <div className="text-center">
              <div className="w-36 border-t border-dashed border-slate-700 pt-1 font-bold">শ্রেণি শিক্ষক</div>
            </div>
            <div className="text-center">
              <div className="w-40 border-t border-dashed border-slate-700 pt-1 font-bold">
                {isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক'}
              </div>
              <div className="text-[10px] text-slate-400">{institution.name_bn}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
