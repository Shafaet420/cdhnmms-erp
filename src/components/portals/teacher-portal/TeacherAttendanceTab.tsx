import React, { useMemo, useState } from 'react';
import { AttendanceRecord } from '../../../types';
import { CalendarCheck2 } from 'lucide-react';
import { formatSafeDateGb } from './teacherPortalHelpers';

interface TeacherAttendanceTabProps {
  teacherAttendance: AttendanceRecord[];
  presentCount: number;
  absentCount: number;
  lateCount: number;
  leaveCount: number;
}

export const TeacherAttendanceTab: React.FC<TeacherAttendanceTabProps> = ({
  teacherAttendance,
  presentCount,
  absentCount,
  lateCount,
  leaveCount,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [showAllRows, setShowAllRows] = useState<boolean>(false);

  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    for (const rec of teacherAttendance || []) {
      const m = String(rec.date || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(m)) months.add(m);
    }
    return Array.from(months).sort().reverse();
  }, [teacherAttendance]);

  const filteredRecords = useMemo(() => {
    const list = (teacherAttendance || []).filter((r) =>
      selectedMonth === 'all' ? true : String(r.date || '').startsWith(selectedMonth)
    );
    return [...list].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [teacherAttendance, selectedMonth]);

  const visibleRecords = showAllRows ? filteredRecords : filteredRecords.slice(0, 30);
  const totalDays = presentCount + absentCount + lateCount + leaveCount;
  const attendanceRate =
    totalDays > 0 ? Math.round(((presentCount + lateCount) / totalDays) * 100) : 0;

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-6 animate-in slide-in-from-bottom-2">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-700">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 rounded-lg">
            <CalendarCheck2 size={20} />
          </div>
          <div>
            <h3 className="font-bold text-lg text-slate-800 dark:text-slate-200">উপস্থিতি সারাংশ</h3>
            <p className="text-xs text-slate-500">
              মোট রেকর্ড: <strong className="tabular-nums">{totalDays}</strong> দিন • উপস্থিতির হার:{' '}
              <strong className="text-emerald-600 tabular-nums">{attendanceRate}%</strong>
            </p>
          </div>
        </div>

        {availableMonths.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">মাস:</span>
            <select
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value);
                setShowAllRows(false);
              }}
              className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="all">সকল মাস ({teacherAttendance.length})</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-emerald-50 dark:bg-emerald-900/20 p-4 rounded-xl border border-emerald-100 dark:border-emerald-800 text-center">
          <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 mb-1">উপস্থিত</p>
          <p className="text-2xl font-bold text-emerald-800 dark:text-emerald-300 tabular-nums">{presentCount}</p>
        </div>
        <div className="bg-rose-50 dark:bg-rose-900/20 p-4 rounded-xl border border-rose-100 dark:border-rose-800 text-center">
          <p className="text-sm font-semibold text-rose-700 dark:text-rose-400 mb-1">অনুপস্থিত</p>
          <p className="text-2xl font-bold text-rose-800 dark:text-rose-300 tabular-nums">{absentCount}</p>
        </div>
        <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-xl border border-amber-100 dark:border-amber-800 text-center">
          <p className="text-sm font-semibold text-amber-700 dark:text-amber-400 mb-1">বিলম্ব</p>
          <p className="text-2xl font-bold text-amber-800 dark:text-amber-300 tabular-nums">{lateCount}</p>
        </div>
        <div className="bg-indigo-50 dark:bg-indigo-900/20 p-4 rounded-xl border border-indigo-100 dark:border-indigo-800 text-center">
          <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-400 mb-1">ছুটি</p>
          <p className="text-2xl font-bold text-indigo-800 dark:text-indigo-300 tabular-nums">{leaveCount}</p>
        </div>
      </div>

      <div className="mt-6 border border-slate-200 dark:border-slate-700 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm">
              <th className="p-4 border-b border-slate-200 dark:border-slate-700 font-semibold">তারিখ</th>
              <th className="p-4 border-b border-slate-200 dark:border-slate-700 font-semibold">স্ট্যাটাস</th>
              <th className="p-4 border-b border-slate-200 dark:border-slate-700 font-semibold">প্রবেশের সময়</th>
            </tr>
          </thead>
          <tbody>
            {visibleRecords.length === 0 ? (
              <tr>
                <td colSpan={3} className="p-6 text-center text-slate-500">কোনো হাজিরার রেকর্ড নেই</td>
              </tr>
            ) : (
              visibleRecords.map((record, idx) => {
                const st = (record.status || '').toLowerCase();
                const statusLabel =
                  st === 'present'
                    ? 'উপস্থিত'
                    : st === 'absent'
                    ? 'অনুপস্থিত'
                    : st === 'late'
                    ? 'বিলম্ব'
                    : st === 'leave'
                    ? 'ছুটি'
                    : record.status;
                return (
                  <tr
                    key={record.id || `${record.date}-${record.person_id}-${idx}`}
                    className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/30"
                  >
                    <td className="p-4 text-sm font-mono">{formatSafeDateGb(record.date)}</td>
                    <td className="p-4">
                      <span
                        className={`px-2 py-1 rounded text-xs font-bold ${
                          st === 'present'
                            ? 'bg-emerald-100 text-emerald-700'
                            : st === 'absent'
                            ? 'bg-rose-100 text-rose-700'
                            : st === 'late'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </td>
                    <td className="p-4 text-sm text-slate-500 font-mono">{record.in_time || '-'}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {filteredRecords.length > 30 && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setShowAllRows((prev) => !prev)}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            {showAllRows ? 'সংক্ষিপ্ত তালিকা দেখুন' : `সবগুলো রেকর্ড দেখুন (${filteredRecords.length} টি)`}
          </button>
        </div>
      )}
    </div>
  );
};
