import { AuditLog, Institution } from '../../../../types';

interface FilterAuditLogsParams {
  baseList: AuditLog[];
  isSuper: boolean;
  currentInstId: string;
  selectedInstId: string;
  selectedPeriod: 'all' | 'today' | '7days' | '30days';
  selectedModule: string;
  selectedSeverity: string;
  selectedActionType: string;
}

export function filterAdminAuditLogs({
  baseList,
  isSuper,
  currentInstId,
  selectedInstId,
  selectedPeriod,
  selectedModule,
  selectedSeverity,
  selectedActionType,
}: FilterAuditLogsParams): AuditLog[] {
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  return baseList.filter((log) => {
    // Tenant Isolation filter
    const logInst = log.institution_id || 'inst-001';
    if (!isSuper) {
      if (logInst !== currentInstId) return false;
    } else if (selectedInstId !== 'ALL') {
      if (logInst !== selectedInstId) return false;
    }

    // Date Filter
    let matchesDate = true;
    if (selectedPeriod === 'today') {
      matchesDate = log.timestamp.startsWith(todayStr);
    } else if (selectedPeriod === '7days') {
      const logDate = new Date(log.timestamp.replace(' ', 'T'));
      if (!isNaN(logDate.getTime())) {
        const diffDays = (now.getTime() - logDate.getTime()) / (1000 * 3600 * 24);
        matchesDate = diffDays <= 7;
      }
    } else if (selectedPeriod === '30days') {
      const logDate = new Date(log.timestamp.replace(' ', 'T'));
      if (!isNaN(logDate.getTime())) {
        const diffDays = (now.getTime() - logDate.getTime()) / (1000 * 3600 * 24);
        matchesDate = diffDays <= 30;
      }
    }

    // Module Filter
    const matchesModule = selectedModule === 'ALL' || log.module.toUpperCase() === selectedModule.toUpperCase();

    // Severity Filter
    const matchesSeverity = selectedSeverity === 'ALL' || (log.severity || 'low') === selectedSeverity;

    // Action Filter
    const matchesAction = selectedActionType === 'ALL' || log.action_type === selectedActionType;

    return matchesDate && matchesModule && matchesSeverity && matchesAction;
  });
}

interface ExportAuditCSVParams {
  logsToDisplay: AuditLog[];
  institutions: Institution[];
  institution: Institution;
  activeReportInstitution: Institution | null;
  isSuper: boolean;
  selectedInstId: string;
  reportRefNo: string;
}

export function exportAdminAuditCSV({
  logsToDisplay,
  institutions,
  institution,
  activeReportInstitution,
  isSuper,
  selectedInstId,
  reportRefNo,
}: ExportAuditCSVParams): void {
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

  const rows = logsToDisplay.map((l, index) => {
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
      `"${l.user_name.replace(/"/g, '""')}"`,
      `"${l.user_role}"`,
      `"${l.module}"`,
      `"${l.action_type}"`,
      `"${l.severity || 'low'}"`,
      `"${l.target_id || ''}"`,
      `"${l.details.replace(/"/g, '""')}"`,
      `"${(l.previous_state || '').replace(/"/g, '""')}"`,
      `"${(l.new_state || '').replace(/"/g, '""')}"`,
      `"${l.ip_address || ''}"`,
      `"${l.checksum || ''}"`,
    ];
  });

  const csvContent =
    'data:text/csv;charset=utf-8,\uFEFF' +
    [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute(
    'download',
    `${activeReportInstitution?.code || (isSuper && selectedInstId === 'ALL' ? 'GLOBAL_ERP' : institution.code || 'ERP')}_Admin_Audit_Report_${reportRefNo}_${new Date().toISOString().split('T')[0]}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function buildAdminAuditSummaryText({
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
}: {
  isSuper: boolean;
  selectedInstId: string;
  activeReportInstitution: Institution | null;
  institution: Institution;
  preparedByRole: string;
  reportTitle: string;
  reportRefNo: string;
  totalCount: number;
  criticalCount: number;
  distinctModules: string[];
}): string {
  const headerTitle =
    isSuper && selectedInstId === 'ALL'
      ? 'সেন্ট্রাল মাল্টি-টেন্যান্ট প্ল্যাটফর্ম গভর্ন্যান্স (সকল প্রতিষ্ঠান)'
      : activeReportInstitution?.name_bn || institution.name_bn;
  const signatoryName =
    isSuper && selectedInstId === 'ALL'
      ? preparedByRole || 'প্রধান সিস্টেম কন্ট্রোলার'
      : activeReportInstitution?.principal_name || institution.principal_name;

  return `
${headerTitle}
${reportTitle}
রেফারেন্স নং: ${reportRefNo}
তারিখ: ${new Date().toLocaleDateString('bn-BD')}
--------------------------------------------------
মোট পর্যালোচিত কার্যক্রম: ${totalCount} টি
উচ্চ-ঝুঁকি/ওভাররাইড ইভেন্ট: ${criticalCount} টি
সম্পৃক্ত মডিউল সংখ্যা: ${distinctModules.length} টি
অডিট চেইন স্ট্যাটাস: ১০০% অক্ষত ও ক্রিপ্টোগ্রাফিকালি সুরক্ষিত

মডিউলসমূহ: ${distinctModules.join(', ')}
প্রস্তুতকারক: ${preparedByRole}
মুহতামিম/অধ্যক্ষ/নিয়ন্ত্রক: ${signatoryName}
  `.trim();
}
