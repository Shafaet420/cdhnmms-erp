import React from 'react';
import { AuditLog, Institution, LogSeverity } from '../../../types';

export type AuditReportTab =
  | 'audit'
  | 'analytics'
  | 'student_report'
  | 'finance_report'
  | 'compliance'
  | 'recycle_bin'
  | 'disaster_recovery';

export type AuditDateFilter = 'all' | 'today' | '7days' | '30days';

export interface ManualAuditFormState {
  module: string;
  action_type: AuditLog['action_type'];
  target_id: string;
  details: string;
  severity: LogSeverity;
  compliance_tag: string;
}

export const getSeverityBadge = (severity: LogSeverity = 'low'): React.ReactNode => {
  switch (severity) {
    case 'critical':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-ping" />
          CRITICAL
        </span>
      );
    case 'high':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
          HIGH
        </span>
      );
    case 'medium':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
          MEDIUM
        </span>
      );
    case 'low':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
          LOW
        </span>
      );
    case 'info':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
          <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
          INFO
        </span>
      );
  }
};

export const getActionBadge = (action: AuditLog['action_type']): React.ReactNode => {
  switch (action) {
    case 'CREATE':
      return (
        <span className="font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded text-[11px] font-mono border border-emerald-200 dark:border-emerald-800">
          CREATE
        </span>
      );
    case 'UPDATE':
      return (
        <span className="font-bold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded text-[11px] font-mono border border-blue-200 dark:border-blue-800">
          UPDATE
        </span>
      );
    case 'DELETE':
      return (
        <span className="font-bold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded text-[11px] font-mono border border-rose-200 dark:border-rose-800">
          DELETE
        </span>
      );
    case 'APPROVE':
      return (
        <span className="font-bold text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40 px-2 py-0.5 rounded text-[11px] font-mono border border-teal-200 dark:border-teal-800">
          APPROVE
        </span>
      );
    case 'REJECT':
      return (
        <span className="font-bold text-orange-700 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40 px-2 py-0.5 rounded text-[11px] font-mono border border-orange-200 dark:border-orange-800">
          REJECT
        </span>
      );
    case 'LOGIN':
      return (
        <span className="font-bold text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 rounded text-[11px] font-mono border border-purple-200 dark:border-purple-800">
          LOGIN/AUTH
        </span>
      );
    case 'OVERRIDE':
      return (
        <span className="font-bold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-2 py-0.5 rounded text-[11px] font-mono border border-red-300 dark:border-red-800">
          OVERRIDE
        </span>
      );
    case 'EXPORT':
      return (
        <span className="font-bold text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/40 px-2 py-0.5 rounded text-[11px] font-mono border border-cyan-200 dark:border-cyan-800">
          EXPORT
        </span>
      );
    case 'SETTINGS_CHANGE':
      return (
        <span className="font-bold text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded text-[11px] font-mono border border-indigo-200 dark:border-indigo-800">
          SETTINGS
        </span>
      );
    default:
      return <span className="font-bold text-slate-700 font-mono text-[11px]">{action}</span>;
  }
};

export const exportAuditLogsToCSV = (
  filteredLogs: AuditLog[],
  institutions: Institution[],
  institution: Institution
) => {
  const headers = [
    'ক্রমিক নং (SL)',
    'প্রতিষ্ঠান (Institution)',
    'প্রতিষ্ঠান কোড (Inst Code)',
    'লগ আইডি (Log ID)',
    'তারিখ ও সময় (Timestamp)',
    'অপারেটর/ইউজার (Operator)',
    'পদবী/রোল (Role)',
    'মডিউল (Module)',
    'অ্যাকশন টাইপ (Action)',
    'ঝুঁকির মাত্রা (Severity)',
    'টার্গেট রেফারেন্স (Target ID)',
    'কার্যবিবরণী (Action Details)',
    'পূর্ববর্তী অবস্থা (Previous State)',
    'নতুন অবস্থা (New State)',
    'আইপি অ্যাড্রেস (IP Address)',
    'ক্রিপ্টোগ্রাফিক হ্যাশ (Checksum)',
  ];

  const rows = filteredLogs.map((l, index) => {
    const instObj =
      institutions.find((i) => i.id === (l.institution_id || 'inst-001')) ||
      (l.institution_id === institution.id ? institution : null);
    const instName = instObj?.name_bn || institution.name_bn || 'শিক্ষা প্রতিষ্ঠান';
    const instCode = instObj?.code || institution.code || 'OFFICIAL';

    return [
      index + 1,
      `"${instName.replace(/"/g, '""')}"`,
      `"${instCode}"`,
      `"${l.id}"`,
      `"${l.timestamp}"`,
      `"${(l.user_name || '').replace(/"/g, '""')}"`,
      `"${l.user_role}"`,
      `"${l.module}"`,
      `"${l.action_type}"`,
      `"${l.severity || 'low'}"`,
      `"${l.target_id || ''}"`,
      `"${(l.details || '').replace(/"/g, '""')}"`,
      `"${(l.previous_state || '').replace(/"/g, '""')}"`,
      `"${(l.new_state || '').replace(/"/g, '""')}"`,
      `"${l.ip_address || ''}"`,
      `"${l.checksum || ''}"`,
    ];
  });

  const csvContent =
    'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `${institution.code || 'ERP'}_Audit_Trail_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export const exportAuditLogsToJSON = (filteredLogs: AuditLog[], institution: Institution) => {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(filteredLogs, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `${institution.code || 'ERP'}_Audit_Logs_${new Date().toISOString().split('T')[0]}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
};

export const formatComplianceScoreBn = (
  studentsCount: number,
  teachersCount: number,
  scopedLogsCount: number,
  criticalCount: number
): string => {
  const totalChecks = Math.max(1, studentsCount + teachersCount + scopedLogsCount);
  const validRatio = Math.min(100, Math.max(92, Math.round(((totalChecks - criticalCount * 0.2) / totalChecks) * 1000) / 10));
  return String(validRatio.toFixed(1)).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]) + '%';
};
