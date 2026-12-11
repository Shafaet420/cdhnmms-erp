import React from 'react';
import { CheckCircle2, Clock, Lock, ShieldAlert, XCircle } from 'lucide-react';
import { AttendanceStatus } from '../../../types';
import { ATTENDANCE_BACKDATE_LOCK_DAYS } from './attendanceHelpers';

interface AttendanceDailyMarkingTabProps {
  activeTab: 'students' | 'teachers' | 'staff';
  personType: 'student' | 'teacher' | 'staff';
  classes: any[];
  selectedClassId: string;
  setSelectedClassId: (val: string) => void;
  selectedDate: string;
  setSelectedDate: (val: string) => void;
  maxDate: string;
  daysOld: number;
  isDateLocked: boolean;
  isReadOnly: boolean;
  canOverrideBackdate: boolean;
  overrideUnlocked: boolean;
  setOverrideUnlocked: (val: boolean) => void;
  overrideReason: string;
  setOverrideReason: (val: string) => void;
  attendanceSearchQuery: string;
  setAttendanceSearchQuery: (val: string) => void;
  attPage: number;
  setAttPage: (val: number) => void;
  attPageSize: 25 | 50 | 100;
  setAttPageSize: (val: 25 | 50 | 100) => void;
  peopleList: any[];
  attendanceMap: Record<string, AttendanceStatus>;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  leaveCount: number;
  percentage: number;
  onMarkAll: (status: AttendanceStatus) => void;
  onStatusChange: (id: string, status: AttendanceStatus) => void;
}

export const AttendanceDailyMarkingTab: React.FC<AttendanceDailyMarkingTabProps> = ({
  activeTab,
  personType,
  classes,
  selectedClassId,
  setSelectedClassId,
  selectedDate,
  setSelectedDate,
  maxDate,
  daysOld,
  isDateLocked,
  isReadOnly,
  canOverrideBackdate,
  overrideUnlocked,
  setOverrideUnlocked,
  overrideReason,
  setOverrideReason,
  attendanceSearchQuery,
  setAttendanceSearchQuery,
  attPage,
  setAttPage,
  attPageSize,
  setAttPageSize,
  peopleList,
  attendanceMap,
  presentCount,
  absentCount,
  lateCount,
  leaveCount,
  percentage,
  onMarkAll,
  onStatusChange,
}) => {
  const filteredAttList = peopleList.filter((person: any) => {
    if (!attendanceSearchQuery.trim()) return true;
    const q = attendanceSearchQuery.toLowerCase().trim();
    return (
      (person.name_bn || '').toLowerCase().includes(q) ||
      (person.name_en || '').toLowerCase().includes(q) ||
      String(person.roll_no || '').includes(q) ||
      (person.student_id || person.teacher_id || person.employee_id || person.staff_id || '')
        .toLowerCase()
        .includes(q) ||
      (person.mobile || '').includes(q)
    );
  });
  const totalAttPages = Math.max(1, Math.ceil(filteredAttList.length / attPageSize));
  const safeAttPage = Math.min(attPage, totalAttPages);
  const paginatedAttList = filteredAttList.slice((safeAttPage - 1) * attPageSize, safeAttPage * attPageSize);

  return (
    <div className="space-y-4 animate-in slide-in-from-bottom-2">
      {/* Backdate Lock & Admin Override Banner */}
      {isDateLocked && (
        <div
          className={`p-4 rounded-2xl border flex flex-col gap-3 ${
            canOverrideBackdate
              ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-950 dark:text-rose-100'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`p-2 rounded-xl shrink-0 ${
                canOverrideBackdate
                  ? 'bg-amber-200/70 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200'
                  : 'bg-rose-200/70 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200'
              }`}
            >
              {canOverrideBackdate ? <ShieldAlert className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-bold">
                তারিখ লক সতর্কতা ({daysOld} দিন পুরোনো তারিখ: {selectedDate})
              </h3>
              <p className="text-xs mt-0.5 opacity-90">
                {canOverrideBackdate
                  ? `${ATTENDANCE_BACKDATE_LOCK_DAYS} দিনের বেশি পুরোনো তারিখের হাজিরা সাধারণত লক থাকে। অ্যাডমিন/অধ্যক্ষ হিসেবে সংশোধন করতে নিচের ওভাররাইড টগল চালু করে বাধ্যতামূলক কারণ লিখুন (সার্ভার অডিট লগে স্থায়ীভাবে নথিভুক্ত হবে)।`
                  : `${ATTENDANCE_BACKDATE_LOCK_DAYS} দিনের বেশি পুরোনো তারিখের হাজিরা নিরাপত্তার স্বার্থে লক করা হয়েছে। কেবল প্রতিষ্ঠান অ্যাডমিন বা অধ্যক্ষ কারণ উল্লেখ করে সংশোধন করতে পারবেন।`}
              </p>
            </div>
          </div>

          {canOverrideBackdate && (
            <div className="pt-2 border-t border-amber-200/80 dark:border-amber-800/70 flex flex-col sm:flex-row sm:items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={overrideUnlocked}
                  onChange={(e) => setOverrideUnlocked(e.target.checked)}
                  className="w-4 h-4 rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                />
                <span>অ্যাডমিন ওভাররাইড আনলক করুন</span>
              </label>
              {overrideUnlocked && (
                <div className="flex-1">
                  <input
                    type="text"
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="সংশোধনের সুনির্দিষ্ট কারণ লিখুন (কমপক্ষে ৫ অক্ষর)..."
                    maxLength={300}
                    className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Control Bar & Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-3">
          {activeTab === 'students' && (
            <div className="flex-1 min-w-[140px]">
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">শ্রেণি নির্বাচন</label>
              <select
                value={selectedClassId}
                onChange={(e) => {
                  setSelectedClassId(e.target.value);
                  setAttPage(1);
                }}
                className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_bn}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex-1 min-w-[140px]">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              তারিখ (সর্বোচ্চ আজ: {maxDate})
            </label>
            <input
              type="date"
              value={selectedDate}
              max={maxDate}
              onChange={(e) => {
                const val = e.target.value;
                if (val && val > maxDate) return;
                setSelectedDate(val || maxDate);
              }}
              className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
            />
          </div>
          <div className="flex-1 min-w-[160px]">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">দ্রুত খুঁজুন</label>
            <input
              type="text"
              placeholder="নাম বা রোল/আইডি লিখুন..."
              value={attendanceSearchQuery}
              onChange={(e) => {
                setAttendanceSearchQuery(e.target.value);
                setAttPage(1);
              }}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>
          <div className="w-full flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700 text-xs">
            <span className="text-slate-500 font-semibold">কুইক মার্কিং:</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={peopleList.length === 0 || isReadOnly}
                onClick={() => onMarkAll('present')}
                className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[11px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                সবাই উপস্থিত (P)
              </button>
              <button
                type="button"
                disabled={peopleList.length === 0 || isReadOnly}
                onClick={() => onMarkAll('absent')}
                className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 text-[11px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                সবাই অনুপস্থিত (A)
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 grid grid-cols-4 gap-2">
          <div className="bg-emerald-50 dark:bg-emerald-950/40 p-3 rounded-2xl border border-emerald-200 dark:border-emerald-800 text-center">
            <span className="text-[10px] font-bold text-emerald-700 uppercase">উপস্থিত</span>
            <p className="text-xl font-extrabold text-emerald-900 dark:text-emerald-200 mt-0.5 tabular-nums">
              {presentCount}
            </p>
            <span className="text-[10px] text-emerald-600 font-bold tabular-nums">{percentage}%</span>
          </div>
          <div className="bg-rose-50 dark:bg-rose-950/40 p-3 rounded-2xl border border-rose-200 dark:border-rose-800 text-center">
            <span className="text-[10px] font-bold text-rose-700 uppercase">অনুপস্থিত</span>
            <p className="text-xl font-extrabold text-rose-900 dark:text-rose-200 mt-0.5 tabular-nums">
              {absentCount}
            </p>
            <span className="text-[10px] text-rose-500">জন</span>
          </div>
          <div className="bg-amber-50 dark:bg-amber-950/40 p-3 rounded-2xl border border-amber-200 dark:border-amber-800 text-center">
            <span className="text-[10px] font-bold text-amber-700 uppercase">বিলম্বে</span>
            <p className="text-xl font-extrabold text-amber-900 dark:text-amber-200 mt-0.5 tabular-nums">
              {lateCount}
            </p>
            <span className="text-[10px] text-amber-500">জন</span>
          </div>
          <div className="bg-blue-50 dark:bg-blue-950/40 p-3 rounded-2xl border border-blue-200 dark:border-blue-800 text-center">
            <span className="text-[10px] font-bold text-blue-700 uppercase">ছুটিতে</span>
            <p className="text-xl font-extrabold text-blue-900 dark:text-blue-200 mt-0.5 tabular-nums">
              {leaveCount}
            </p>
            <span className="text-[10px] text-blue-500">জন</span>
          </div>
        </div>
      </div>

      {/* Attendance Matrix Table (Desktop) & Touch Cards (Mobile < 640px) */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
        {/* Mobile Touch-Friendly Card List */}
        <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-700">
          {filteredAttList.length === 0 && (
            <div className="p-6 text-center text-xs text-slate-500">কোনো ডাটা পাওয়া যায়নি</div>
          )}
          {paginatedAttList.map((person: any) => {
            const currentStatus = attendanceMap[person.id] || 'present';
            const primaryId =
              personType === 'student'
                ? person.roll_no
                : personType === 'teacher'
                ? person.teacher_id
                : person.employee_id || person.staff_id;
            const secondaryId = personType === 'student' ? person.student_id : person.designation;

            return (
              <div key={`mob-${person.id}`} className="p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {personType === 'student' && person.photo_url ? (
                      <img
                        src={person.photo_url}
                        alt={person.name_bn}
                        className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold text-sm shrink-0">
                        {(person.name_bn || '?').charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-slate-900 dark:text-white truncate">{person.name_bn}</p>
                      <p className="text-[10px] text-slate-500 font-mono truncate">
                        {secondaryId} • {person.guardian_mobile || person.mobile || '-'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-mono font-black text-xs shrink-0 tabular-nums">
                    {personType === 'student' ? `রোল: ${primaryId}` : primaryId}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => onStatusChange(person.id, 'present')}
                    className={`py-2 rounded-xl font-bold text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      currentStatus === 'present'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>উপস্থিত</span>
                  </button>
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => onStatusChange(person.id, 'absent')}
                    className={`py-2 rounded-xl font-bold text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      currentStatus === 'absent'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>অনুপস্থিত</span>
                  </button>
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => onStatusChange(person.id, 'late')}
                    className={`py-2 rounded-xl font-bold text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      currentStatus === 'late'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>বিলম্বে</span>
                  </button>
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => onStatusChange(person.id, 'leave')}
                    className={`py-2 rounded-xl font-bold text-[11px] transition-all flex items-center justify-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      currentStatus === 'leave'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span>ছুটি</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Table */}
        <table className="hidden sm:table w-full text-xs text-left">
          <thead className="bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-bold border-b">
            <tr>
              <th className="p-3.5 text-center w-16">{personType === 'student' ? 'রোল' : 'আইডি'}</th>
              <th className="p-3.5">{personType === 'student' ? 'শিক্ষার্থীর তথ্য' : 'নাম ও পদবি'}</th>
              <th className="p-3.5">মোবাইল ফোন</th>
              <th className="p-3.5 text-center">উপস্থিতি স্ট্যাটাস নির্বাচন করুন</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {filteredAttList.length === 0 && (
              <tr>
                <td colSpan={4} className="p-6 text-center text-slate-500">
                  কোনো ডাটা পাওয়া যায়নি
                </td>
              </tr>
            )}
            {paginatedAttList.map((person: any) => {
              const currentStatus = attendanceMap[person.id] || 'present';
              const primaryId =
                personType === 'student'
                  ? person.roll_no
                  : personType === 'teacher'
                  ? person.teacher_id
                  : person.employee_id || person.staff_id;
              const secondaryId = personType === 'student' ? person.student_id : person.designation;

              return (
                <tr key={person.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                  <td className="p-3.5 text-center font-bold font-mono text-sm text-slate-800 dark:text-slate-200 tabular-nums">
                    {primaryId}
                  </td>
                  <td className="p-3.5 flex items-center gap-3">
                    {personType === 'student' && person.photo_url ? (
                      <img src={person.photo_url} alt={person.name_bn} className="w-8 h-8 rounded-lg object-cover border" />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-sm">
                        {(person.name_bn || '?').charAt(0)}
                      </div>
                    )}
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{person.name_bn}</p>
                      <p className="text-[10px] text-slate-400 font-mono">{secondaryId}</p>
                    </div>
                  </td>
                  <td className="p-3.5 text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                    {person.guardian_mobile || person.mobile || '-'}
                  </td>
                  <td className="p-3.5">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => onStatusChange(person.id, 'present')}
                        className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed ${
                          currentStatus === 'present'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>উপস্থিত (P)</span>
                      </button>
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => onStatusChange(person.id, 'absent')}
                        className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed ${
                          currentStatus === 'absent'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>অনুপস্থিত (A)</span>
                      </button>
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => onStatusChange(person.id, 'late')}
                        className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed ${
                          currentStatus === 'late'
                            ? 'bg-amber-600 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>বিলম্বে (L)</span>
                      </button>
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => onStatusChange(person.id, 'leave')}
                        className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                          currentStatus === 'leave'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        ছুটি (Lv)
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Smart Pagination Footer */}
        {filteredAttList.length > 0 && (
          <div className="p-3.5 bg-slate-50/80 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
              <span>প্রদর্শিত:</span>
              <select
                value={attPageSize}
                onChange={(e) => {
                  setAttPageSize(Number(e.target.value) as 25 | 50 | 100);
                  setAttPage(1);
                }}
                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
              >
                <option value={25}>২৫ জন / পেজ</option>
                <option value={50}>৫০ জন / পেজ</option>
                <option value={100}>১০০ জন / পেজ</option>
              </select>
              <span className="font-mono tabular-nums">(মোট {filteredAttList.length} জন)</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeAttPage <= 1}
                onClick={() => setAttPage(Math.max(1, safeAttPage - 1))}
                className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 cursor-pointer"
              >
                পূর্ববর্তী
              </button>
              <span className="px-2.5 py-1 font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                পৃষ্ঠা {safeAttPage} / {totalAttPages}
              </span>
              <button
                type="button"
                disabled={safeAttPage >= totalAttPages}
                onClick={() => setAttPage(Math.min(totalAttPages, safeAttPage + 1))}
                className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 cursor-pointer"
              >
                পরবর্তী
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
