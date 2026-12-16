import React from 'react';
import { AcademicClass, AdmissionApplication, AuditLog } from '../../../types';
import { UserPlus, ArrowRight, ShieldCheck } from 'lucide-react';

interface AdminAdmissionsAndAuditSectionProps {
  admissions: AdmissionApplication[];
  classes: AcademicClass[];
  tenantAuditLogs: AuditLog[];
  onNavigate: (view: string) => void;
}

export const AdminAdmissionsAndAuditSection: React.FC<AdminAdmissionsAndAuditSectionProps> = ({
  admissions,
  classes,
  tenantAuditLogs,
  onNavigate,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-amber-600" />
              <span>ভর্তি আবেদন ও যাচাইকরণ ওয়ার্কফ্লো</span>
            </h3>
            <button
              onClick={() => onNavigate('admissions')}
              className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>সকল আবেদন দেখুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-2">
            {admissions.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                কোনো নতুন আবেদন নেই।
              </div>
            ) : (
              admissions.slice(0, 4).map((app) => (
                <div key={app.id} className="py-3 flex items-center justify-between gap-3 px-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 flex items-center justify-center font-bold text-xs shrink-0">
                      {app.applicant_name_bn?.charAt(0) || 'আ'}
                    </div>
                    <div className="truncate">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {app.applicant_name_bn}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        আবেদন নং: {app.application_no} · পিতা: {app.father_name} · শ্রেণি: {classes.find((c) => c.id === app.class_id)?.name_bn || (app as any).applying_class || (app as any).class_name || app.class_id || classes[0]?.name_bn || 'প্রযোজ্য শ্রেণি'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-[11px] font-bold ${
                      app.workflow_status === 'Approved' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                    }`}>
                      {app.workflow_status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Real-time Audit Log Stream */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>ইমিউটেবল অডিট ট্রেইল</span>
          </h3>
          <button
            onClick={() => onNavigate('reports_audit')}
            className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            লগ রিপোর্ট
          </button>
        </div>

        <div className="space-y-2.5 mt-3 overflow-y-auto max-h-80 custom-scrollbar">
          {tenantAuditLogs.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              কোনো সাম্প্রতিক অডিট লগ নেই।
            </div>
          ) : (
            tenantAuditLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="text-xs p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                    {log.action_type} · {log.module}
                  </span>
                  <span>
                    {log.timestamp
                      ? log.timestamp.includes('T')
                        ? new Date(log.timestamp).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })
                        : log.timestamp.split(' ')[1] || log.timestamp
                      : ''}
                  </span>
                </div>
                <p className="text-slate-800 dark:text-slate-200 font-medium mt-1 leading-snug line-clamp-2">
                  {log.details}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
