import React from 'react';
import { Sparkles, CheckCircle2, AlertTriangle, RefreshCw, UserCheck, Smartphone } from 'lucide-react';
import { Teacher } from '../../../types';
import { ProxyAssignment, VacantClassItem } from './proxyEngineHelpers';

interface ProxyMatrixTabProps {
  selectedDay: string;
  setSelectedDay: (day: string) => void;
  vacantClasses: VacantClassItem[];
  tenantAssignments: ProxyAssignment[];
  teachers: Teacher[];
  absentTeacherIds: string[];
  proxyWorkload: { [teacherId: string]: number };
  isAutoAssigning: boolean;
  isSendingAlerts: boolean;
  canManageProxy?: boolean;
  isTeacherBusyInPeriod: (teacherId: string, periodNum: number) => boolean;
  onAutoAssignAll: () => void;
  onSendAllAlerts: () => void;
  onManualAssign: (vacantItem: VacantClassItem, substituteId: string) => void;
}

export const ProxyMatrixTab: React.FC<ProxyMatrixTabProps> = ({
  selectedDay,
  setSelectedDay,
  vacantClasses,
  tenantAssignments,
  teachers,
  absentTeacherIds,
  proxyWorkload,
  isAutoAssigning,
  isSendingAlerts,
  canManageProxy = false,
  isTeacherBusyInPeriod,
  onAutoAssignAll,
  onSendAllAlerts,
  onManualAssign,
}) => {
  return (
    <div className="space-y-5">
      {/* Top Actions & Controls */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">আজকের দিন:</span>
          <select
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value)}
            className="text-xs font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="Saturday">শনিবার (Saturday)</option>
            <option value="Sunday">রবিবার (Sunday)</option>
            <option value="Monday">সোমবার (Monday)</option>
            <option value="Tuesday">মঙ্গলবার (Tuesday)</option>
            <option value="Wednesday">বুধবার (Wednesday)</option>
            <option value="Thursday">বৃহস্পতিবার (Thursday)</option>
          </select>
        </div>

        {canManageProxy ? (
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              onClick={onAutoAssignAll}
              disabled={isAutoAssigning || vacantClasses.length === 0}
              className="flex-1 sm:flex-none px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md shadow-indigo-600/30 cursor-pointer transition-all disabled:opacity-50"
            >
              {isAutoAssigning ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  অ্যালগরিদম বণ্টন করছে...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  ১-ক্লিকে স্মার্ট বিকল্প বণ্টন করুন
                </>
              )}
            </button>

            <button
              onClick={onSendAllAlerts}
              disabled={isSendingAlerts || tenantAssignments.length === 0}
              className="flex-1 sm:flex-none px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md shadow-emerald-600/30 cursor-pointer transition-all disabled:opacity-50"
            >
              {isSendingAlerts ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  নোটিফিকেশন পাঠানো হচ্ছে...
                </>
              ) : (
                <>
                  <Smartphone className="w-3.5 h-3.5" />
                  সকল বিকল্প শিক্ষককে SMS পাঠান
                </>
              )}
            </button>
          </div>
        ) : (
          <span className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold">
            কেবল প্রদর্শনের অনুমতি (View Only)
          </span>
        )}
      </div>

      {/* Vacant Classes & Proxy Allocation Grid */}
      <div className="space-y-4">
        {vacantClasses.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 p-12 text-center rounded-2xl border border-slate-200 dark:border-slate-700">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-800 dark:text-white">
              আজ কোনো শিক্ষক অনুপস্থিত নেই!
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              সকল শিক্ষক নিয়মিতভাবে তাদের নিজস্ব নির্ধারিত ক্লাস নিচ্ছেন।
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {vacantClasses.map((vacant) => {
              const assignment = tenantAssignments.find((a) => a.routine_id === vacant.routine_id);
              const isAssigned = !!assignment;

              return (
                <div
                  key={vacant.routine_id}
                  className={`p-5 rounded-2xl border transition-all ${
                    isAssigned
                      ? 'bg-white dark:bg-slate-800 border-indigo-200 dark:border-indigo-900 shadow-sm'
                      : 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Class Info */}
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                          {vacant.period_time}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                          কক্ষ নং: {vacant.room_number}
                        </span>
                        <span className="text-xs font-black text-slate-900 dark:text-white">
                          {vacant.class_name}
                        </span>
                      </div>

                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                        <span>বিষয়: {vacant.subject_name}</span>
                        <span>•</span>
                        <span className="text-rose-600 dark:text-rose-400">
                          অনুপস্থিত: {vacant.original_teacher.name_bn}
                        </span>
                      </div>
                    </div>

                    {/* Assignment Section */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      {isAssigned ? (
                        <div className="flex items-center gap-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 p-2.5 rounded-xl">
                          <div className="p-2 rounded-lg bg-emerald-600 text-white">
                            <UserCheck className="w-4 h-4" />
                          </div>
                          <div className="text-left">
                            <div className="text-[10px] text-emerald-800 dark:text-emerald-300 font-semibold">
                              বরাদ্দকৃত বিকল্প শিক্ষক
                            </div>
                            <div className="text-xs font-black text-slate-900 dark:text-white">
                              {assignment.substitute_teacher_name}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold ml-2 ${
                              assignment.status === 'Notified'
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {assignment.status === 'Notified' ? 'অবহিত করা হয়েছে' : 'বরাদ্দ সম্পন্ন'}
                          </span>
                        </div>
                      ) : (
                        <div className="text-xs font-bold text-rose-600 flex items-center gap-1.5 px-3 py-2 bg-rose-100 dark:bg-rose-900/40 rounded-xl">
                          <AlertTriangle className="w-4 h-4" />
                          বিকল্প শিক্ষক নির্ধারণ বাকি
                        </div>
                      )}

                      {/* Manual Override Dropdown */}
                      {canManageProxy && (
                        <div className="relative min-w-[220px]">
                          <select
                            value={assignment?.substitute_teacher_id || ''}
                            onChange={(e) => onManualAssign(vacant, e.target.value)}
                            className="w-full text-xs font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                          >
                            <option value="">বিকল্প শিক্ষক নির্বাচন করুন...</option>
                            {teachers
                              .filter((t) => !absentTeacherIds.includes(t.id))
                              .map((t) => {
                                const busy = isTeacherBusyInPeriod(t.id, vacant.period_number);
                                const count = proxyWorkload[t.id] || 0;
                                return (
                                  <option key={t.id} value={t.id} disabled={busy}>
                                    {t.name_bn} {busy ? '(অন্য ক্লাসে ব্যস্ত)' : `(ফ্রি • ${count} প্রক্সি)`}
                                  </option>
                                );
                              })}
                          </select>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
