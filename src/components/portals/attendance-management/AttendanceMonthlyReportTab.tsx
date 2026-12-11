import React from 'react';
import { Printer, RefreshCw } from 'lucide-react';
import { Institution } from '../../../types';
import { exportMonthlyReportCSV } from './attendanceHelpers';

interface AttendanceMonthlyReportTabProps {
  institution: Institution;
  classes: any[];
  reportType: 'student' | 'teacher' | 'staff';
  setReportType: (val: 'student' | 'teacher' | 'staff') => void;
  canViewStaffAttendance: boolean;
  selectedClassId: string;
  setSelectedClassId: (val: string) => void;
  reportMonth: string;
  setReportMonth: (val: string) => void;
  maxMonth: string;
  isLoadingMonth: boolean;
  onRefreshMonth: () => void;
  reportData: any[];
  showToast: (msg: string, type?: any) => void;
}

export const AttendanceMonthlyReportTab: React.FC<AttendanceMonthlyReportTabProps> = ({
  institution,
  classes,
  reportType,
  setReportType,
  canViewStaffAttendance,
  selectedClassId,
  setSelectedClassId,
  reportMonth,
  setReportMonth,
  maxMonth,
  isLoadingMonth,
  onRefreshMonth,
  reportData,
  showToast,
}) => {
  return (
    <div className="space-y-4 animate-in slide-in-from-bottom-2">
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-wrap gap-4 items-end print:hidden">
        <div>
          <label className="block text-[11px] font-semibold text-slate-400 mb-1">রিপোর্টের ধরন</label>
          <select
            value={canViewStaffAttendance ? reportType : 'student'}
            onChange={(e) => setReportType(e.target.value as any)}
            className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
          >
            <option value="student">শিক্ষার্থী</option>
            {canViewStaffAttendance && <option value="teacher">শিক্ষক</option>}
            {canViewStaffAttendance && <option value="staff">স্টাফ</option>}
          </select>
        </div>
        {reportType === 'student' && (
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">শ্রেণি নির্বাচন</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name_bn}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="block text-[11px] font-semibold text-slate-400 mb-1">মাস নির্বাচন</label>
          <input
            type="month"
            value={reportMonth}
            max={maxMonth}
            onChange={(e) => {
              const val = e.target.value;
              if (val && val > maxMonth) return;
              setReportMonth(val || maxMonth);
            }}
            className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 tabular-nums"
          />
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isLoadingMonth}
            onClick={onRefreshMonth}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingMonth ? 'animate-spin' : ''}`} />
            <span>{isLoadingMonth ? 'লোড হচ্ছে...' : 'সার্ভার রিফ্রেশ'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>প্রিন্ট</span>
          </button>
          <button
            type="button"
            onClick={() => exportMonthlyReportCSV(reportData, institution.code, reportMonth, showToast)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            CSV রিপোর্ট ডাউনলোড
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-x-auto shadow-xs">
        <div className="hidden print:block p-4 border-b border-slate-200 text-center">
          <h2 className="text-base font-bold">{institution.name_bn}</h2>
          <p className="text-xs text-slate-600">মাসিক হাজিরা রিপোর্ট — {reportMonth}</p>
        </div>
        <table className="w-full text-xs text-left min-w-[640px]">
          <thead className="bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-bold border-b">
            <tr>
              <th className="p-3.5">নাম / পরিচিতি</th>
              <th className="p-3.5 text-center">মোট ক্লাস/দিন</th>
              <th className="p-3.5 text-center text-emerald-600">উপস্থিত</th>
              <th className="p-3.5 text-center text-rose-600">অনুপস্থিত</th>
              <th className="p-3.5 text-center text-amber-600">বিলম্বে</th>
              <th className="p-3.5 text-center text-blue-600">ছুটিতে</th>
              <th className="p-3.5 text-center">উপস্থিতির হার</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {reportData.length === 0 && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-slate-500">
                  {isLoadingMonth ? 'সার্ভার থেকে মাসিক হাজিরা লোড হচ্ছে...' : 'কোনো ডাটা পাওয়া যায়নি'}
                </td>
              </tr>
            )}
            {reportData.map((d: any) => {
              const percent =
                typeof d.attendanceRate === 'number'
                  ? d.attendanceRate
                  : d.total > 0
                  ? Math.round(((d.present + (d.late || 0)) / d.total) * 100)
                  : 0;
              return (
                <tr key={d.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                  <td className="p-3.5">
                    <p className="font-bold text-slate-900 dark:text-white">{d.name_bn}</p>
                    <p className="text-[10px] text-slate-500 font-mono">
                      {d.student_id || d.teacher_id || d.employee_id || d.staff_id}
                    </p>
                  </td>
                  <td className="p-3.5 text-center font-mono font-bold tabular-nums">{d.total}</td>
                  <td className="p-3.5 text-center font-mono text-emerald-600 tabular-nums">{d.present}</td>
                  <td className="p-3.5 text-center font-mono text-rose-600 tabular-nums">{d.absent}</td>
                  <td className="p-3.5 text-center font-mono text-amber-600 tabular-nums">{d.late}</td>
                  <td className="p-3.5 text-center font-mono text-blue-600 tabular-nums">{d.leave}</td>
                  <td className="p-3.5 text-center">
                    <span
                      title="উপস্থিত + বিলম্বে উপস্থিতির শতকরা হার"
                      className={`px-2 py-1 rounded font-bold tabular-nums ${
                        percent >= 80
                          ? 'bg-emerald-100 text-emerald-700'
                          : percent >= 60
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {percent}%
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
