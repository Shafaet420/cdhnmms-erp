import React, { useState, useEffect, useMemo, useRef } from 'react';
import QRCode from 'qrcode';
import { useERP } from '../../context/ERPContext';
import { Printer } from 'lucide-react';
import { printElement } from '../../utils/printUtils';
import {
  buildDocumentQrToken,
  CERTIFICATE_DOCUMENT_TYPES,
  STANDARD_SPECIALIZED_TYPES,
} from './document-renderer/documentRendererHelpers';
import { IdCardTemplates } from './document-renderer/IdCardTemplates';
import {
  isHorizontalIdCardTemplate,
  resolveRoleIdCardTemplateId,
} from './document-renderer/idCardTemplateCatalog';
import { CertificatesTemplate } from './document-renderer/CertificatesTemplate';
import { MarksheetTemplate, AdmitCardTemplate } from './document-renderer/MarksheetAndAdmitTemplates';
import { FourSemesterResultTemplate } from './document-renderer/FourSemesterResultTemplate';
import { FeeReceiptTemplate, SalaryPayslipTemplate } from './document-renderer/FeeAndSalaryTemplates';
import { AdmissionFormTemplate } from './document-renderer/AdmissionFormTemplate';
import { UniversalDynamicTemplate } from './document-renderer/UniversalDynamicTemplate';

export interface DocumentRendererProps {
  documentType:
    | 'Student ID Card'
    | 'Teacher ID Card'
    | 'Staff ID Card'
    | 'Admit Card'
    | 'Marksheet'
    | '4-Semester Result Sheet'
    | 'Transfer Certificate'
    | 'Testimonial'
    | 'Character Certificate'
    | 'Bonafide Certificate'
    | 'Experience Certificate'
    | 'Salary Certificate'
    | 'Salary Payslip'
    | 'Fee Receipt'
    | 'Admission Form'
    | string;
  data: any;
  template?: any;
  customBody?: string;
  watermark?: string;
  borderStyle?: string;
  onPrint?: () => void | boolean;
  hidePrintButton?: boolean;
}

export const DocumentRenderer: React.FC<DocumentRendererProps> = ({
  documentType,
  data,
  template,
  customBody,
  watermark,
  borderStyle,
  onPrint,
  hidePrintButton = false,
}) => {
  const { institution, securitySettings } = useERP();
  const isMadrasa =
    !institution?.category ||
    [
      'Qaumi_Madrasa',
      'Alia_Madrasa',
      'Noorani_Hafizia',
      'madrasa_nurani',
      'madrasa_qawmi',
      'madrasa_hifz',
      'islamic_academy',
    ].includes(institution.category);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [photoLoadError, setPhotoLoadError] = useState<boolean>(false);

  useEffect(() => {
    setPhotoLoadError(false);
  }, [data?.photo_url]);

  const validPhotoUrl = data?.photo_url && !photoLoadError ? data.photo_url : '';
  const resolvedControllerSig = data?.controller_signature || institution?.controller_signature_url || '';

  const qrToken = useMemo(
    () => buildDocumentQrToken(documentType, data, institution, securitySettings?.hmac_secret_salt),
    [documentType, data, institution, securitySettings?.hmac_secret_salt]
  );

  useEffect(() => {
    QRCode.toDataURL(qrToken, { width: 140, margin: 1, color: { dark: '#047857', light: '#ffffff' } })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error(err));
  }, [qrToken]);

  const printAreaRef = useRef<HTMLDivElement>(null);
  const mobileViewportRef = useRef<HTMLDivElement>(null);

  const isIdCard =
    documentType === 'Student ID Card' ||
    documentType === 'Teacher ID Card' ||
    documentType === 'Staff ID Card';
  const isCompactSheet =
    documentType === 'Admit Card' ||
    documentType === 'Fee Receipt' ||
    documentType === 'Money Receipt';
  const isHorizontalId =
    isIdCard && isHorizontalIdCardTemplate(resolveRoleIdCardTemplateId(documentType, institution));
  const isLandscapeSheet = documentType === '4-Semester Result Sheet';
  const targetSheetWidth = isIdCard
    ? isHorizontalId
      ? 700
      : 540
    : isCompactSheet
    ? 672
    : isLandscapeSheet
    ? 1040
    : 760;

  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [naturalHeight, setNaturalHeight] = useState<number>(0);
  const [mobileFitMode, setMobileFitMode] = useState<'fit' | 'scroll'>('fit');

  useEffect(() => {
    const wrapperEl = mobileViewportRef.current;
    const sheetEl = printAreaRef.current;
    if (!wrapperEl) return;

    const updateMobileMetrics = () => {
      const mobile = typeof window !== 'undefined' && window.innerWidth < 768;
      setIsMobileViewport(mobile);
      if (mobile && mobileViewportRef.current) {
        setContainerWidth(mobileViewportRef.current.clientWidth);
      }
      if (mobile && printAreaRef.current) {
        setNaturalHeight(printAreaRef.current.offsetHeight);
      }
    };

    updateMobileMetrics();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateMobileMetrics) : null;
    if (ro) {
      ro.observe(wrapperEl);
      if (sheetEl) ro.observe(sheetEl);
    }
    window.addEventListener('resize', updateMobileMetrics);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateMobileMetrics);
    };
  }, [documentType, data, qrDataUrl]);

  const canScaleOnMobile = isMobileViewport && containerWidth > 0 && containerWidth < targetSheetWidth;
  const fitRatio = canScaleOnMobile
    ? Math.max(0.35, Math.min(1, Number(((containerWidth - 4) / targetSheetWidth).toFixed(3))))
    : 1;
  const activeMobileScale = canScaleOnMobile && mobileFitMode === 'fit' ? fitRatio : 1;

  const handlePrint = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (onPrint) {
      const handled = onPrint();
      if (handled !== false) return;
    }
    const element =
      printAreaRef.current ||
      document.getElementById('ude-render-canvas') ||
      (document.querySelector('.print-area') as HTMLElement);
    printElement(
      element,
      `${documentType} - ${data?.recipient_name || data?.name_bn || data?.student_name || ''}`
    );
  };

  const sharedTemplateProps = {
    documentType,
    data,
    institution,
    isMadrasa,
    qrDataUrl,
    validPhotoUrl,
    resolvedControllerSig,
    onPhotoError: () => setPhotoLoadError(true),
  };

  const renderTemplate = () => {
    if (isIdCard) {
      return <IdCardTemplates {...sharedTemplateProps} />;
    }
    if (CERTIFICATE_DOCUMENT_TYPES.includes(documentType)) {
      return <CertificatesTemplate {...sharedTemplateProps} />;
    }
    if (documentType === 'Marksheet') {
      return <MarksheetTemplate {...sharedTemplateProps} />;
    }
    if (documentType === '4-Semester Result Sheet') {
      return <FourSemesterResultTemplate {...sharedTemplateProps} />;
    }
    if (documentType === 'Admit Card') {
      return <AdmitCardTemplate {...sharedTemplateProps} />;
    }
    if (documentType === 'Fee Receipt' || documentType === 'Money Receipt') {
      return <FeeReceiptTemplate {...sharedTemplateProps} />;
    }
    if (documentType === 'Salary Payslip') {
      return <SalaryPayslipTemplate {...sharedTemplateProps} />;
    }
    if (documentType === 'Admission Form') {
      return <AdmissionFormTemplate {...sharedTemplateProps} />;
    }
    if (!STANDARD_SPECIALIZED_TYPES.includes(documentType)) {
      return (
        <UniversalDynamicTemplate
          {...sharedTemplateProps}
          template={template}
          customBody={customBody}
          watermark={watermark}
          borderStyle={borderStyle}
        />
      );
    }
    return null;
  };

  return (
    <div
      className={`bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200 p-4 sm:p-6 my-2 ${
        isLandscapeSheet ? 'max-w-[1100px]' : 'max-w-5xl'
      } mx-auto w-full print:p-0 print:m-0 print:border-none print:shadow-none print:rounded-none`}
    >
      {/* Top Action Bar (hidden in print) */}
      {(!hidePrintButton || canScaleOnMobile) && (
        <div className="no-print flex flex-wrap justify-between items-center gap-2 pb-4 mb-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 font-bold text-xs">
              {documentType}
            </span>
            <span className="text-xs text-slate-500 font-medium hidden sm:inline">A4 / ID Card Print Ready</span>
          </div>
          <div className="flex items-center gap-2">
            {canScaleOnMobile && (
              <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setMobileFitMode('fit')}
                  className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                    mobileFitMode === 'fit'
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ফিট ভিউ ({Math.round(fitRatio * 100)}%)
                </button>
                <button
                  type="button"
                  onClick={() => setMobileFitMode('scroll')}
                  className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                    mobileFitMode === 'scroll'
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ১০০% স্ক্রল
                </button>
              </div>
            )}
            {!hidePrintButton && (
              <button
                type="button"
                onClick={handlePrint}
                className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-emerald-700 active:scale-95 transition-all shadow-sm cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                প্রিন্ট করুন
              </button>
            )}
          </div>
        </div>
      )}

      {/* DOCUMENT BODY */}
      <div
        ref={mobileViewportRef}
        className={`erp-mobile-scale-viewport w-full pb-2 ${
          activeMobileScale < 1 ? 'overflow-x-hidden overflow-y-visible' : 'overflow-x-auto'
        }`}
        style={
          activeMobileScale < 1 && naturalHeight > 0
            ? { height: `${Math.ceil(naturalHeight * activeMobileScale) + 8}px` }
            : undefined
        }
      >
        <div
          className="erp-mobile-scale-stage"
          style={
            canScaleOnMobile
              ? {
                  width: `${targetSheetWidth}px`,
                  minWidth: `${targetSheetWidth}px`,
                  transform: activeMobileScale < 1 ? `scale(${activeMobileScale})` : undefined,
                  transformOrigin: activeMobileScale < 1 ? 'top left' : undefined,
                }
              : undefined
          }
        >
          <div ref={printAreaRef} className="print-area" data-qr-loading={qrDataUrl ? 'false' : 'true'}>
            {renderTemplate()}
          </div>
        </div>
      </div>
    </div>
  );
};
