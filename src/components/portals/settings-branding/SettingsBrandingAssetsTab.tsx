import React, { useEffect, useRef, useState } from 'react';
import {
  Image as ImageIcon,
  Building2,
  Upload,
  RotateCcw,
  Award,
  PenTool,
} from 'lucide-react';
import type { BrandingAssetType } from '../../../utils/fileCompression';
import { isSafeClientUrl, isSafeHexColor } from '../../../utils/urlSanitizer';

interface SettingsBrandingAssetsTabProps {
  nameBn: string;
  primaryColor: string;
  logoUrl: string;
  setLogoUrl: (val: string) => void;
  sealUrl: string;
  setSealUrl: (val: string) => void;
  signatureUrl: string;
  setSignatureUrl: (val: string) => void;
  uploadingAsset: BrandingAssetType | null;
  assetMetaInfo: Record<string, string>;
  formatDataUrlKb: (url: string) => string | null;
  handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>, target: BrandingAssetType) => void;
  handleClearAsset: (target: BrandingAssetType) => void;
}

export const SettingsBrandingAssetsTab: React.FC<SettingsBrandingAssetsTabProps> = ({
  nameBn,
  primaryColor,
  logoUrl,
  setLogoUrl,
  sealUrl,
  setSealUrl,
  signatureUrl,
  setSignatureUrl,
  uploadingAsset,
  assetMetaInfo,
  formatDataUrlKb,
  handleFileUpload,
  handleClearAsset,
}) => {
  const logoInputRef = useRef<HTMLInputElement>(null);
  const sealInputRef = useRef<HTMLInputElement>(null);
  const sigInputRef = useRef<HTMLInputElement>(null);
  const [logoBroken, setLogoBroken] = useState(false);
  const [sealBroken, setSealBroken] = useState(false);
  const [sigBroken, setSigBroken] = useState(false);
  const safePrimary = isSafeHexColor(primaryColor, '#047857');
  const safeLogoUrl = logoUrl && isSafeClientUrl(logoUrl, true) ? logoUrl : '';
  const safeSealUrl = sealUrl && isSafeClientUrl(sealUrl, true) ? sealUrl : '';
  const safeSignatureUrl = signatureUrl && isSafeClientUrl(signatureUrl, true) ? signatureUrl : '';

  useEffect(() => { setLogoBroken(false); }, [logoUrl]);
  useEffect(() => { setSealBroken(false); }, [sealUrl]);
  useEffect(() => { setSigBroken(false); }, [signatureUrl]);

  return (
    <div className="space-y-6">
      {/* Main Logo Card */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-emerald-600" />
              প্রাতিষ্ঠানিক লোগো ও মনোগ্রাম (Institutional Logo)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              কম্পিউটার বা ডিভাইস থেকে লোগো আপলোড করলে তা স্বয়ংক্রিয়ভাবে ৩০-৮০ KB (WebP/PNG)-তে রিসাইজ হয়ে সরাসরি সার্ভার স্টোরেজ ও ডাটাবেসে সংরক্ষিত হবে
            </p>
          </div>
          <span className="text-[11px] px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold">
            অটো-রিসাইজ (৩০-৮০ KB) • Server Storage
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Left: Preview Box */}
          <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-slate-50 dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-700 text-center">
            <div
              className="w-24 h-24 rounded-2xl p-2 flex items-center justify-center text-white shadow-md mb-3 transition-transform hover:scale-105 overflow-hidden"
              style={{ backgroundColor: safePrimary }}
            >
              {safeLogoUrl && !logoBroken ? (
                <img
                  src={safeLogoUrl}
                  alt="Logo Preview"
                  className="w-full h-full object-contain drop-shadow-xs"
                  onError={() => setLogoBroken(true)}
                />
              ) : (
                <Building2 className="w-10 h-10 text-white/80" />
              )}
            </div>
            <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200">
              {nameBn || 'প্রতিষ্ঠানের লোগো'}
            </h4>
            <p className="text-[10px] text-slate-500 mt-0.5">
              হেডার, আইডি কার্ড, সনদ ও রশিদপত্রে দৃশ্যমান হবে
            </p>

            {(assetMetaInfo.logo || formatDataUrlKb(logoUrl)) && (
              <span className="mt-2 px-2 py-0.5 rounded-md bg-emerald-100/80 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-semibold">
                {assetMetaInfo.logo || `${formatDataUrlKb(logoUrl)} • সার্ভারে সংরক্ষিত`}
              </span>
            )}

            {logoUrl && (
              <button
                type="button"
                onClick={() => handleClearAsset('logo')}
                className="mt-3 text-[11px] text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
              >
                লোগো মুছে ফেলুন
              </button>
            )}
          </div>

          {/* Right: Upload and URL */}
          <div className="md:col-span-2 space-y-4 text-xs">
            {/* File Upload Zone */}
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                সরাসরি কম্পিউটার বা মোবাইল থেকে লোগো ফাইল আপলোড করুন (অটো-রিসাইজ ও সার্ভার সেভ)
              </label>
              <input
                type="file"
                ref={logoInputRef}
                onChange={(e) => handleFileUpload(e, 'logo')}
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
              />
              <div
                onClick={() => logoInputRef.current?.click()}
                className="p-4 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-900 border-dashed cursor-pointer flex items-center justify-center gap-3 transition-colors text-slate-600 dark:text-slate-300"
              >
                {uploadingAsset === 'logo' ? (
                  <RotateCcw className="w-5 h-5 text-emerald-600 animate-spin" />
                ) : (
                  <Upload className="w-5 h-5 text-emerald-600" />
                )}
                <div>
                  <p className="font-bold">
                    {uploadingAsset === 'logo'
                      ? 'অটো-রিসাইজ ও সার্ভারে সংরক্ষণ হচ্ছে...'
                      : 'ইমেজ ফাইল নির্বাচন করতে এখানে ক্লিক করুন'}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    যেকোনো সাইজের PNG/JPG/WebP দিলে স্বয়ংক্রিয়ভাবে ৩২০×৩২০px (৩০-৮০ KB) রিসাইজ হয়ে সার্ভারে সেভ হবে
                  </p>
                </div>
              </div>
            </div>

            {/* URL Input */}
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                অথবা অনলাইন লোগো ইমেজ লিঙ্ক (Image URL) দিন
              </label>
              <input
                type="url"
                value={logoUrl.startsWith('data:') ? '' : logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder={
                  logoUrl.startsWith('data:')
                    ? 'সার্ভার স্টোরেজে অটো-রিসাইজড লোগো সংরক্ষিত আছে (পরিবর্তন করতে নতুন URL দিন বা ফাইল আপলোড করুন)'
                    : 'https://example.com/institution-logo.png'
                }
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-900 font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-hidden"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Seals and Signature Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Official Seal / Stamp */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4 text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-700">
            <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-600" />
              প্রাতিষ্ঠানিক অফিসিয়াল সিল (Official Stamp / Seal)
            </h4>
            {sealUrl && (
              <button
                type="button"
                onClick={() => handleClearAsset('seal')}
                className="text-[10px] text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
              >
                মুছে ফেলুন
              </button>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-center shrink-0 overflow-hidden">
              {safeSealUrl && !sealBroken ? (
                <img
                  src={safeSealUrl}
                  alt="Seal"
                  className="w-full h-full object-contain p-1"
                  onError={() => setSealBroken(true)}
                />
              ) : (
                <Award className="w-8 h-8 text-slate-400" />
              )}
            </div>
            <div className="flex-1 space-y-2">
              <input
                type="file"
                ref={sealInputRef}
                onChange={(e) => handleFileUpload(e, 'seal')}
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => sealInputRef.current?.click()}
                disabled={uploadingAsset === 'seal'}
                className="w-full py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 font-semibold text-slate-700 dark:text-slate-300 text-center flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {uploadingAsset === 'seal' ? (
                  <RotateCcw className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                ) : (
                  <Upload className="w-3.5 h-3.5 text-amber-600" />
                )}
                <span>
                  {uploadingAsset === 'seal' ? 'রিসাইজ ও সেভ হচ্ছে...' : 'সিল আপলোড করুন (অটো-রিসাইজ)'}
                </span>
              </button>
              {(assetMetaInfo.seal || formatDataUrlKb(sealUrl)) && (
                <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
                  ✓ {assetMetaInfo.seal || `${formatDataUrlKb(sealUrl)} • সার্ভারে সংরক্ষিত`}
                </p>
              )}
              <input
                type="url"
                value={sealUrl.startsWith('data:') ? '' : sealUrl}
                onChange={(e) => setSealUrl(e.target.value)}
                placeholder={
                  sealUrl.startsWith('data:')
                    ? 'সার্ভার স্টোরেজে অটো-রিসাইজড সিল সংরক্ষিত আছে'
                    : 'অথবা সিল ইমেজ লিঙ্ক (URL)'
                }
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 font-mono text-[11px]"
              />
            </div>
          </div>
        </div>

        {/* Principal Signature */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4 text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-700">
            <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <PenTool className="w-4 h-4 text-indigo-600" />
              অধ্যক্ষ / মুহতামিমের ডিজিটাল স্বাক্ষর (Signature)
            </h4>
            {signatureUrl && (
              <button
                type="button"
                onClick={() => handleClearAsset('sig')}
                className="text-[10px] text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
              >
                মুছে ফেলুন
              </button>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="w-20 h-16 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-center shrink-0 overflow-hidden">
              {safeSignatureUrl && !sigBroken ? (
                <img
                  src={safeSignatureUrl}
                  alt="Signature"
                  className="w-full h-full object-contain p-1"
                  onError={() => setSigBroken(true)}
                />
              ) : (
                <PenTool className="w-8 h-8 text-slate-400" />
              )}
            </div>
            <div className="flex-1 space-y-2">
              <input
                type="file"
                ref={sigInputRef}
                onChange={(e) => handleFileUpload(e, 'sig')}
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => sigInputRef.current?.click()}
                disabled={uploadingAsset === 'sig'}
                className="w-full py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 font-semibold text-slate-700 dark:text-slate-300 text-center flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {uploadingAsset === 'sig' ? (
                  <RotateCcw className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                ) : (
                  <Upload className="w-3.5 h-3.5 text-indigo-600" />
                )}
                <span>
                  {uploadingAsset === 'sig' ? 'রিসাইজ ও সেভ হচ্ছে...' : 'স্বাক্ষর আপলোড করুন (অটো-রিসাইজ)'}
                </span>
              </button>
              {(assetMetaInfo.sig || formatDataUrlKb(signatureUrl)) && (
                <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
                  ✓ {assetMetaInfo.sig || `${formatDataUrlKb(signatureUrl)} • সার্ভারে সংরক্ষিত`}
                </p>
              )}
              <input
                type="url"
                value={signatureUrl.startsWith('data:') ? '' : signatureUrl}
                onChange={(e) => setSignatureUrl(e.target.value)}
                placeholder={
                  signatureUrl.startsWith('data:')
                    ? 'সার্ভার স্টোরেজে অটো-রিসাইজড স্বাক্ষর সংরক্ষিত আছে'
                    : 'অথবা স্বাক্ষর ইমেজ লিঙ্ক (URL)'
                }
                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 font-mono text-[11px]"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
