import React, { useMemo, useState } from 'react';
import { Bell, CalendarCheck2, Clock, Fingerprint } from 'lucide-react';

interface StudentAttendanceTabProps {
  studentAttendance: any[];
  presentDays: number;
  attPercentage: number;
  studentNotifications: any[];
}

const formatSafeDateBn = (rawDate: string): string => {
  if (!rawDate) return '--';
  const parsed = new Date(rawDate);
  if (isNaN(parsed.getTime())) return String(rawDate);
  return parsed.toLocaleDateString('bn-BD', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

export const StudentAttendanceTab: React.FC<StudentAttendanceTabProps> = ({
  studentAttendance,
  attPercentage,
  studentNotifications,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [showAllLogs, setShowAllLogs] = useState<boolean>(false);

  const sortedAttendance = useMemo(
    () =>
      [...(studentAttendance || [])].sort((a, b) => {
        const ta = new Date(a?.date || 0).getTime() || 0;
        const tb = new Date(b?.date || 0).getTime() || 0;
        return tb - ta;
      }),
    [studentAttendance]
  );

  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    sortedAttendance.forEach((r) => {
      const dStr = String(r?.date || '');
      if (/^\d{4}-\d{2}/.test(dStr)) {
        months.add(dStr.slice(0, 7));
      }
    });
    return Array.from(months).sort().reverse();
  }, [sortedAttendance]);

  const filteredAttendance = useMemo(() => {
    if (selectedMonth === 'all') return sortedAttendance;
    return sortedAttendance.filter((r) => String(r?.date || '').startsWith(selectedMonth));
  }, [sortedAttendance, selectedMonth]);

  const exactPresentCount = filteredAttendance.filter(
    (r) => (r.status || '').toLowerCase() === 'present'
  ).length;
  const lateCount = filteredAttendance.filter(
    (r) => (r.status || '').toLowerCase() === 'late'
  ).length;
  const absentCount = filteredAttendance.filter(
    (r) => (r.status || '').toLowerCase() === 'absent'
  ).length;
  const leaveCount = filteredAttendance.filter(
    (r) => (r.status || '').toLowerCase() === 'leave'
  ).length;

  const filteredPct =
    filteredAttendance.length > 0
      ? Math.round(((exactPresentCount + lateCount) / filteredAttendance.length) * 100)
      : attPercentage;

  const visibleLogs = showAllLogs ? filteredAttendance : filteredAttendance.slice(0, 15);

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-6 animate-in slide-in-from-bottom-2">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-700 gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 rounded-xl">
            <CalendarCheck2 size={24} />
          </div>
          <div>
            <h3 className="font-bold text-lg text-slate-900 dark:text-white">উপস্থিতির সারাংশ ও লাইভ পাঞ্চ লগ</h3>
            <p className="text-xs text-slate-500">ডিভাইসে কার্ড পাঞ্চ বা ফিঙ্গার স্ক্যান করার সাথে সাথে তথ্য এখানে আপডেট হয়</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {availableMonths.length > 0 && (
            <select
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value);
                setShowAllLogs(false);
              }}
              className="px-3 py-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
            >
              <option value="all">সকল মাস</option>
              {availableMonths.map((ym) => (
                <option key={ym} value={ym}>
                  {ym}
                </option>
              ))}
            </select>
          )}
          <div className="text-right">
            <div className="text-3xl font-black text-emerald-700 dark:text-emerald-400">
              {filteredAttendance.length > 0 ? filteredPct : '--'}%
            </div>
            <div className="text-xs font-semibold text-slate-500">গড় উপস্থিতি</div>
          </div>
        </div>
      </div>

      {/* Distinct Non-Overlapping Stat Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-3.5 bg-slate-50 dark:bg-slate-700/40 rounded-xl border border-slate-100 dark:border-slate-700">
          <span className="text-xs text-slate-500 font-medium">মোট কার্যদিবস</span>
          <div className="text-xl font-bold text-slate-800 dark:text-slate-100 mt-0.5">{filteredAttendance.length} দিন</div>
        </div>
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-100 dark:border-emerald-800/40">
          <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">উপস্থিত</span>
          <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">{exactPresentCount} দিন</div>
        </div>
        <div className="p-3.5 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-100 dark:border-amber-800/40">
          <span className="text-xs text-amber-700 dark:text-amber-400 font-medium">বিলম্বে উপস্থিত</span>
          <div className="text-xl font-bold text-amber-700 dark:text-amber-300 mt-0.5">{lateCount} দিন</div>
        </div>
        <div className="p-3.5 bg-rose-50 dark:bg-rose-950/30 rounded-xl border border-rose-100 dark:border-rose-800/40">
          <span className="text-xs text-rose-700 dark:text-rose-400 font-medium">অনুপস্থিত</span>
          <div className="text-xl font-bold text-rose-700 dark:text-rose-300 mt-0.5">{absentCount} দিন</div>
        </div>
        <div className="p-3.5 bg-indigo-50 dark:bg-indigo-950/30 rounded-xl border border-indigo-100 dark:border-indigo-800/40">
          <span className="text-xs text-indigo-700 dark:text-indigo-400 font-medium">অনুমোদিত ছুটি</span>
          <div className="text-xl font-bold text-indigo-700 dark:text-indigo-300 mt-0.5">{leaveCount} দিন</div>
        </div>
      </div>

      {/* Real-time Punch Notifications For This Student */}
      {studentNotifications.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Bell size={16} className="text-emerald-600" />
            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">লাইভ ডিভাইস পাঞ্চ ও পোর্টাল নোটিফিকেশন</h4>
          </div>
          <div className="space-y-2.5">
            {studentNotifications.slice(0, 5).map((notif) => (
              <div
                key={notif.id}
                className="p-3.5 rounded-xl bg-gradient-to-r from-slate-50 to-emerald-50/50 dark:from-slate-700/40 dark:to-emerald-950/20 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-emerald-600 text-white rounded-lg shrink-0 mt-0.5">
                    {notif.meta?.method === 'Fingerprint' ? <Fingerprint size={16} /> : <CalendarCheck2 size={16} />}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">{notif.title}</span>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 font-bold">
                        {notif.meta?.method || 'RFID Card'}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {notif.created_at && !isNaN(new Date(notif.created_at).getTime())
                          ? new Date(notif.created_at).toLocaleTimeString('bn-BD', {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })
                          : notif.timestamp || 'সদ্য'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{notif.message}</p>
                    {notif.meta?.device_name && (
                      <p className="text-[11px] text-slate-400 font-mono mt-0.5">ডিভাইস: {notif.meta.device_name}</p>
                    )}
                  </div>
                </div>
                <span className="self-end sm:self-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 shrink-0">
                  🟢 পোর্টাল ও ডিভাইসে পৌঁছানো হয়েছে
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {filteredAttendance.length === 0 ? (
        <div className="text-center py-10 text-slate-500">কোনো উপস্থিতির রেকর্ড পাওয়া যায়নি।</div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">
              সকল উপস্থিতির লগ ({filteredAttendance.length})
            </h4>
            {filteredAttendance.length > 15 && (
              <button
                type="button"
                onClick={() => setShowAllLogs((prev) => !prev)}
                className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {showAllLogs ? 'সংক্ষিপ্ত তালিকা দেখুন' : `সবগুলো দেখুন (${filteredAttendance.length})`}
              </button>
            )}
          </div>
          <div className="space-y-2">
            {visibleLogs.map((r, i) => {
              const stLower = (r.status || '').toLowerCase();
              const isPres = stLower === 'present';
              const isAbs = stLower === 'absent';
              const isLate = stLower === 'late';

              return (
                <div
                  key={r.id || `${r.date}-${r.in_time || i}`}
                  className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/30 rounded-xl"
                >
                  <div className="flex items-center gap-3">
                    <Clock size={16} className="text-slate-400" />
                    <div>
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {formatSafeDateBn(r.date)}
                      </span>
                      {r.in_time && <span className="ml-2 font-mono text-xs text-slate-500">(ইন টাইম: {r.in_time})</span>}
                      {r.remarks && <span className="ml-2 text-xs text-emerald-600 dark:text-emerald-400">[{r.remarks}]</span>}
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      isPres
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                        : isAbs
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
                        : isLate
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                        : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300'
                    }`}
                  >
                    {isPres ? 'উপস্থিত' : isAbs ? 'অনুপস্থিত' : isLate ? 'বিলম্বে উপস্থিত' : 'ছুটি'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
