import React, { useState, useEffect, useRef } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { AdmissionApplication } from '../../types';
import { Search, AlertCircle, GraduationCap, ShieldCheck, Phone, Hash, Loader2 } from 'lucide-react';
import QRCode from 'qrcode';
import { normalizeBdMobile, isValidBdMobile } from '../../utils/numberValidation';
import {
  getStepProgress,
  buildWorkflowSteps,
  findAdmissionMatchTwoFactorLocal,
  fetchAdmissionTrackTwoFactor,
} from './admission-tracking/admissionTrackingHelpers';
import { AdmissionTrackingTimelineCard } from './admission-tracking/AdmissionTrackingTimelineCard';
import { AdmissionTrackingSlipModal } from './admission-tracking/AdmissionTrackingSlipModal';

interface AdmissionTrackingViewProps {
  initialQuery?: string;
  initialMobile?: string;
  onNavigateToApply?: () => void;
  isModal?: boolean;
  onClose?: () => void;
}

export const AdmissionTrackingView: React.FC<AdmissionTrackingViewProps> = ({
  initialQuery = '',
  initialMobile = '',
  onNavigateToApply,
  isModal: _isModal = false,
  onClose: _onClose,
}) => {
  const { institution, showToast } = useERP();
  const { admissions, classes } = useAcademic();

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

  const instAdmissions = React.useMemo(
    () => (admissions || []).filter((a) => (a.institution_id || 'inst-001') === (institution?.id || 'inst-001')),
    [admissions, institution?.id]
  );

  const [applicationNo, setApplicationNo] = useState(initialQuery);
  const [guardianMobile, setGuardianMobile] = useState(initialMobile);
  const [activeApplication, setActiveApplication] = useState<AdmissionApplication | null>(null);
  const [isMaskedPublic, setIsMaskedPublic] = useState(true);
  const [hasSearched, setHasSearched] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [showSlipModal, setShowSlipModal] = useState(false);
  const printableSlipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveApplication(null);
    setHasSearched(false);
    setSearchError('');
    if (!initialQuery.trim()) {
      setApplicationNo('');
    }
    if (!initialMobile.trim()) {
      setGuardianMobile('');
    }
  }, [institution?.id]);

  useEffect(() => {
    if (initialQuery.trim()) {
      setApplicationNo(initialQuery.trim());
    }
  }, [initialQuery]);

  useEffect(() => {
    if (initialMobile.trim()) {
      setGuardianMobile(initialMobile.trim());
    }
  }, [initialMobile]);

  useEffect(() => {
    if (activeApplication) {
      const isVerifiedApp = ['Verified', 'Under Review', 'Approved', 'Completed'].includes(
        activeApplication.workflow_status
      );
      const qrData = JSON.stringify({
        app_no: activeApplication.application_no,
        class_id: activeApplication.class_id,
        status: activeApplication.workflow_status,
        payment_status: activeApplication.payment_status || 'Unpaid',
        eiin: institution?.eiin_or_reg_no || institution?.code || 'VERIFIED',
        verified: isVerifiedApp,
      });
      QRCode.toDataURL(qrData, { width: 140, margin: 1 })
        .then((url) => setQrCodeUrl(url))
        .catch((err) => console.error('QR code generation error:', err));
    }
  }, [activeApplication, institution]);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSearching) return;

    const cleanAppNo = applicationNo.trim();
    const cleanMobile = normalizeBdMobile(guardianMobile.trim());

    if (!cleanAppNo || cleanAppNo.length < 4) {
      const msg = 'অনুগ্রহ করে সঠিক ভর্তি আবেদন নম্বর (যেমন: ADM-2026-001) প্রদান করুন।';
      setSearchError(msg);
      showToast(msg, 'warning');
      return;
    }

    if (!isValidBdMobile(cleanMobile)) {
      const msg = 'অনুগ্রহ করে আবেদনে ব্যবহৃত অভিভাবকের সঠিক ১১ ডিজিটের মোবাইল নম্বর প্রদান করুন।';
      setSearchError(msg);
      showToast(msg, 'warning');
      return;
    }

    setIsSearching(true);
    setHasSearched(true);
    setSearchError('');

    try {
      const result = await fetchAdmissionTrackTwoFactor(cleanAppNo, cleanMobile, institution, classes);
      if (result.application) {
        setActiveApplication(result.application);
        setIsMaskedPublic(result.isMaskedPublic);
        return;
      }

      // Offline/local fallback (still strictly 2-factor and masked)
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const localMatch = findAdmissionMatchTwoFactorLocal(instAdmissions, cleanAppNo, cleanMobile);
        if (localMatch) {
          setActiveApplication(localMatch);
          setIsMaskedPublic(true);
          return;
        }
      }

      setActiveApplication(null);
      const notFoundMsg = result.error || 'আবেদন নম্বর ও মোবাইল নম্বর মেলেনি।';
      setSearchError(notFoundMsg);
      showToast(notFoundMsg, 'error');
    } catch {
      const localMatch = findAdmissionMatchTwoFactorLocal(instAdmissions, cleanAppNo, cleanMobile);
      if (localMatch) {
        setActiveApplication(localMatch);
        setIsMaskedPublic(true);
      } else {
        setActiveApplication(null);
        const errMsg = 'আবেদন নম্বর ও মোবাইল নম্বর মেলেনি।';
        setSearchError(errMsg);
        showToast(errMsg, 'error');
      }
    } finally {
      setIsSearching(false);
    }
  };

  const appliedClass = activeApplication
    ? classes.find((c) => c.id === activeApplication.class_id)
    : null;

  const stepInfo = activeApplication
    ? getStepProgress(activeApplication.workflow_status)
    : { index: 0, label: '', color: 'gray' };
  const steps = buildWorkflowSteps(stepInfo, activeApplication, isMadrasa, institution);

  return (
    <div className="w-full space-y-6">
      {/* Top Banner & Two-Factor Search Section */}
      <div className="bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-emerald-800/50 relative overflow-hidden">
        <div className="absolute -right-16 -bottom-16 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-4 right-6 opacity-10">
          <GraduationCap className="w-40 h-40" />
        </div>

        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-emerald-200 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>
              সেশন {institution?.current_session || new Date().getFullYear()} · দুই-ধাপের সুরক্ষিত ভর্তি ট্র্যাকিং
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-white">
            ভর্তি আবেদনের লাইভ স্ট্যাটাস অনুসন্ধান
          </h2>
          <p className="text-xs sm:text-sm text-emerald-100/85 leading-relaxed max-w-2xl">
            শিক্ষার্থীর ব্যক্তিগত তথ্যের গোপনীয়তা রক্ষার্থে{' '}
            <strong className="text-white">আবেদন নম্বর</strong> (যেমন:{' '}
            <span className="font-mono tabular-nums text-amber-300">
              {`ADM-${institution?.current_session || new Date().getFullYear()}-001`}
            </span>
            ) এবং আবেদনে ব্যবহৃত{' '}
            <strong className="text-white">অভিভাবকের ১১ ডিজিটের মোবাইল নম্বর</strong>—উভয়ই প্রদান করুন।
          </p>

          {/* Two-Factor Search Form */}
          <form onSubmit={handleSearch} className="pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-white/10 dark:bg-slate-950/40 p-2.5 rounded-2xl border border-white/20 backdrop-blur-md">
              <div className="relative sm:col-span-5">
                <Hash className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-600" />
                <input
                  type="text"
                  value={applicationNo}
                  onChange={(e) => setApplicationNo(e.target.value)}
                  placeholder="আবেদন নম্বর (ADM-2026-001)"
                  aria-label="ভর্তি আবেদন নম্বর"
                  className="w-full pl-10 pr-3 py-3 bg-white text-slate-900 rounded-xl text-xs sm:text-sm font-mono tabular-nums font-medium focus:outline-hidden focus:ring-2 focus:ring-emerald-400 placeholder:text-slate-400 shadow-inner"
                />
              </div>
              <div className="relative sm:col-span-4">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-600" />
                <input
                  type="tel"
                  inputMode="numeric"
                  value={guardianMobile}
                  onChange={(e) => setGuardianMobile(e.target.value)}
                  placeholder="অভিভাবকের মোবাইল (017XXXXXXXX)"
                  aria-label="অভিভাবকের ১১ ডিজিটের মোবাইল নম্বর"
                  className="w-full pl-10 pr-3 py-3 bg-white text-slate-900 rounded-xl text-xs sm:text-sm font-mono tabular-nums font-medium focus:outline-hidden focus:ring-2 focus:ring-emerald-400 placeholder:text-slate-400 shadow-inner"
                />
              </div>
              <button
                type="submit"
                disabled={isSearching}
                className="sm:col-span-3 px-5 py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isSearching ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>{isSearching ? 'যাচাই হচ্ছে...' : 'স্ট্যাটাস দেখুন'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Main Result Display */}
      {activeApplication ? (
        <AdmissionTrackingTimelineCard
          activeApplication={activeApplication}
          appliedClass={appliedClass}
          matchedStudent={null}
          institution={institution}
          isMadrasa={isMadrasa}
          stepInfo={stepInfo}
          steps={steps}
          qrCodeUrl={qrCodeUrl}
          isMaskedPublic={isMaskedPublic}
          onOpenSlipModal={() => setShowSlipModal(true)}
          onNavigateToApply={onNavigateToApply}
        />
      ) : hasSearched ? (
        <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-4 max-w-md mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto border border-amber-200 dark:border-amber-800">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h3 className="font-bold text-base text-slate-900 dark:text-white">
            আবেদন নম্বর ও মোবাইল নম্বর মেলেনি
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {searchError ||
              'প্রদত্ত আবেদন নম্বর এবং অভিভাবকের ১১ ডিজিটের মোবাইল নম্বর পুনরায় যাচাই করে চেষ্টা করুন। নিরাপত্তার স্বার্থে কোনো ব্যক্তিগত তথ্য প্রদর্শন করা হয়নি।'}
          </p>
          {onNavigateToApply && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onNavigateToApply}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-colors whitespace-nowrap"
              >
                অনলাইনে নতুন ভর্তি আবেদন করুন
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-3 max-w-lg mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto border border-emerald-200 dark:border-emerald-800">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
            আবেদন নম্বর ও অভিভাবকের মোবাইল দিয়ে নিরাপদ ট্র্যাকিং
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            আবেদন দাখিলের পর প্রাপ্ত আবেদন নম্বর ও নিবন্ধিত মোবাইল নম্বর বসিয়ে ভর্তির বর্তমান ধাপ, সাক্ষাৎকারের নির্দেশনা ও প্রবেশপত্র সংগ্রহ করুন।
          </p>
        </div>
      )}

      {/* Print Slip Preview Modal */}
      {showSlipModal && activeApplication && (
        <AdmissionTrackingSlipModal
          isOpen={showSlipModal}
          onClose={() => setShowSlipModal(false)}
          activeApplication={activeApplication}
          appliedClass={appliedClass}
          institution={institution}
          isMadrasa={isMadrasa}
          qrCodeUrl={qrCodeUrl}
          isMaskedPublic={isMaskedPublic}
          printableSlipRef={printableSlipRef}
        />
      )}
    </div>
  );
};
