import React, { useEffect, useRef, useState } from 'react';
import {
  User,
  Upload,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  UserPlus,
  Link2,
} from 'lucide-react';
import { Institution, Teacher } from '../../../types';
import type { BrandingAssetType } from '../../../utils/fileCompression';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';

interface SettingsPrincipalTabProps {
  institution: Institution;
  principalTeacherId: string;
  principalName: string;
  setPrincipalName: (val: string) => void;
  principalDesignation: string;
  setPrincipalDesignation: (val: string) => void;
  principalPhoto: string;
  setPrincipalPhoto: (val: string) => void;
  principalSpeech: string;
  setPrincipalSpeech: (val: string) => void;
  teachers: Teacher[];
  linkedPrincipalTeacher?: Teacher;
  appPrincipalTeacher?: Teacher;
  canManagePrincipalRole?: boolean;
  isCreatingPrincipalProfile: boolean;
  onSelectPrincipalTeacher: (teacherId: string) => void;
  onUseExistingAppPrincipal: () => void;
  onCreateAndLinkPrincipalProfile: (extra?: { name_en?: string; mobile?: string; email?: string }) => void;
  uploadingAsset: BrandingAssetType | null;
  assetMetaInfo: Record<string, string>;
  formatDataUrlKb: (url: string) => string | null;
  handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>, target: BrandingAssetType) => void;
  handleClearAsset: (target: BrandingAssetType) => void;
  validationErrors?: Record<string, string>;
}

export const SettingsPrincipalTab: React.FC<SettingsPrincipalTabProps> = ({
  institution,
  principalTeacherId,
  principalName,
  setPrincipalName,
  principalDesignation,
  setPrincipalDesignation,
  principalPhoto,
  setPrincipalPhoto,
  principalSpeech,
  setPrincipalSpeech,
  teachers,
  linkedPrincipalTeacher,
  appPrincipalTeacher,
  canManagePrincipalRole = true,
  isCreatingPrincipalProfile,
  onSelectPrincipalTeacher,
  onUseExistingAppPrincipal,
  onCreateAndLinkPrincipalProfile,
  uploadingAsset,
  assetMetaInfo,
  formatDataUrlKb,
  handleFileUpload,
  handleClearAsset,
  validationErrors = {},
}) => {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [quickNameEn, setQuickNameEn] = useState('');
  const [quickMobile, setQuickMobile] = useState('');
  const [quickEmail, setQuickEmail] = useState('');
  const [photoBroken, setPhotoBroken] = useState(false);

  const safePrincipalPhoto =
    principalPhoto && isSafeClientUrl(principalPhoto, true) ? principalPhoto : '';

  useEffect(() => {
    setPhotoBroken(false);
  }, [principalPhoto]);

  const hasMismatchWithAppPrincipal = Boolean(
    !linkedPrincipalTeacher &&
      appPrincipalTeacher &&
      principalName.trim() &&
      appPrincipalTeacher.name_bn?.trim() !== principalName.trim()
  );
  const isMissingAppProfile = Boolean(!linkedPrincipalTeacher && principalName.trim());

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <User className="w-4 h-4 text-emerald-600" />
            মুহতামিম / অধ্যক্ষ / প্রতিষ্ঠান প্রধানের তথ্য (Head of Institution)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            ওয়েবসাইট, সেটিংস ও অ্যাপের শিক্ষক তালিকায় একই প্রধান শিক্ষকের প্রোফাইল নিরাপদভাবে যুক্ত রাখুন
          </p>
        </div>
      </div>

      {/* Principal Profile Link & Sync Panel */}
      <div
        className={`p-4 rounded-2xl border space-y-3 text-xs ${
          linkedPrincipalTeacher
            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
            : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/70'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {linkedPrincipalTeacher ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5">
              {linkedPrincipalTeacher ? (
                <>
                  <p className="font-bold text-emerald-900 dark:text-emerald-200">
                    অ্যাপের শিক্ষক প্রোফাইলের সাথে সিঙ্ক করা আছে: {linkedPrincipalTeacher.name_bn} ({linkedPrincipalTeacher.teacher_id})
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300/90">
                    সেটিংস বা শিক্ষক তালিকা—যেকোনো জায়গা থেকে তথ্য পরিবর্তন করলে ওয়েবসাইট ও অ্যাপে স্বয়ংক্রিয়ভাবে একই প্রোফাইল আপডেট হবে।
                  </p>
                </>
              ) : hasMismatchWithAppPrincipal && appPrincipalTeacher ? (
                <>
                  <p className="font-bold text-amber-950 dark:text-amber-200">
                    প্রধান শিক্ষক অমিল শনাক্ত হয়েছে: ওয়েবসাইট/সেটিংসে “{principalName.trim()}”, কিন্তু অ্যাপে “{appPrincipalTeacher.name_bn}” ({appPrincipalTeacher.teacher_id})!
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300/90">
                    আগের শিক্ষকের তথ্য নষ্ট না করে নিচের যেকোনো একটি নিরাপদ উপায়ে সমাধান করুন—নতুন প্রোফাইল তৈরি করুন অথবা অ্যাপের শিক্ষক তালিকা থেকে প্রধান শিক্ষক নির্বাচন করুন।
                  </p>
                </>
              ) : (
                <>
                  <p className="font-bold text-amber-950 dark:text-amber-200">
                    অ্যাপের শিক্ষক তালিকায় “{principalName.trim() || 'প্রতিষ্ঠান প্রধান'}”-এর প্রোফাইল এখনো যুক্ত নেই
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300/90">
                    বিদ্যমান কোনো শিক্ষককে নির্বাচন করুন অথবা এক ক্লিকে তাঁর সম্পূর্ণ শিক্ষক প্রোফাইল তৈরি করে ওয়েবসাইট ও অ্যাপ একসাথে সিঙ্ক করুন।
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Teacher Picker Dropdown */}
          <div className="w-full md:w-72 shrink-0">
            <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
              <Link2 className="w-3 h-3" />
              অ্যাপের শিক্ষক তালিকা থেকে প্রধান শিক্ষক নির্বাচন
            </label>
            <select
              disabled={!canManagePrincipalRole}
              value={linkedPrincipalTeacher?.id || principalTeacherId || ''}
              onChange={(e) => onSelectPrincipalTeacher(e.target.value)}
              className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-hidden focus:border-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <option value="">-- বিদ্যমান শিক্ষক নির্বাচন করুন --</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name_bn} ({t.teacher_id}) {t.role === 'principal' ? '★ বর্তমান প্রধান' : `• ${t.designation || 'শিক্ষক'}`}
                </option>
              ))}
            </select>
            {!canManagePrincipalRole && (
              <p className="mt-1 text-[10px] text-amber-700 dark:text-amber-400 font-medium">
                প্রধান শিক্ষক রোল পরিবর্তনের অনুমতি শুধুমাত্র প্রধান অ্যাডমিনের রয়েছে।
              </p>
            )}
          </div>
        </div>

        {/* One-Click Safe Resolution Actions when profile is missing/unlinked */}
        {isMissingAppProfile && (
          <div className="pt-3 border-t border-amber-200/80 dark:border-amber-800/50 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={quickNameEn}
                onChange={(e) => setQuickNameEn(e.target.value)}
                placeholder="ইংরেজি নাম (ঐচ্ছিক)"
                className="p-2 rounded-lg border border-amber-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <input
                type="text"
                value={quickMobile}
                onChange={(e) => setQuickMobile(e.target.value)}
                placeholder={`মোবাইল (ডিফল্ট: ${institution?.phone || '017...'})`}
                className="p-2 rounded-lg border border-amber-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
              />
              <input
                type="email"
                value={quickEmail}
                onChange={(e) => setQuickEmail(e.target.value)}
                placeholder="ইমেইল (ঐচ্ছিক)"
                className="p-2 rounded-lg border border-amber-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isCreatingPrincipalProfile || !canManagePrincipalRole}
                onClick={() =>
                  onCreateAndLinkPrincipalProfile({
                    name_en: quickNameEn,
                    mobile: quickMobile,
                    email: quickEmail,
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>
                  {isCreatingPrincipalProfile
                    ? 'প্রোফাইল তৈরি হচ্ছে...'
                    : `“${principalName.trim()}”-এর প্রোফাইল অ্যাপে তৈরি ও প্রধান শিক্ষক করুন`}
                </span>
              </button>

              {hasMismatchWithAppPrincipal && appPrincipalTeacher && (
                <button
                  type="button"
                  onClick={onUseExistingAppPrincipal}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>অ্যাপের “{appPrincipalTeacher.name_bn}”-কে ওয়েবসাইটে সেট করুন</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
        {/* Left: Photo & Upload */}
        <div className="flex flex-col items-center text-center p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
          <div className="w-28 h-32 rounded-xl overflow-hidden border-2 border-emerald-600 shadow-sm mb-3 bg-white">
            {safePrincipalPhoto && !photoBroken ? (
              <img
                src={safePrincipalPhoto}
                alt={principalName}
                className="w-full h-full object-cover"
                onError={() => setPhotoBroken(true)}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400">
                <User className="w-12 h-12" />
              </div>
            )}
          </div>

          <h4 className="font-bold text-xs text-slate-900 dark:text-white">
            {principalName || 'মুহতামিম / অধ্যক্ষের নাম'}
          </h4>
          <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">
            {principalDesignation || 'মুহতামিম / অধ্যক্ষ'}
          </p>

          <input
            type="file"
            ref={photoInputRef}
            onChange={(e) => handleFileUpload(e, 'photo')}
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
          />
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            disabled={uploadingAsset === 'photo'}
            className="mt-3 w-full py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-300 text-center flex items-center justify-center gap-1.5 shadow-2xs hover:bg-slate-50 cursor-pointer"
          >
            {uploadingAsset === 'photo' ? (
              <RotateCcw className="w-3.5 h-3.5 animate-spin text-emerald-600" />
            ) : (
              <Upload className="w-3.5 h-3.5 text-emerald-600" />
            )}
            <span>
              {uploadingAsset === 'photo' ? 'রিসাইজ ও সেভ হচ্ছে...' : 'ছবি আপলোড করুন (অটো-রিসাইজ)'}
            </span>
          </button>

          {(assetMetaInfo.photo || formatDataUrlKb(principalPhoto)) && (
            <span className="mt-2 px-2 py-0.5 rounded-md bg-emerald-100/80 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-semibold">
              {assetMetaInfo.photo || `${formatDataUrlKb(principalPhoto)} • সার্ভারে সংরক্ষিত`}
            </span>
          )}

          {principalPhoto && (
            <button
              type="button"
              onClick={() => handleClearAsset('photo')}
              className="mt-2 text-[10px] text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
            >
              ছবি মুছে ফেলুন
            </button>
          )}

          <div className="w-full mt-3">
            <input
              type="url"
              value={principalPhoto.startsWith('data:') ? '' : principalPhoto}
              onChange={(e) => setPrincipalPhoto(e.target.value)}
              placeholder={
                principalPhoto.startsWith('data:')
                  ? 'সার্ভার স্টোরেজে অটো-রিসাইজড ছবি সংরক্ষিত আছে'
                  : 'অথবা ফটো লিঙ্ক (URL) দিন'
              }
              className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono text-[10px]"
            />
          </div>
        </div>

        {/* Right: Info Fields & Speech */}
        <div className="md:col-span-2 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                মুহতামিম / অধ্যক্ষ / প্রধান শিক্ষকের পূর্ণ নাম *
              </label>
              <input
                type="text"
                required
                value={principalName}
                onChange={(e) => setPrincipalName(e.target.value)}
                placeholder={institution.principal_name || 'অধ্যক্ষ / মুহতামিমের পূর্ণ নাম'}
                className={`w-full p-2.5 rounded-xl border bg-slate-50/70 dark:bg-slate-900 font-bold text-slate-900 dark:text-white focus:ring-2 outline-hidden ${
                  validationErrors.principal_name
                    ? 'border-rose-500 dark:border-rose-500 focus:ring-rose-500/20 focus:border-rose-500'
                    : 'border-slate-300 dark:border-slate-600 focus:ring-emerald-500/20 focus:border-emerald-500'
                }`}
              />
              {validationErrors.principal_name && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  {validationErrors.principal_name}
                </p>
              )}
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                পদবী / উপাধি *
              </label>
              <input
                type="text"
                required
                value={principalDesignation}
                onChange={(e) => setPrincipalDesignation(e.target.value)}
                placeholder="মুহতামিম / অধ্যক্ষ / প্রধান শিক্ষক / প্রিন্সিপাল"
                className={`w-full p-2.5 rounded-xl border bg-slate-50/70 dark:bg-slate-900 font-semibold text-slate-900 dark:text-white focus:ring-2 outline-hidden ${
                  validationErrors.principal_designation
                    ? 'border-rose-500 dark:border-rose-500 focus:ring-rose-500/20 focus:border-rose-500'
                    : 'border-slate-300 dark:border-slate-600 focus:ring-emerald-500/20 focus:border-emerald-500'
                }`}
              />
              {validationErrors.principal_designation && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  {validationErrors.principal_designation}
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              অধ্যক্ষ / মুহতামিম / প্রধান শিক্ষকের বক্তব্য ও দিকনির্দেশনা (Principal's Welcome Speech)
            </label>
            <textarea
              rows={4}
              value={principalSpeech}
              onChange={(e) => setPrincipalSpeech(e.target.value)}
              placeholder="প্রতিষ্ঠানের লক্ষ্য, উদ্দেশ্য ও শিক্ষার্থীদের উদ্দেশ্যে বাণী..."
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-hidden leading-relaxed"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              এই বক্তব্যটি পাবলিক ওয়েবসাইটের "মুহতামিম / অধ্যক্ষের বাণী" সেকশনে স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে।
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
