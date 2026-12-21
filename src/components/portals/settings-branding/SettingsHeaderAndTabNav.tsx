import React, { useEffect, useState } from 'react';
import {
  CreditCard,
  Building2,
  Palette,
  Globe,
  ShieldCheck,
  Save,
  CheckCircle2,
  Image as ImageIcon,
  Layers,
  Eye,
  RotateCcw,
  Calendar,
  User,
  Clock,
  Copy,
  AlertCircle,
} from 'lucide-react';
import { Institution } from '../../../types';
import { useERP } from '../../../context/ERPContext';
import { isSafeClientUrl, isSafeHexColor } from '../../../utils/urlSanitizer';
import { SettingsTabId } from './settingsBrandingSaveHelpers';

interface SettingsHeaderAndTabNavProps {
  institution: Institution;
  logoUrl: string;
  primaryColor: string;
  currentSession: string;
  activeTab: SettingsTabId;
  setActiveTab: (tab: SettingsTabId) => void;
  isSaving: boolean;
  saveSuccess: boolean;
  hasUnsavedChanges?: boolean;
  dirtyCount?: number;
  onSave: () => void;
  getPublicLink?: (id: string) => string;
  copyPublicLink?: (id: string) => void;
  setCurrentView: (view: any) => void;
}

const SETTINGS_TABS = [
  { id: 'profile', label: '১. প্রতিষ্ঠানের নাম ও তথ্য', icon: Building2, desc: 'নাম, ঠিকানা ও কোড' },
  { id: 'logo', label: '২. লোগো, সিল ও স্বাক্ষর', icon: ImageIcon, desc: 'মনোগ্রাম ও সিল' },
  { id: 'principal', label: '৩. অধ্যক্ষ / মুহতামিমের তথ্য', icon: User, desc: 'নাম, ছবি ও বাণী' },
  { id: 'session', label: '৪. সেশন ও শিক্ষাবর্ষ', icon: Calendar, desc: 'সক্রিয় শিক্ষাবর্ষ' },
  { id: 'academic', label: '৫. একাডেমিক সেটিংস', icon: Layers, desc: 'সেমিস্টার ও সাবজেক্ট' },
  { id: 'theme', label: '৬. থিম কালার ও আইডি কার্ড', icon: Palette, desc: 'ব্র্যান্ডিং ও আইডি টেম্পলেট' },
  { id: 'gateways', label: '৭. পেমেন্ট ও এসএমএস গেটওয়ে', icon: CreditCard, desc: 'বিকাশ, নগদ ও SMS API' },
  { id: 'preview', label: '৮. লাইভ ব্র্যান্ডিং প্রিভিউ', icon: Eye, desc: 'হেডার ও আইডি কার্ড' },
  { id: 'security', label: '৯. নিরাপত্তা, সেশন ও দুর্যোগ ব্যাকআপ', icon: ShieldCheck, desc: 'অটো-লগআউট, কনকারেন্সি ও HMAC' },
  { id: 'domain', label: '১০. কাস্টম ডোমেইন ও DNS', icon: Globe, desc: 'নিজস্ব ডোমেইন সংযোগ' },
] as const;

export const SettingsHeaderAndTabNav: React.FC<SettingsHeaderAndTabNavProps> = ({
  institution,
  logoUrl,
  primaryColor,
  currentSession,
  activeTab,
  setActiveTab,
  isSaving,
  saveSuccess,
  hasUnsavedChanges = false,
  dirtyCount = 0,
  onSave,
  getPublicLink,
  copyPublicLink,
  setCurrentView,
}) => {
  const { platformDomainConfig } = useERP();
  const baseDomain = platformDomainConfig?.base_domain || 'cdhnm.top';
  const safePrimary = isSafeHexColor(primaryColor, '#047857');
  const [logoBroken, setLogoBroken] = useState(false);

  useEffect(() => {
    setLogoBroken(false);
  }, [logoUrl]);

  const safeLogoUrl = logoUrl && isSafeClientUrl(logoUrl, true) ? logoUrl : '';
  const showTopSaveButton =
    (activeTab !== 'domain' && activeTab !== 'security' && activeTab !== 'preview') ||
    hasUnsavedChanges;

  return (
    <>
      {/* 1. TOP HEADER & INSTANT SAVE BAR */}
      <div className="bg-white dark:bg-slate-850 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-md font-bold shrink-0 transition-colors overflow-hidden"
            style={{ backgroundColor: safePrimary }}
          >
            {safeLogoUrl && !logoBroken ? (
              <img
                src={safeLogoUrl}
                alt="Logo"
                className="w-full h-full object-cover rounded-2xl"
                onError={() => setLogoBroken(true)}
              />
            ) : (
              <Building2 className="w-6 h-6" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                প্রতিষ্ঠান সেটিংস ও হোয়াইট-লেবেল কাস্টমাইজেশন
              </h2>
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white uppercase tracking-wider"
                style={{ backgroundColor: safePrimary }}
              >
                সেশন {currentSession}
              </span>
              {hasUnsavedChanges && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 border border-amber-300/70 dark:border-amber-700/60 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {dirtyCount}টি অসংরক্ষিত পরিবর্তন
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              মাদ্রাসা বা স্কুলের নাম, প্রাতিষ্ঠানিক লোগো, অধ্যক্ষের নাম ও বাণী, সেশন ও থিম কালার কাস্টমাইজ করুন
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className={`px-4 py-2 text-xs font-semibold rounded-xl border transition-all flex items-center gap-1.5 ${
              activeTab === 'preview'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200/80 dark:hover:bg-slate-700'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span>লাইভ প্রিভিউ দেখুন</span>
          </button>

          {showTopSaveButton ? (
            <button
              type="button"
              onClick={onSave}
              disabled={isSaving}
              className="px-5 py-2.5 text-xs font-bold rounded-xl text-white shadow-md hover:opacity-95 active:scale-98 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: safePrimary }}
            >
              {isSaving ? (
                <>
                  <RotateCcw className="w-4 h-4 animate-spin" />
                  <span>সংরক্ষণ হচ্ছে...</span>
                </>
              ) : saveSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                  <span>সফলভাবে সংরক্ষিত!</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>সেটিংস পরিবর্তন সংরক্ষণ করুন</span>
                </>
              )}
            </button>
          ) : (
            <span className="px-3.5 py-2 text-[11px] font-bold rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              ডোমেইন সেটিংস সরাসরি সেভ হয়
            </span>
          )}
        </div>
      </div>

      {/* 2. DEDICATED INSTITUTION PUBLIC WEBSITE & ERP LINK BANNER */}
      <div className="bg-gradient-to-r from-emerald-900/95 via-teal-950 to-slate-900 text-white p-5 rounded-2xl border border-emerald-700/60 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950">
                স্বতন্ত্র প্রাতিষ্ঠানিক লিংক
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-400" />
                এন্ড-টু-এন্ড ডাটা সিকিউরিটি সক্রিয়
              </span>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-emerald-400" />
                আপনার প্রতিষ্ঠানের পাবলিক ওয়েবসাইট ও ডিজিটাল পোর্টাল লিংক
              </h3>
            </div>
            <p className="text-xs text-emerald-200/90 max-w-2xl leading-relaxed">
              এই লিংকে প্রবেশ করলে অভিভাবক ও দর্শনার্থীরা সরাসরি আপনার প্রতিষ্ঠানের অফিসিয়াল ওয়েবসাইট দেখতে পাবেন এবং অনুমোদিত শিক্ষক, শিক্ষার্থী ও কর্মকর্তাবৃন্দ নিজ নিজ পোর্টালে লগইন করতে পারবেন।
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono bg-emerald-950/90 text-amber-300 px-3 py-1.5 rounded-xl border border-emerald-700 font-bold select-text truncate max-w-full">
                {getPublicLink ? getPublicLink(institution.id) : `/#/inst/${institution.id}`}
              </span>
              {(institution.domain || institution.subdomain) && (
                <button
                  type="button"
                  onClick={() => setActiveTab('domain')}
                  className="text-[11px] font-mono bg-blue-950/80 hover:bg-blue-900/80 text-blue-200 px-2.5 py-1.5 rounded-xl border border-blue-700/60 font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                  title="কাস্টম ডোমেইন ও DNS সেটআপ খুলুন"
                >
                  <Globe className="w-3 h-3 text-blue-400" />
                  ডোমেইন: {institution.domain || `${institution.subdomain}.${baseDomain}`}
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => (copyPublicLink ? copyPublicLink(institution.id) : null)}
              className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
            >
              <Copy className="w-4 h-4" />
              <span>লিংক কপি করুন</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentView('public_website')}
              className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md border border-emerald-500/50 transition-all cursor-pointer"
            >
              <Globe className="w-4 h-4 text-emerald-300" />
              <span>পাবলিক ওয়েবসাইট দেখুন</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. NAVIGATION TABS */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-700">
        {SETTINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap border ${
                isActive
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border-slate-300 dark:border-slate-600 shadow-xs border-b-2'
                  : 'bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
              }`}
              style={isActive ? { borderBottomColor: safePrimary } : {}}
            >
              <Icon className="w-4 h-4" style={isActive ? { color: safePrimary } : {}} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
};

interface SettingsBottomSaveBarProps {
  primaryColor: string;
  isSaving: boolean;
  saveSuccess: boolean;
  hasUnsavedChanges?: boolean;
  dirtyCount?: number;
  onPreview: () => void;
  onSave: () => void;
}

export const SettingsBottomSaveBar: React.FC<SettingsBottomSaveBarProps> = ({
  primaryColor,
  isSaving,
  saveSuccess,
  hasUnsavedChanges = false,
  dirtyCount = 0,
  onPreview,
  onSave,
}) => {
  const safePrimary = isSafeHexColor(primaryColor, '#047857');
  return (
    <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        {hasUnsavedChanges ? (
          <>
            <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="text-amber-700 dark:text-amber-300 font-semibold">
              {dirtyCount}টি অসংরক্ষিত পরিবর্তন রয়েছে — স্থায়ীভাবে সংরক্ষণ করতে ডানের বাটনে ক্লিক করুন।
            </span>
          </>
        ) : (
          <>
            <Clock className="w-4 h-4 text-slate-400 shrink-0" />
            <span>সেটিংস পরিবর্তন করলে তা নিরাপদে সার্ভার ডাটাবেস ও সম্পূর্ণ ইআরপিতে সিঙ্ক হবে।</span>
          </>
        )}
      </div>

      <div className="flex items-center gap-3 w-full sm:w-auto">
        <button
          type="button"
          onClick={onPreview}
          className="flex-1 sm:flex-none px-4 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 transition-colors"
        >
          প্রাকদর্শন দেখুন
        </button>

        <button
          type="button"
          onClick={onSave}
          disabled={isSaving}
          className="flex-1 sm:flex-none px-6 py-2.5 text-xs font-bold rounded-xl text-white shadow-md hover:opacity-95 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          style={{ backgroundColor: safePrimary }}
        >
          {isSaving ? (
            <>
              <RotateCcw className="w-4 h-4 animate-spin" />
              <span>সংরক্ষণ হচ্ছে...</span>
            </>
          ) : saveSuccess ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-200" />
              <span>সফলভাবে সংরক্ষিত!</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>সেটিংস পরিবর্তন সংরক্ষণ করুন</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
