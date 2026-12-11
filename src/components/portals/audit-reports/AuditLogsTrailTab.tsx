import React from 'react';
import {
  Building,
  Eye,
  FileJson,
  FileSpreadsheet,
  FileText,
  Lock,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { AuditLog, Institution } from '../../../types';
import { AuditDateFilter, getActionBadge, getSeverityBadge } from './auditReportHelpers';

interface AuditLogsTrailTabProps {
  isSuper: boolean;
  institution: Institution;
  institutions: Institution[];
  totalAuditLogsCount: number;
  scopedLogsCount: number;
  filteredLogs: AuditLog[];
  searchLog: string;
  setSearchLog: (val: string) => void;
  selectedInstFilter: string;
  setSelectedInstFilter: (val: string) => void;
  selectedModule: string;
  setSelectedModule: (val: string) => void;
  selectedActionType: string;
  setSelectedActionType: (val: string) => void;
  selectedSeverity: string;
  setSelectedSeverity: (val: string) => void;
  dateFilter: AuditDateFilter;
  setDateFilter: (val: AuditDateFilter) => void;
  onOpenAdminReport: () => void;
  onExportCSV: () => void;
  onExportJSON: () => void;
  onInspectLog: (log: AuditLog) => void;
}

export const AuditLogsTrailTab: React.FC<AuditLogsTrailTabProps> = ({
  isSuper,
  institution,
  institutions,
  totalAuditLogsCount,
  scopedLogsCount,
  filteredLogs,
  searchLog,
  setSearchLog,
  selectedInstFilter,
  setSelectedInstFilter,
  selectedModule,
  setSelectedModule,
  selectedActionType,
  setSelectedActionType,
  selectedSeverity,
  setSelectedSeverity,
  dateFilter,
  setDateFilter,
  onOpenAdminReport,
  onExportCSV,
  onExportJSON,
  onInspectLog,
}) => {
  return (
    <div className="space-y-4">
      {/* Multi-Filters & Search Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
        {/* Scoped Institution Badge for Institution Admin and Principal */}
        {!isSuper && (
          <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs">
            <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200 font-bold">
              <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>অফিসিয়াল অডিট ও নিরাপত্তা পোর্টাল: {institution.name_bn}</span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
                {institution.code || institution.eiin_or_reg_no || 'OFFICIAL'}
              </span>
            </div>
            <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
              প্রতিষ্ঠানের অভ্যন্তরীণ অডিট ট্রেইল ও ক্রিপ্টোগ্রাফিক অ্যাক্টিভিটি সুরক্ষিত
            </span>
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-3">
          {/* Search */}
          <div className="flex-1 bg-slate-50 dark:bg-slate-900/80 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchLog}
              onChange={(e) => setSearchLog(e.target.value)}
              placeholder="অ্যাকশন, ইউজার, মডিউল, বিবরণ, টার্গেট আইডি বা আইপি দিয়ে ফিল্টার করুন..."
              className="w-full text-xs bg-transparent border-0 focus:outline-hidden text-slate-900 dark:text-white"
            />
            {searchLog && (
              <button onClick={() => setSearchLog('')} className="text-slate-400 hover:text-slate-600 text-xs">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Export Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenAdminReport}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950/70 dark:hover:bg-emerald-900/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
              title="PDF / প্রিন্ট ও কাস্টম ফিল্টারযুক্ত প্রশাসনিক অডিট রিপোর্ট"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              PDF প্রশাসনিক রিপোর্ট
            </button>
            <button
              onClick={onExportCSV}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
              title="সম্পূর্ণ অডিট রেকর্ড CSV ফরম্যাটে ডাউনলোড করুন"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              CSV এক্সপোর্ট
            </button>
            <button
              onClick={onExportJSON}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
              title="JSON ডেটাসেট এক্সপোর্ট"
            >
              <FileJson className="w-3.5 h-3.5 text-blue-600" />
              JSON
            </button>
          </div>
        </div>

        {/* Quick Dropdown Selectors */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-700/60 text-xs">
          {/* Institution Filter (Super Admin gets dropdown, non-super gets locked badge) */}
          {isSuper ? (
            <div>
              <label className="block text-[10px] font-bold text-indigo-600 dark:text-indigo-400 mb-1 flex items-center gap-1">
                <Building className="w-3 h-3" />
                প্রতিষ্ঠান ফিল্টার
              </label>
              <select
                value={selectedInstFilter}
                onChange={(e) => setSelectedInstFilter(e.target.value)}
                className="w-full p-2 bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-950 dark:text-indigo-200 rounded-lg text-xs font-bold focus:outline-hidden"
              >
                <option value="ALL">সকল প্রতিষ্ঠান ({totalAuditLogsCount} টি লগ)</option>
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
                className="p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200 truncate"
                title={institution.name_bn}
              >
                {institution.name_bn}
              </div>
            </div>
          )}

          {/* Module Filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">মডিউল ফিল্টার</label>
            <select
              value={selectedModule}
              onChange={(e) => setSelectedModule(e.target.value)}
              className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium focus:outline-hidden"
            >
              <option value="ALL">সকল মডিউল (All Modules)</option>
              <option value="ADMISSION">ভর্তি শাখা (ADMISSION)</option>
              <option value="STUDENT_MANAGEMENT">শিক্ষার্থী তথ্য (STUDENT)</option>
              <option value="TEACHER_MANAGEMENT">শিক্ষক ও স্টাফ (TEACHER)</option>
              <option value="ATTENDANCE">দৈনিক হাজিরা (ATTENDANCE)</option>
              <option value="EXAM">পরীক্ষা ও মার্কস (EXAM)</option>
              <option value="FEES">ফি আদায় (FEES)</option>
              <option value="ACCOUNTING">হিসাবরক্ষণ (ACCOUNTING)</option>
              <option value="DOCUMENTS">নথি ও সনদ (DOCUMENTS)</option>
              <option value="CMS_NOTICES">ওয়েবসাইট নোটিশ (CMS)</option>
              <option value="SMS_GATEWAY">এসএমএস গেটওয়ে (SMS)</option>
              <option value="SETTINGS">প্রতিষ্ঠান সেটিংস (SETTINGS)</option>
              <option value="SECURITY_AUDIT">নিরাপত্তা ও অ্যাক্সেস (SECURITY)</option>
            </select>
          </div>

          {/* Action Type Filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">অ্যাকশন টাইপ</label>
            <select
              value={selectedActionType}
              onChange={(e) => setSelectedActionType(e.target.value)}
              className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium focus:outline-hidden"
            >
              <option value="ALL">সকল অ্যাকশন (All Actions)</option>
              <option value="CREATE">CREATE (তৈরি/নিবন্ধন)</option>
              <option value="UPDATE">UPDATE (সম্পাদনা/পরিবর্তন)</option>
              <option value="APPROVE">APPROVE (অনুমোদন)</option>
              <option value="REJECT">REJECT (প্রত্যাখ্যান)</option>
              <option value="DELETE">DELETE (মুছে ফেলা/আর্কাইভ)</option>
              <option value="LOGIN">LOGIN (লগইন/রোল সুইচ)</option>
              <option value="OVERRIDE">OVERRIDE ({isSuper ? 'সুপার এডমিন ওভাররাইড' : 'প্রশাসনিক ওভাররাইড'})</option>
              <option value="SETTINGS_CHANGE">SETTINGS_CHANGE (সেটিংস)</option>
              <option value="EXPORT">EXPORT (ডেটা এক্সপোর্ট)</option>
            </select>
          </div>

          {/* Severity Filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">ঝুঁকি ও তীব্রতা (Severity)</label>
            <select
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
              className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium focus:outline-hidden"
            >
              <option value="ALL">সকল তীব্রতা (All Severities)</option>
              <option value="critical">CRITICAL (অতি-গুরুত্বপূর্ণ/ডিলিট)</option>
              <option value="high">HIGH (উচ্চ ঝুঁকি/সেটিংস)</option>
              <option value="medium">MEDIUM (মাঝারি/অনুমোদন)</option>
              <option value="low">LOW (সাধারণ ডেটা এন্ট্রি)</option>
              <option value="info">INFO (তথ্যমূলক/লগইন)</option>
            </select>
          </div>

          {/* Date Filter Preset */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">সময়কাল (Time Range)</label>
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as AuditDateFilter)}
              className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium focus:outline-hidden"
            >
              <option value="all">সর্বমোট সময়কাল (All Time)</option>
              <option value="today">আজকের রেকর্ড (Today Only)</option>
              <option value="7days">গত ৭ দিন (Last 7 Days)</option>
              <option value="30days">গত ৩০ দিন (Last 30 Days)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Activity Logs Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/60">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
            প্রদর্শিত রেকর্ড: {filteredLogs.length} টি (মোট {scopedLogsCount} এর মধ্যে)
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            SHA-256 Verifiable Blockchain-ready Audit Chain
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-100/80 dark:bg-slate-900 font-bold border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
              <tr>
                <th className="p-3.5">টাইমস্ট্যাম্প</th>
                {isSuper && <th className="p-3.5 whitespace-nowrap">প্রতিষ্ঠান (Institution)</th>}
                <th className="p-3.5">অপারেটর / ইউজার</th>
                <th className="p-3.5">মডিউল</th>
                <th className="p-3.5">অ্যাকশন</th>
                <th className="p-3.5">তীব্রতা</th>
                <th className="p-3.5">পরিবর্তন ও কার্যবিবরণী</th>
                <th className="p-3.5">টার্গেট আইডি</th>
                <th className="p-3.5">আইপি এড্রেস</th>
                <th className="p-3.5 text-center">পরিদর্শন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={isSuper ? 10 : 9} className="p-8 text-center text-slate-400">
                    <ShieldAlert className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    কোনো অডিট লগ পাওয়া যায়নি। সার্চ ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const logInst =
                    institutions.find((i) => i.id === (log.institution_id || 'inst-001')) ||
                    (log.institution_id === institution.id ? institution : null);
                  const instName = logInst?.name_bn || institution.name_bn || 'শিক্ষা প্রতিষ্ঠান';
                  const instCode = logInst?.code || institution.code || 'OFFICIAL';

                  return (
                    <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors">
                      <td className="p-3.5 text-slate-500 dark:text-slate-400 font-mono text-[11px] whitespace-nowrap">
                        {log.timestamp}
                      </td>
                      {isSuper && (
                        <td className="p-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <Building className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                            <div className="max-w-[170px]">
                              <div className="font-bold text-slate-900 dark:text-white truncate" title={instName}>
                                {instName}
                              </div>
                              <span className="text-[10px] font-mono text-slate-400 font-normal">
                                {instCode}
                              </span>
                            </div>
                          </div>
                        </td>
                      )}
                      <td className="p-3.5 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        <div>{log.user_name}</div>
                        <span className="text-[10px] font-mono text-slate-400 font-normal">
                          Role: {log.user_role}
                        </span>
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-600">
                          {log.module}
                        </span>
                      </td>
                      <td className="p-3.5 whitespace-nowrap">{getActionBadge(log.action_type)}</td>
                      <td className="p-3.5 whitespace-nowrap">{getSeverityBadge(log.severity)}</td>
                      <td className="p-3.5 font-medium text-slate-800 dark:text-slate-200 max-w-xs truncate" title={log.details}>
                        {log.details}
                      </td>
                      <td className="p-3.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {log.target_id}
                      </td>
                      <td className="p-3.5 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                        {log.ip_address}
                      </td>
                      <td className="p-3.5 text-center whitespace-nowrap">
                        <button
                          onClick={() => onInspectLog(log)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-100 dark:bg-slate-700 dark:hover:bg-emerald-950/80 text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-300 transition-colors cursor-pointer"
                          title="বিস্তারিত অডিট পেলোড দেখুন"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
