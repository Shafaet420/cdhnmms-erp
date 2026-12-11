import React, { useState, useMemo, useEffect } from 'react';
import QRCode from 'qrcode';
import { useERP } from '../../context/ERPContext';
import { AuditLog } from '../../types';
import { printElement } from '../../utils/printUtils';
import { Printer, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import {
  buildAdminAuditSummaryText,
  exportAdminAuditCSV,
  filterAdminAuditLogs,
} from './audit-reports/admin-audit/adminAuditExportHelpers';
import { AdminAuditFilterControls } from './audit-reports/admin-audit/AdminAuditFilterControls';
import { AdminAuditPrintableSheet } from './audit-reports/admin-audit/AdminAuditPrintableSheet';

interface AdminAuditReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialLogs?: AuditLog[];
}

export const AdminAuditReportModal: React.FC<AdminAuditReportModalProps> = ({
  isOpen,
  onClose,
  initialLogs,
}) => {
  const { auditLogs, institutions = [], institution, currentUserRole, currentUserRoles = [], addAuditLog, showToast } = useERP();

  const isSuper = currentUserRole === 'super_admin' || (currentUserRoles && currentUserRoles.includes('super_admin'));
  const currentInstId = institution.id || 'inst-001';

  // Institution selector: Super admin can select 'ALL' or a specific institution; Non-super admin is locked to their own institution
  const [selectedInstId, setSelectedInstId] = useState<string>(isSuper ? 'ALL' : currentInstId);

  // Active institution for header/branding
  const activeReportInstitution = useMemo(() => {
    if (!isSuper || selectedInstId !== 'ALL') {
      const targetId = !isSuper ? currentInstId : selectedInstId;
      return institutions.find((i) => i.id === targetId) || institution;
    }
    return null; // Global / all institutions report
  }, [isSuper, selectedInstId, currentInstId, institutions, institution]);

  const targetInst = activeReportInstitution || institution;
  const isMadrasa = !targetInst.category || ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(targetInst.category);

  // Customization & Filter States
  const [reportTitle, setReportTitle] = useState(
    isSuper && selectedInstId === 'ALL'
      ? 'সার্বজনীন মাল্টি-টেন্যান্ট অডিট ও প্রশাসনিক পর্যবেক্ষণ রিপোর্ট'
      : 'প্রাতিষ্ঠানিক অডিট ও প্রশাসনিক পর্যবেক্ষণ রিপোর্ট'
  );
  const [reportSubtitle, setReportSubtitle] = useState(
    isSuper && selectedInstId === 'ALL'
      ? 'সকল নিবন্ধিত শিক্ষা প্রতিষ্ঠানের একীভূত অডিট ট্রেইল ও কার্যক্রম নিরীক্ষা'
      : isMadrasa
      ? 'ম্যানেজিং কমিটি ও মুহতামিম মহোদয়ের প্রশাসনিক নিরীক্ষার জন্য প্রস্তুতকৃত'
      : 'ম্যানেজিং কমিটি ও অধ্যক্ষ মহোদয়ের প্রশাসনিক নিরীক্ষার জন্য প্রস্তুতকৃত'
  );
  const [reportRefNo, setReportRefNo] = useState(() => `ADM-AUD-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`);
  const [preparedByRole] = useState(isSuper ? 'সুপার অ্যাডমিন ও কেন্দ্রীয় অডিটর' : isMadrasa ? 'প্রতিষ্ঠান অ্যাডমিন ও মুহতামিম' : 'প্রতিষ্ঠান অ্যাডমিন ও অধ্যক্ষ');
  const [selectedPeriod, setSelectedPeriod] = useState<'all' | 'today' | '7days' | '30days'>('all');
  const [selectedModule, setSelectedModule] = useState<string>('ALL');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('ALL');
  const [selectedActionType, setSelectedActionType] = useState<string>('ALL');

  // Toggles
  const [includeSummaryKPIs, setIncludeSummaryKPIs] = useState(true);
  const [includeRiskBreakdown, setIncludeRiskBreakdown] = useState(true);
  const [includeChecksums, setIncludeChecksums] = useState(true);
  const [includeSignatures, setIncludeSignatures] = useState(true);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // Generate QR Code for Report Verification
  useEffect(() => {
    const instCode = activeReportInstitution ? activeReportInstitution.code : (institution.code || 'ALL-TENANTS');
    const eiin = activeReportInstitution ? activeReportInstitution.eiin_or_reg_no : (institution.eiin_or_reg_no || 'CENTRAL-PLATFORM');
    const verifyPayload = `${instCode}-AUDIT-VERIFY|REF:${reportRefNo}|DATE:${new Date().toISOString().split('T')[0]}|INST:${instCode}|EIIN:${eiin}`;
    QRCode.toDataURL(verifyPayload, {
      width: 120,
      margin: 1,
      color: { dark: '#047857', light: '#ffffff' },
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error(err));
  }, [reportRefNo, activeReportInstitution, institution.code, institution.eiin_or_reg_no]);

  // Compute logs based on modal filters & tenant scoping
  const logsToDisplay = useMemo(
    () =>
      filterAdminAuditLogs({
        baseList: initialLogs && initialLogs.length > 0 ? initialLogs : auditLogs,
        isSuper,
        currentInstId,
        selectedInstId,
        selectedPeriod,
        selectedModule,
        selectedSeverity,
        selectedActionType,
      }),
    [initialLogs, auditLogs, isSuper, currentInstId, selectedInstId, selectedPeriod, selectedModule, selectedSeverity, selectedActionType]
  );

  // Summary Metrics
  const totalCount = logsToDisplay.length;
  const criticalCount = logsToDisplay.filter((l) => l.severity === 'critical' || l.action_type === 'DELETE' || l.action_type === 'OVERRIDE').length;
  const highCount = logsToDisplay.filter((l) => l.severity === 'high').length;
  const mediumCount = logsToDisplay.filter((l) => l.severity === 'medium').length;
  const lowCount = logsToDisplay.filter((l) => l.severity === 'low' || !l.severity || l.severity === 'info').length;

  const distinctModules = useMemo(() => {
    const set = new Set<string>();
    logsToDisplay.forEach((l) => set.add(l.module));
    return Array.from(set);
  }, [logsToDisplay]);

  const handleChangeInstitution = (nextId: string) => {
    setSelectedInstId(nextId);
    if (nextId === 'ALL') {
      setReportTitle('সার্বজনীন মাল্টি-টেন্যান্ট অডিট ও প্রশাসনিক পর্যবেক্ষণ রিপোর্ট');
      setReportSubtitle('সকল নিবন্ধিত শিক্ষা প্রতিষ্ঠানের একীভূত অডিট ট্রেইল ও কার্যক্রম নিরীক্ষা');
    } else {
      const matched = institutions.find((i) => i.id === nextId);
      setReportTitle(`প্রাতিষ্ঠানিক অডিট ও প্রশাসনিক পর্যবেক্ষণ রিপোর্ট - ${matched?.name_bn || ''}`);
      setReportSubtitle(`${matched?.name_bn || ''} এর অভ্যন্তরীণ প্রশাসনিক ও কমপ্লায়েন্স নিরীক্ষা`);
    }
  };

  // Export to CSV
  const handleExportCSV = () => {
    exportAdminAuditCSV({
      logsToDisplay,
      institutions,
      institution,
      activeReportInstitution,
      isSuper,
      selectedInstId,
      reportRefNo,
    });
    addAuditLog('EXPORT', 'AUDIT_REPORTS', reportRefNo, `প্রশাসনিক অডিট রিভিউ রিপোর্ট (${logsToDisplay.length} টি রেকর্ড) CSV ফরম্যাটে ডাউনলোড সম্পন্ন হয়েছে।`, {
      severity: 'low',
      compliance_tag: 'ADMIN_REPORT_CSV_EXPORT',
    });
    showToast(`প্রশাসনিক অডিট রিপোর্ট CSV ফরম্যাটে সফলভাবে ডাউনলোড হয়েছে (${logsToDisplay.length} টি রেকর্ড)।`, 'success');
  };

  // Trigger Print to PDF
  const handlePrintPDF = () => {
    addAuditLog('EXPORT', 'AUDIT_REPORTS', reportRefNo, `অফিসিয়াল প্রশাসনিক অডিট ও কমপ্লায়েন্স রিপোর্ট (PDF প্রিন্ট ভিউ) তৈরি করা হয়েছে।`, {
      severity: 'low',
      compliance_tag: 'ADMIN_AUDIT_PDF_GENERATED',
    });
    printElement(document.getElementById('admin-audit-report-printable'), reportTitle);
  };

  // Copy Executive Summary to Clipboard
  const handleCopySummary = () => {
    const summaryText = buildAdminAuditSummaryText({
      isSuper,
      selectedInstId,
      activeReportInstitution,
      institution,
      preparedByRole,
      reportTitle,
      reportRefNo,
      totalCount,
      criticalCount,
      distinctModules,
    });
    navigator.clipboard.writeText(summaryText);
    showToast('রিপোর্টের সারসংক্ষেপ ক্লিপবোর্ডে কপি করা হয়েছে।', 'info');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in overflow-y-auto">
      <div className="bg-slate-100 dark:bg-slate-900 w-full max-w-5xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col max-h-[92vh] overflow-hidden">
        <AdminAuditFilterControls
          isMadrasa={isMadrasa}
          isSuper={isSuper}
          institutions={institutions}
          institution={institution}
          auditLogsCount={auditLogs.length}
          logsToDisplayCount={logsToDisplay.length}
          selectedInstId={selectedInstId}
          onChangeInstitution={handleChangeInstitution}
          selectedPeriod={selectedPeriod}
          setSelectedPeriod={setSelectedPeriod}
          selectedModule={selectedModule}
          setSelectedModule={setSelectedModule}
          selectedSeverity={selectedSeverity}
          setSelectedSeverity={setSelectedSeverity}
          selectedActionType={selectedActionType}
          setSelectedActionType={setSelectedActionType}
          includeSummaryKPIs={includeSummaryKPIs}
          setIncludeSummaryKPIs={setIncludeSummaryKPIs}
          includeRiskBreakdown={includeRiskBreakdown}
          setIncludeRiskBreakdown={setIncludeRiskBreakdown}
          includeChecksums={includeChecksums}
          setIncludeChecksums={setIncludeChecksums}
          includeSignatures={includeSignatures}
          setIncludeSignatures={setIncludeSignatures}
          reportRefNo={reportRefNo}
          setReportRefNo={setReportRefNo}
          onCopySummary={handleCopySummary}
          onExportCSV={handleExportCSV}
          onPrintPDF={handlePrintPDF}
          onClose={onClose}
        />

        <AdminAuditPrintableSheet
          activeReportInstitution={activeReportInstitution}
          institutions={institutions}
          institution={institution}
          isSuper={isSuper}
          isMadrasa={isMadrasa}
          selectedInstId={selectedInstId}
          qrDataUrl={qrDataUrl}
          reportTitle={reportTitle}
          reportSubtitle={reportSubtitle}
          reportRefNo={reportRefNo}
          preparedByRole={preparedByRole}
          includeSummaryKPIs={includeSummaryKPIs}
          includeRiskBreakdown={includeRiskBreakdown}
          includeChecksums={includeChecksums}
          includeSignatures={includeSignatures}
          totalCount={totalCount}
          criticalCount={criticalCount}
          highCount={highCount}
          mediumCount={mediumCount}
          lowCount={lowCount}
          distinctModulesCount={distinctModules.length}
          logsToDisplay={logsToDisplay}
        />

        {/* MODAL FOOTER (NO-PRINT) */}
        <div className="p-4 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-3 no-print">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>প্রশাসনিক পর্যালোচনার জন্য A4 সাইজে প্রিন্ট বা PDF সংরক্ষণ করুন অথবা স্প্রেডশীট আকারে CSV ডাউনলোড করুন।</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold cursor-pointer"
            >
              বন্ধ করুন
            </button>
            <button
              onClick={handleExportCSV}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              CSV ডাউনলোড
            </button>
            <button
              onClick={handlePrintPDF}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              PDF রিপোর্ট তৈরি
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
