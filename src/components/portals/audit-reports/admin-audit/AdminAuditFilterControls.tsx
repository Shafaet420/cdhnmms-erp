import React from 'react';
import {
  FileText,
  Printer,
  FileSpreadsheet,
  X,
  Building,
  Copy,
  SlidersHorizontal,
  Lock,
} from 'lucide-react';
import { AuditLog, Institution } from '../../../../types';

interface AdminAuditFilterControlsProps {
  isMadrasa: boolean;
  isSuper: boolean;
  institutions: Institution[];
  institution: Institution;
  auditLogsCount: number;
  logsToDisplayCount: number;
  selectedInstId: string;
  onChangeInstitution: (instId: string) => void;
  selectedPeriod: 'all' | 'today' | '7days' | '30days';
  setSelectedPeriod: (period: 'all' | 'today' | '7days' | '30days') => void;
  selectedModule: string;
  setSelectedModule: (mod: string) => void;
  selectedSeverity: string;
  setSelectedSeverity: (sev: string) => void;
  selectedActionType: string;
  setSelectedActionType: (action: string) => void;
  includeSummaryKPIs: boolean;
  setIncludeSummaryKPIs: (v: boolean) => void;
  includeRiskBreakdown: boolean;
  setIncludeRiskBreakdown: (v: boolean) => void;
  includeChecksums: boolean;
  setIncludeChecksums: (v: boolean) => void;
  includeSignatures: boolean;
  setIncludeSignatures: (v: boolean) => void;
  reportRefNo: string;
  setReportRefNo: (refNo: string) => void;
  onCopySummary: () => void;
  onExportCSV: () => void;
  onPrintPDF: () => void;
  onClose: () => void;
}

export const AdminAuditFilterControls: React.FC<AdminAuditFilterControlsProps> = ({
  isMadrasa,
  isSuper,
  institutions,
  institution,
  auditLogsCount,
  logsToDisplayCount,
  selectedInstId,
  onChangeInstitution,
  selectedPeriod,
  setSelectedPeriod,
  selectedModule,
  setSelectedModule,
  selectedSeverity,
  setSelectedSeverity,
  selectedActionType,
  setSelectedActionType,
  includeSummaryKPIs,
  setIncludeSummaryKPIs,
  includeRiskBreakdown,
  setIncludeRiskBreakdown,
  includeChecksums,
  setIncludeChecksums,
  includeSignatures,
  setIncludeSignatures,
  reportRefNo,
  setReportRefNo,
  onCopySummary,
  onExportCSV,
  onPrintPDF,
  onClose,
}) => {
  return (
    <>
      {/* MODAL HEADER & ACTION CONTROLS (NO-PRINT) */}
      <div className="p-4 sm:p-5 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-100 dark:bg-emerald-950/80 rounded-xl text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              প্রশাসনিক অডিট ও অ্যাক্টিভিটি রিপোর্ট জেনারেটর
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                PDF & CSV
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isMadrasa ? 'মুহতামিম ও ম্যানেজিং কমিটির' : 'অধ্যক্ষ ও ম্যানেজিং কমিটির'} প্রশাসনিক পর্যালোচনার জন্য প্রাতিষ্ঠানিক অডিট ট্রেইল ও অ্যাক্টিভিটি লগ রিপোর্ট
            </p>
          </div>
        </div>

        {/* Top Main Buttons */}
        <div className="flex items-center flex-wrap gap-2 w-full sm:w-auto justify-end">
          <button
            onClick={onCopySummary}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="সারসংক্ষেপ টেক্সট কপি করুন"
          >
            <Copy className="w-3.5 h-3.5" />
            সারসংক্ষেপ কপি
          </button>

          <button
            onClick={onExportCSV}
            className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            CSV স্প্রেডশীট এক্সপোর্ট
          </button>

          <button
            onClick={onPrintPDF}
            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>PDF ডাউনলোড / প্রিন্ট (A4)</span>
          </button>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            title="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* CUSTOMIZATION CONTROLS PANEL (NO-PRINT) */}
      <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-xs no-print space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600" />
            রিপোর্ট কাস্টমাইজেশন ও ফিল্টার সেটিংস
          </span>
          <span className="text-[11px] text-slate-500 font-mono">
            নির্বাচিত রেকর্ড: <strong className="text-emerald-700 dark:text-emerald-400">{logsToDisplayCount}</strong> টি
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
          {/* Institution Filter (Super Admin gets selector, non-super gets locked badge) */}
          {isSuper ? (
            <div>
              <label className="block text-[10px] font-bold text-indigo-600 dark:text-indigo-400 mb-1 flex items-center gap-1">
                <Building className="w-3 h-3" />
                প্রতিষ্ঠান নির্বাচন (Super Admin)
              </label>
              <select
                value={selectedInstId}
                onChange={(e) => onChangeInstitution(e.target.value)}
                className="w-full p-2 bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-950 dark:text-indigo-200 rounded-lg font-bold text-xs focus:outline-hidden"
              >
                <option value="ALL">সকল প্রতিষ্ঠান একীভূত ({auditLogsCount} টি লগ)</option>
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name_bn} ({inst.code})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
                <Lock className="w-3 h-3 text-emerald-600" />
                বর্তমান প্রতিষ্ঠান
              </label>
              <div
                className="p-2 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-bold text-xs text-slate-800 dark:text-slate-200 truncate"
                title={institution.name_bn}
              >
                {institution.name_bn}
              </div>
            </div>
          )}

          {/* Time Period */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
              সময়কাল (Period)
            </label>
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value as any)}
              className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-xs focus:outline-hidden"
            >
              <option value="all">সর্বমোট সময়কাল (All Time)</option>
              <option value="today">আজকের দিন (Today)</option>
              <option value="7days">গত ৭ দিন (Last 7 Days)</option>
              <option value="30days">গত ৩০ দিন (Last 30 Days)</option>
            </select>
          </div>

          {/* Module Filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
              মডিউল নির্বাচন
            </label>
            <select
              value={selectedModule}
              onChange={(e) => setSelectedModule(e.target.value)}
              className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-xs focus:outline-hidden"
            >
              <option value="ALL">সকল মডিউল (All Modules)</option>
              <option value="ADMISSION">ভর্তি শাখা (ADMISSION)</option>
              <option value="STUDENT_MANAGEMENT">শিক্ষার্থী তথ্য (STUDENT)</option>
              <option value="TEACHER_MANAGEMENT">শিক্ষক ও স্টাফ (TEACHER)</option>
              <option value="ATTENDANCE">দৈনিক হাজিরা (ATTENDANCE)</option>
              <option value="EXAM">পরীক্ষা ও ফলাফল (EXAM)</option>
              <option value="FEES">ফি আদায় (FEES)</option>
              <option value="ACCOUNTING">হিসাবরক্ষণ (ACCOUNTING)</option>
              <option value="DOCUMENTS">ডকুমেন্ট ও সনদ (DOCUMENTS)</option>
              <option value="SECURITY_AUDIT">নিরাপত্তা ও অ্যাক্সেস (SECURITY)</option>
              <option value="SETTINGS">প্রতিষ্ঠান সেটিংস (SETTINGS)</option>
              <option value="SMS_GATEWAY">এসএমএস গেটওয়ে (SMS)</option>
              <option value="CMS_NOTICES">ওয়েবসাইট নোটিশ (CMS)</option>
            </select>
          </div>

          {/* Severity Filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
              ঝুঁকির মাত্রা (Severity)
            </label>
            <select
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
              className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-xs focus:outline-hidden"
            >
              <option value="ALL">সকল মাত্রা (All Severities)</option>
              <option value="critical">CRITICAL (অতি-গুরুত্বপূর্ণ/ওভাররাইড)</option>
              <option value="high">HIGH (উচ্চ ঝুঁকি)</option>
              <option value="medium">MEDIUM (মাঝারি)</option>
              <option value="low">LOW (সাধারণ ডেটা এন্ট্রি)</option>
            </select>
          </div>

          {/* Action Type */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
              অ্যাকশন টাইপ (Action)
            </label>
            <select
              value={selectedActionType}
              onChange={(e) => setSelectedActionType(e.target.value)}
              className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-xs focus:outline-hidden"
            >
              <option value="ALL">সকল অ্যাকশন (All Actions)</option>
              <option value="CREATE">CREATE (নতুন সংযোজন)</option>
              <option value="UPDATE">UPDATE (হালনাগাদ)</option>
              <option value="APPROVE">APPROVE (অনুমোদন)</option>
              <option value="DELETE">DELETE (মুছে ফেলা)</option>
              <option value="OVERRIDE">OVERRIDE ({isSuper ? 'সুপার এডমিন ওভাররাইড' : 'প্রশাসনিক ওভাররাইড'})</option>
              <option value="SETTINGS_CHANGE">SETTINGS_CHANGE (সেটিংস)</option>
            </select>
          </div>
        </div>

        {/* Form Content Controls & Toggles */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-3 text-[11px]">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeSummaryKPIs}
                onChange={(e) => setIncludeSummaryKPIs(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-0"
              />
              এক্সিকিউটিভ সামারি বক্স
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeRiskBreakdown}
                onChange={(e) => setIncludeRiskBreakdown(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-0"
              />
              ঝুঁকি বণ্টন বিশ্লেষণ
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeChecksums}
                onChange={(e) => setIncludeChecksums(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-0"
              />
              ক্রিপ্টোগ্রাফিক হ্যাশ ও আইপি
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeSignatures}
                onChange={(e) => setIncludeSignatures(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-0"
              />
              অফিসিয়াল স্বাক্ষর ও সিলমোহর ব্লক
            </label>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-400">রেফারেন্স নং:</span>
            <input
              type="text"
              value={reportRefNo}
              onChange={(e) => setReportRefNo(e.target.value)}
              className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded font-mono text-[11px] w-36"
            />
          </div>
        </div>
      </div>
    </>
  );
};
