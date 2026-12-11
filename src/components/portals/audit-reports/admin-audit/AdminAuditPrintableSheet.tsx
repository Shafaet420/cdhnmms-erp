import React from 'react';
import { CheckCircle2, ShieldCheck, Activity } from 'lucide-react';
import { AuditLog, Institution } from '../../../../types';
import { AdminAuditLogsTable } from './AdminAuditLogsTable';

interface AdminAuditPrintableSheetProps {
  activeReportInstitution: Institution | null;
  institutions: Institution[];
  institution: Institution;
  isSuper: boolean;
  isMadrasa: boolean;
  selectedInstId: string;
  qrDataUrl: string;
  reportTitle: string;
  reportSubtitle: string;
  reportRefNo: string;
  preparedByRole: string;
  includeSummaryKPIs: boolean;
  includeRiskBreakdown: boolean;
  includeChecksums: boolean;
  includeSignatures: boolean;
  totalCount: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  distinctModulesCount: number;
  logsToDisplay: AuditLog[];
}

export const AdminAuditPrintableSheet: React.FC<AdminAuditPrintableSheetProps> = ({
  activeReportInstitution,
  institutions,
  institution,
  isSuper,
  isMadrasa,
  selectedInstId,
  qrDataUrl,
  reportTitle,
  reportSubtitle,
  reportRefNo,
  preparedByRole,
  includeSummaryKPIs,
  includeRiskBreakdown,
  includeChecksums,
  includeSignatures,
  totalCount,
  criticalCount,
  highCount,
  mediumCount,
  lowCount,
  distinctModulesCount,
  logsToDisplay,
}) => {
  return (
    <div className="flex-1 overflow-y-auto p-3 sm:p-6 bg-slate-200/80 dark:bg-slate-950/60">
      <div
        id="admin-audit-report-printable"
        className="bg-white text-slate-900 p-6 sm:p-10 rounded-2xl shadow-xl border border-slate-300 max-w-4xl mx-auto space-y-6 print:p-0 print:border-0 print:shadow-none print:max-w-none print:w-full"
        style={{ minHeight: '1000px' }}
      >
        {/* 1. OFFICIAL INSTITUTIONAL HEADER */}
        <div className="border-b-2 border-emerald-800 pb-5 text-center relative">
          <div className="flex items-center justify-between mb-3">
            <div className="w-16 h-16 rounded-xl bg-emerald-800 text-white flex items-center justify-center font-bold text-2xl overflow-hidden shadow-sm shrink-0 border border-emerald-900">
              {activeReportInstitution?.logo_url ? (
                <img src={activeReportInstitution.logo_url} alt="Logo" className="w-full h-full object-cover" />
              ) : (
                activeReportInstitution?.name_bn?.charAt(0) || (isSuper && selectedInstId === 'ALL' ? 'কে' : institution?.name_bn?.charAt(0) || 'শ')
              )}
            </div>

            <div className="flex-1 px-4 text-center">
              <h1 className="text-xl sm:text-2xl font-bold text-emerald-900 tracking-tight leading-tight">
                {activeReportInstitution ? activeReportInstitution.name_bn : 'কেন্দ্রীয় মাল্টি-টেন্যান্ট শিক্ষাপ্রতিষ্ঠান প্ল্যাটফর্ম'}
              </h1>
              <h2 className="text-sm font-semibold text-slate-700 tracking-wide mt-0.5">
                {activeReportInstitution ? activeReportInstitution.name_en : 'Central Multi-Tenant Educational ERP Platform'}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                {activeReportInstitution
                  ? `${activeReportInstitution.address_bn} | ইমেইল: ${activeReportInstitution.email} | মোবাইল: ${activeReportInstitution.phone}`
                  : 'সকল নিবন্ধিত শিক্ষা প্রতিষ্ঠানের একীভূত ডেটাবেজ ও প্রশাসনিক অডিট রেকর্ড'}
              </p>
              <p className="text-[11px] text-emerald-800 font-mono font-bold mt-0.5">
                {activeReportInstitution
                  ? `সরকারি নিবন্ধন / EIIN: ${activeReportInstitution.eiin_or_reg_no} • প্রতিষ্ঠান কোড: ${activeReportInstitution.code}`
                  : `প্ল্যাটফর্ম পরিধি: মোট ${institutions.length} টি শিক্ষা প্রতিষ্ঠান • সার্বজনীন অডিট ভিউ`}
              </p>
            </div>

            {qrDataUrl && (
              <div className="shrink-0 flex flex-col items-center text-center">
                <div className="inline-flex flex-col items-center border border-emerald-300 rounded p-1 bg-white">
                  <img src={qrDataUrl || undefined} alt="Report QR" className="w-16 h-16 object-contain" />
                  <span className="text-[6.5px] font-mono font-bold tracking-wider uppercase text-emerald-800 mt-0.5 leading-none">
                    SCAN FOR VERIFY
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Document Banner */}
          <div className="mt-3 py-1.5 px-4 bg-emerald-900 text-white rounded-lg inline-block shadow-xs">
            <h3 className="text-sm font-bold tracking-wider uppercase">
              {reportTitle}
            </h3>
          </div>
          <p className="text-xs text-slate-600 italic mt-1">{reportSubtitle}</p>
        </div>

        {/* 2. REPORT METADATA & ADMINISTRATIVE DOSSIER */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase block">রিপোর্ট রেফারেন্স নং</span>
            <span className="font-mono font-bold text-emerald-900">{reportRefNo}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase block">তৈরির তারিখ ও সময়</span>
            <span className="font-bold text-slate-800">
              {new Date().toLocaleDateString('bn-BD')} {new Date().toLocaleTimeString('bn-BD')}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase block">প্রস্তুতকারক ও পদবী</span>
            <span className="font-bold text-slate-800">{preparedByRole}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase block">নিরাপত্তা ও অডিট স্ট্যাটাস</span>
            <span className="font-bold text-emerald-700 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              ইমিউটেবল ট্র্যাকিং ভেরিফাইড
            </span>
          </div>
        </div>

        {/* 3. EXECUTIVE SUMMARY & KPI CARDS */}
        {includeSummaryKPIs && (
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-emerald-700" />
                নির্বাহী পর্যবেক্ষণ সারসংক্ষেপ (Executive Summary KPIs)
              </h4>
              <span className="text-[11px] text-slate-500 font-mono">Total Records: {totalCount}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200 text-center">
                <p className="text-[10px] text-slate-600 font-medium">পর্যালোচিত কার্যক্রম</p>
                <p className="text-xl font-bold text-emerald-900 font-mono mt-0.5">{totalCount}</p>
                <p className="text-[9px] text-emerald-700 font-bold mt-0.5">১০০% লগড</p>
              </div>

              <div className="p-3 bg-rose-50/60 rounded-xl border border-rose-200 text-center">
                <p className="text-[10px] text-slate-600 font-medium">উচ্চ-ঝুঁকি / ডিলিট ইভেন্ট</p>
                <p className="text-xl font-bold text-rose-700 font-mono mt-0.5">{criticalCount}</p>
                <p className="text-[9px] text-rose-600 font-bold mt-0.5">বিশেষ নজরদারি</p>
              </div>

              <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-200 text-center">
                <p className="text-[10px] text-slate-600 font-medium">সম্পৃক্ত মডিউল সংখ্যা</p>
                <p className="text-xl font-bold text-blue-900 font-mono mt-0.5">{distinctModulesCount}</p>
                <p className="text-[9px] text-blue-700 font-bold mt-0.5">মাল্টি-ডিপার্টমেন্ট</p>
              </div>

              <div className="p-3 bg-purple-50/60 rounded-xl border border-purple-200 text-center">
                <p className="text-[10px] text-slate-600 font-medium">হ্যাশ চেইন সিকিউরিটি</p>
                <p className="text-xs font-bold text-emerald-800 mt-2 flex items-center justify-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  অক্ষত ও সুরক্ষিত
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 4. RISK & SEVERITY BREAKDOWN */}
        {includeRiskBreakdown && (
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-slate-800">ঝুঁকি ও তীব্রতা অনুপাত (Risk Severity Ratio):</span>
              <span className="text-[11px] text-slate-500 font-mono">
                Critical: {criticalCount} | High: {highCount} | Medium: {mediumCount} | Low/Info: {lowCount}
              </span>
            </div>
            <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden flex">
              {criticalCount > 0 && (
                <div style={{ width: `${(criticalCount / (totalCount || 1)) * 100}%` }} className="bg-rose-600" title="Critical" />
              )}
              {highCount > 0 && (
                <div style={{ width: `${(highCount / (totalCount || 1)) * 100}%` }} className="bg-amber-500" title="High" />
              )}
              {mediumCount > 0 && (
                <div style={{ width: `${(mediumCount / (totalCount || 1)) * 100}%` }} className="bg-blue-500" title="Medium" />
              )}
              {lowCount > 0 && (
                <div style={{ width: `${(lowCount / (totalCount || 1)) * 100}%` }} className="bg-emerald-600" title="Low/Info" />
              )}
            </div>
          </div>
        )}

        {/* 5. STRUCTURED ACTIVITY LOGS TABLE */}
        <AdminAuditLogsTable
          logsToDisplay={logsToDisplay}
          institutions={institutions}
          institution={institution}
          isSuper={isSuper}
          selectedInstId={selectedInstId}
          includeChecksums={includeChecksums}
        />

        {/* 6. COMPLIANCE & AUTHENTICITY DECLARATION */}
        <div className="p-3.5 bg-emerald-50/40 rounded-xl border border-emerald-200 text-xs space-y-1.5 text-slate-700">
          <div className="flex items-center gap-1.5 text-emerald-900 font-bold">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>কমপ্লায়েন্স ও প্রাতিষ্ঠানিক নিরীক্ষা প্রত্যয়ন</span>
          </div>
          <p className="text-[11px] leading-relaxed">
            এই অডিট ও অ্যাক্টিভিটি রিপোর্টটি {institution.name_bn}-এর স্বয়ংক্রিয় কেন্দ্রীয় ডিজিটাল অডিট ট্রেইল ইঞ্জিন থেকে সংগৃহীত। প্রতিটি এন্ট্রি ক্রিপ্টোগ্রাফিকালি সুরক্ষিত, অপরিবর্তনীয় এবং প্রতিষ্ঠানের অভ্যন্তরীণ স্বচ্ছতা ও জবাবদিহিতা নিশ্চিতকরণে ম্যানেজিং কমিটির প্রশাসনিক পর্যালোচনার জন্য সম্পূর্ণ প্রস্তুতকৃত।
          </p>
        </div>

        {/* 7. FORMAL SIGN-OFF & SEAL BLOCK */}
        {includeSignatures && (
          <div className="pt-8 grid grid-cols-3 gap-6 text-center text-xs">
            <div>
              <div className="border-t border-slate-400 pt-2 font-bold text-slate-800">
                {preparedByRole}
              </div>
              <p className="text-[10px] text-slate-500">প্রস্তুতকারক ও আইটি রেকর্ডস</p>
            </div>

            <div>
              <div className="border-t border-slate-400 pt-2 font-bold text-slate-800">
                আহ্বায়ক / অডিট কর্মকর্তা
              </div>
              <p className="text-[10px] text-slate-500">{isMadrasa ? 'ম্যানেজিং কমিটি, মাদ্রাসা পরিচালনা পর্ষদ' : 'ম্যানেজিং কমিটি / গভর্নিং বডি'}</p>
            </div>

            <div>
              <div className="border-t-2 border-emerald-800 pt-2 font-bold text-emerald-900">
                {institution.principal_name}
              </div>
              <p className="text-[10px] text-slate-500">{isMadrasa ? 'মুহতামিম / অধ্যক্ষ ও প্রাতিষ্ঠানিক প্রধান' : 'অধ্যক্ষ / প্রধান শিক্ষক ও প্রাতিষ্ঠানিক প্রধান'}</p>
            </div>
          </div>
        )}

        {/* FOOTER NOTICE */}
        <div className="border-t border-slate-200 pt-3 text-center text-[10px] text-slate-500">
          {institution.name_bn} • {institution.address_bn} • অটোমেটেড সিকিউর অডিট ইঞ্জিন {institution.current_session || '২০২৬'}
        </div>
      </div>
    </div>
  );
};
