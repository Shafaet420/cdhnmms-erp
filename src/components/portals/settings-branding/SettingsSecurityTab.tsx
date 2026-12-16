import React, { useState } from 'react';
import {
  ShieldCheck,
  Clock,
  Monitor,
  ShieldAlert,
  KeyRound,
  Lock,
  RefreshCw,
  QrCode,
  Laptop,
  ChevronRight,
  HardDrive,
  DownloadCloud,
  AlertTriangle,
  X,
} from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { InstitutionSecuritySettings } from '../../../types';
import {
  getDeviceFingerprint,
  generateHMACSecretSalt,
  DEFAULT_INSTITUTION_HMAC_SALT,
} from '../../../utils/securityCrypto';
import { hasDeleteAuthority } from '../../../utils/deletePermissions';

interface SettingsSecurityTabProps {
  isMadrasa: boolean;
}

export const SettingsSecurityTab: React.FC<SettingsSecurityTabProps> = ({ isMadrasa }) => {
  const {
    institution,
    currentUserDetails,
    currentUserRole,
    currentUserRoles = [],
    securitySettings,
    updateSecuritySettings,
    createDatabaseSnapshot,
    downloadEncryptedBackup,
    setCurrentView,
    addAuditLog,
    showToast,
  } = useERP();

  const canManageSecurity = hasDeleteAuthority({
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    activeInstitutionId: institution?.id || 'inst-001',
  });

  const [isTakingSnapshot, setIsTakingSnapshot] = useState(false);
  const [isUpdatingSecurity, setIsUpdatingSecurity] = useState(false);
  const [showRotateConfirm, setShowRotateConfirm] = useState(false);

  const activeSalt = String(securitySettings?.hmac_secret_salt || '').trim();
  const isCustomSaltActive = Boolean(activeSalt && activeSalt !== DEFAULT_INSTITUTION_HMAC_SALT);
  const maskedSaltDisplay = activeSalt
    ? `HMAC-SHA256 ••••${activeSalt.slice(-4)}`
    : 'সার্ভার-সুরক্ষিত (সক্রিয়)';

  const applySecurityChange = async (
    patch: Partial<InstitutionSecuritySettings>,
    auditDetail: string,
    successMsg: string,
    severity: 'medium' | 'high' = 'medium'
  ): Promise<boolean> => {
    if (!canManageSecurity) {
      showToast('নিরাপত্তা নীতিমালা পরিবর্তনের অনুমতি শুধুমাত্র সুপার অ্যাডমিন, প্রতিষ্ঠান অ্যাডমিন ও প্রধান শিক্ষকের রয়েছে।', 'error');
      return false;
    }
    setIsUpdatingSecurity(true);
    try {
      const ok = await updateSecuritySettings(patch);
      if (ok === false) {
        return false;
      }
      addAuditLog('SETTINGS_CHANGE', 'SECURITY_CONFIG', institution?.id || 'security', auditDetail, {
        severity,
      });
      showToast(successMsg, 'success');
      return true;
    } catch {
      showToast('নিরাপত্তা সেটিংস সংরক্ষণ করতে ত্রুটি হয়েছে।', 'error');
      return false;
    } finally {
      setIsUpdatingSecurity(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 text-white p-6 rounded-3xl shadow-xl border border-slate-800 space-y-3">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/30">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              {isMadrasa ? 'মাদ্রাসা' : 'প্রতিষ্ঠান'} সিস্টেম নিরাপত্তা, সেশন কনকারেন্সি ও দুর্যোগ পুনরুদ্ধার
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                Enterprise Grade
              </span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              শেয়ার্ড কম্পিউটার সুরক্ষা, একযোগে বহু-ডিভাইস লগইন প্রতিরোধ, ট্যাম্পার-প্রুফ কিউআর এবং স্বয়ংক্রিয় ব্যাকআপ
            </p>
          </div>
        </div>
      </div>

      {!canManageSecurity && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            সুরক্ষা নীতিমালা, HMAC কী রোটেশন ও ডাটাবেস ব্যাকআপ পরিবর্তনের অনুমতি শুধুমাত্র সুপার অ্যাডমিন, প্রতিষ্ঠান অ্যাডমিন এবং প্রধান শিক্ষকের জন্য সংরক্ষিত। আপনি শুধুমাত্র তথ্য দেখতে পারবেন।
          </span>
        </div>
      )}

      {/* Grid of Security Panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Panel 1: Inactivity Auto-Logout */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-400">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  সেশন নিষ্ক্রিয়তা স্বয়ংক্রিয় লগআউট
                </h4>
                <p className="text-[11px] text-slate-500">Session Inactivity Timeout</p>
              </div>
            </div>

            <label className={`relative inline-flex items-center ${canManageSecurity ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}>
              <input
                type="checkbox"
                disabled={isUpdatingSecurity || !canManageSecurity}
                checked={securitySettings?.enable_inactivity_timeout ?? true}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  void applySecurityChange(
                    { enable_inactivity_timeout: enabled },
                    `সেশন নিষ্ক্রিয়তা অটো-লগআউট ${enabled ? 'চালু' : 'বন্ধ'} করা হয়েছে।`,
                    `অটো-লগআউট সুরক্ষা ${enabled ? 'সক্রিয়' : 'নিষ্ক্রিয়'} করা হয়েছে।`
                  );
                }}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
            </label>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {isMadrasa ? 'মাদ্রাসার' : 'প্রতিষ্ঠানের'} শেয়ার্ড কম্পিউটারে কেউ লগইন করে চলে গেলে নির্দিষ্ট সময় কোনো মাউস বা কীবোর্ড অ্যাক্টিভিটি না থাকলে অ্যাকাউন্টটি স্বয়ংক্রিয়ভাবে লগআউট হবে।
          </p>

          <div className="space-y-2 pt-1">
            <label className="block text-[11px] font-bold text-slate-500 uppercase">নিষ্ক্রিয়তার সময়কাল নির্ধারণ:</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { mins: 15, label: '১৫ মিনিট', badge: 'প্রস্তাবিত' },
                { mins: 30, label: '৩০ মিনিট', badge: null },
                { mins: 60, label: '৬০ মিনিট', badge: null },
              ].map((opt) => (
                <button
                  key={opt.mins}
                  type="button"
                  disabled={isUpdatingSecurity || !canManageSecurity}
                  onClick={() =>
                    void applySecurityChange(
                      {
                        inactivity_timeout_minutes: opt.mins,
                        enable_inactivity_timeout: true,
                      },
                      `অটো-লগআউট সময়কাল ${opt.label} নির্ধারণ করা হয়েছে।`,
                      `নিষ্ক্রিয়তা অটো-লগআউট সময়কাল ${opt.label} সংরক্ষিত হয়েছে।`
                    )
                  }
                  className={`p-3 rounded-xl border text-center transition-all cursor-pointer disabled:opacity-60 ${
                    securitySettings?.inactivity_timeout_minutes === opt.mins &&
                    securitySettings?.enable_inactivity_timeout
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 font-bold shadow-2xs'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <span className="text-sm font-bold block">{opt.label}</span>
                  {opt.badge && (
                    <span className="text-[9px] font-bold text-emerald-600 uppercase tracking-wider block mt-0.5">
                      {opt.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300 space-y-1">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 shrink-0 text-amber-600" />
              <span>লগআউটের ৬০ সেকেন্ড পূর্বে স্ক্রিনে স্পষ্ট কাউন্টডাউন সতর্কতা প্রদর্শন করা হবে।</span>
            </div>
            <p className="text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold pl-6">
              নোট: এই অটো-লগআউট কেবল অ্যাডমিন, অধ্যক্ষ ও অফিস স্টাফদের জন্য প্রযোজ্য। সাধারণ শিক্ষক, শিক্ষার্থী ও অভিভাবক পোর্টালে অটো-লগআউট স্থায়ীভাবে বন্ধ রয়েছে।
            </p>
          </div>
        </div>

        {/* Panel 2: Single Device Concurrent Session Control */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-400">
                <Monitor className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  একক ডিভাইস সেশন কনকারেন্সি নিয়ন্ত্রণ
                </h4>
                <p className="text-[11px] text-slate-500">Concurrent Device Session Control</p>
              </div>
            </div>

            <label className={`relative inline-flex items-center ${canManageSecurity ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}>
              <input
                type="checkbox"
                disabled={isUpdatingSecurity || !canManageSecurity}
                checked={securitySettings?.enable_concurrent_session_block ?? true}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  void applySecurityChange(
                    { enable_concurrent_session_block: enabled },
                    `একক ডিভাইস সেশন কনকারেন্সি নিয়ন্ত্রণ ${enabled ? 'সক্রিয়' : 'নিষ্ক্রিয়'} করা হয়েছে।`,
                    `কনকারেন্সি সেশন নিয়ন্ত্রণ ${enabled ? 'চালু' : 'বন্ধ'} করা হয়েছে।`
                  );
                }}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
            </label>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            একই অ্যাডমিন বা স্টাফ অ্যাকাউন্ট যাতে একসাথে একাধিক ব্রাউজার বা বিভিন্ন শহর থেকে একযোগে ব্যবহার না করা যায়।
          </p>

          <div className="space-y-3 pt-1">
            <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-bold">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                নীতিমালা প্রয়োগ:
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                অ্যাডমিন বা স্টাফ অ্যাকাউন্ট অন্য ব্রাউজার/ডিভাইসে লগইন করলে পূর্ববর্তী সেশন বন্ধ হবে। সাধারণ শিক্ষক, শিক্ষার্থী ও অভিভাবক পোর্টাল এই অটো-লগআউটের আওতামুক্ত।
              </p>
            </div>

            <div className="flex items-center justify-between text-xs p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
              <span className="font-medium">কনকারেন্সি প্রোটেকশন স্ট্যাটাস:</span>
              <span className="font-bold font-mono">
                {securitySettings?.enable_concurrent_session_block ? 'ENFORCED (সক্রিয়)' : 'DISABLED'}
              </span>
            </div>
          </div>
        </div>

        {/* Panel 3: Cryptographic QR Code HMAC Signature Salt */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-400">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                ক্রিপ্টোগ্রাফিক কিউআর কোড সিগনেচার কি (HMAC-SHA256)
              </h4>
              <p className="text-[11px] text-slate-500">Tamper-Proof QR / HMAC Signature Salt</p>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            শিক্ষার্থীর আইডি কার্ড ও প্রবেশপত্রের কিউআর কোডে এই সিক্রেট কি দিয়ে ডিজিটাল সিগনেচার হ্যাশ যুক্ত থাকে, যাতে কেউ জাল কিউআর কোড বানিয়ে ভুয়া কার্ড তৈরি করতে না পারে।
          </p>

          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-slate-500 uppercase">
              প্রতিষ্ঠানের ডিজিটাল স্বাক্ষর সিক্রেট সল্ট:
            </label>
            <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-2 min-w-0">
                <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                  {maskedSaltDisplay}
                </span>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 shrink-0">
                {isCustomSaltActive ? 'কাস্টম কী সক্রিয়' : 'সুরক্ষিত ও মাস্কড'}
              </span>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              নিরাপত্তার স্বার্থে সম্পূর্ণ সিক্রেট কী ব্রাউজারে প্রদর্শন বা লোকাল স্টোরেজে সংরক্ষণ করা হয় না।
            </p>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              disabled={isUpdatingSecurity || !canManageSecurity}
              onClick={() => setShowRotateConfirm(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              নতুন সিক্রেট কি তৈরি (Rotate Key)
            </button>

            <button
              type="button"
              onClick={() => {
                const event = new CustomEvent('open_qr_verify_modal');
                window.dispatchEvent(event);
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              কিউআর কোড ভেরিফায়ার
            </button>
          </div>
        </div>

        {/* Panel 4: Active Session & Device Fingerprint Diagnostics */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-400">
              <Laptop className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                সক্রিয় ব্রাউজার ও ডিভাইস ফিঙ্গারপ্রিন্ট
              </h4>
              <p className="text-[11px] text-slate-500">Live Client Diagnostics & Audit Signature</p>
            </div>
          </div>

          {(() => {
            const fp = getDeviceFingerprint();
            const ip = securitySettings?.client_ip || 'সার্ভার-যাচাইকৃত';
            return (
              <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
                <div className="flex justify-between items-center pb-1.5 border-b border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500">ক্লায়েন্ট পাবলিক আইপি (সার্ভার):</span>
                  <span className="font-mono font-bold text-blue-600">{ip}</span>
                </div>
                <div className="flex justify-between items-center pb-1.5 border-b border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500">ব্রাউজার ও অপারেটিং সিস্টেম:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {fp.browser} on {fp.os}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-1.5 border-b border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500">স্ক্রিন রেজোলিউশন:</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">{fp.screen}</span>
                </div>
                <div className="space-y-1 pt-1">
                  <span className="text-slate-500 text-[10px] block">ডিভাইস ফিঙ্গারপ্রিন্ট হ্যাশ (SHA-256):</span>
                  <p className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 break-all bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200 dark:border-slate-700">
                    {fp.device_id}
                  </p>
                </div>
              </div>
            );
          })()}

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              প্রতিটি স্পর্শকাতর অপারেশনে এই তথ্য সংযুক্ত থাকে
            </span>

            <button
              type="button"
              onClick={() => setCurrentView('reports_audit')}
              className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
            >
              পূর্ণাঙ্গ অডিট ট্রেইল দেখুন
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Panel 5: Disaster Recovery & Snapshots Quick Access */}
      <div className="bg-emerald-950/30 border border-emerald-500/30 p-6 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              স্বয়ংক্রিয় দৈনিক ডাটাবেস স্ন্যাপশট ও অফসাইট ব্যাকআপ
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              প্রতিদিনের সমস্ত শিক্ষার্থী তথ্য ও লেনদেনের অফসাইট ক্লাউড এনক্রিপ্টেড ব্যাকআপ এবং ৩০ দিনের সফট-ডিলিট সুরক্ষা সক্রিয়।
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={async () => {
              if (!canManageSecurity) {
                showToast('ডাটাবেস স্ন্যাপশট ডাউনলোডের অনুমতি শুধুমাত্র প্রধান অ্যাডমিনের রয়েছে।', 'error');
                return;
              }
              setIsTakingSnapshot(true);
              try {
                if (downloadEncryptedBackup) {
                  downloadEncryptedBackup();
                } else {
                  await createDatabaseSnapshot('সেটিংস প্যানেল ইনস্ট্যান্ট স্ন্যাপশট');
                }
              } catch (e: any) {
                showToast('স্ন্যাপশট ত্রুটি: ' + e.message, 'error');
              } finally {
                setIsTakingSnapshot(false);
              }
            }}
            disabled={isTakingSnapshot || !canManageSecurity}
            className="px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <DownloadCloud className={`w-4 h-4 ${isTakingSnapshot ? 'animate-bounce' : ''}`} />
            {isTakingSnapshot ? 'ডাউনলোড হচ্ছে...' : 'স্ন্যাপশট ডাউনলোড'}
          </button>

          <button
            type="button"
            onClick={() => setCurrentView('reports_audit')}
            className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            রিসাইকেল বিন ও ব্যাকআপ কনসোল
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* HMAC Key Rotation Confirmation Modal */}
      {showRotateConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
          onClick={() => !isUpdatingSecurity && setShowRotateConfirm(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  HMAC সিক্রেট কি পরিবর্তনের সতর্কতা
                </h4>
              </div>
              <button
                type="button"
                disabled={isUpdatingSecurity}
                onClick={() => setShowRotateConfirm(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-600 dark:text-slate-300">
              <p className="leading-relaxed">
                নতুন <strong className="text-slate-900 dark:text-white">HMAC-SHA256 সিক্রেট কি</strong> জেনারেট করলে:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 p-3 rounded-xl border border-amber-200 dark:border-amber-800">
                <li>আগের সিক্রেট কি দিয়ে প্রিন্ট করা শিক্ষার্থী আইডি কার্ড, প্রবেশপত্র ও সনদের কিউআর কোড ভেরিফিকেশন বাতিল হয়ে যাবে।</li>
                <li>নতুন কি দিয়ে তৈরি কার্ড ও ব্যাকআপ প্যাকেজগুলোই কেবল যাচাই করা যাবে।</li>
              </ul>
              <p className="text-[11px] text-slate-500">
                জরুরি নিরাপত্তা প্রয়োজন ছাড়া সিক্রেট কি পরিবর্তন করা উচিত নয়। আপনি কি নিশ্চিতভাবে নতুন কি তৈরি করতে চান?
              </p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                disabled={isUpdatingSecurity}
                onClick={() => setShowRotateConfirm(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={isUpdatingSecurity}
                onClick={async () => {
                  const newSalt = generateHMACSecretSalt();
                  const ok = await applySecurityChange(
                    { hmac_secret_salt: newSalt },
                    'প্রতিষ্ঠানের HMAC-SHA256 কিউআর সিগনেচার সিক্রেট কি রোটেশন করা হয়েছে।',
                    'নতুন ক্রিপ্টোগ্রাফিক HMAC সিক্রেট কি সার্ভারে সফলভাবে আপডেট করা হয়েছে।',
                    'high'
                  );
                  if (ok) {
                    setShowRotateConfirm(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isUpdatingSecurity ? 'animate-spin' : ''}`} />
                <span>নিশ্চিত করুন ও কি পরিবর্তন করুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
