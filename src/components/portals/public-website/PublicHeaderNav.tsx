import React, { useState } from 'react';
import {
  Building,
  Phone,
  Mail,
  Calendar,
  Award,
  BookOpen,
  UserPlus,
  QrCode,
  Search,
  ShieldCheck,
  FileText,
  ArrowRight,
  GraduationCap,
  X,
  Image as ImageIcon,
  Share2,
  Menu,
  Building2,
  Download,
} from 'lucide-react';
import { PublicWebsiteTab } from './types';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';

interface PublicHeaderNavProps {
  institution: any;
  institutions: any[];
  isSuperAdmin: boolean;
  brandColor: string;
  activeTab: PublicWebsiteTab;
  setActiveTab: (tab: PublicWebsiteTab) => void;
  currentLanguage: string;
  setLanguage: (lang: 'bn' | 'en' | 'ar') => void;
  currentUserDetails: any;
  currentUserRole: any;
  currentUserRoles: any[];
  setCurrentView: (view: any) => void;
  switchInstitution: (id: string) => void;
  copyPublicLink?: (id?: string) => void;
  onOpenLoginModal: () => void;
  onOpenVerifyModal: () => void;
}

export const PublicHeaderNav: React.FC<PublicHeaderNavProps> = ({
  institution,
  institutions,
  isSuperAdmin,
  brandColor,
  activeTab,
  setActiveTab,
  currentLanguage,
  setLanguage,
  currentUserDetails,
  currentUserRole,
  currentUserRoles,
  setCurrentView,
  switchInstitution,
  copyPublicLink,
  onOpenLoginModal,
  onOpenVerifyModal,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const navigateToDashboard = () => {
    if (currentUserRole === 'student' || currentUserRoles.includes('student')) {
      setCurrentView('student_portal');
    } else if (currentUserRole === 'teacher' || currentUserRoles.includes('teacher')) {
      setCurrentView('teacher_portal');
    } else {
      setCurrentView('dashboard');
    }
  };

  return (
    <>
      {/* Top Notification Bar */}
      <div
        style={{ backgroundColor: brandColor }}
        className="bg-emerald-900 text-emerald-100 text-xs py-1.5 sm:py-2 px-3 sm:px-4 border-b border-white/15"
      >
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="hidden sm:flex flex-wrap items-center gap-4 text-[11px]">
            <span className="flex items-center gap-1.5 text-emerald-200">
              <Phone className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-mono">{institution.phone || '+৮৮০ ১৭১২-৩৪৫৬৭৮'}</span>
            </span>
            <span className="hidden md:flex items-center gap-1.5 text-emerald-200">
              <Mail className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-mono">{institution.email || `info@${(institution.code || 'edu').toLowerCase()}.edu.bd`}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 flex-wrap justify-between sm:justify-end w-full sm:w-auto">
            {/* Multi-Institution Public Website Selector (Super Admin Only) */}
            {isSuperAdmin && institutions && institutions.length > 1 && (
              <div className="flex items-center gap-1.5 bg-emerald-950/90 border border-emerald-700/80 rounded-lg px-2.5 py-1 text-[11px] shadow-2xs">
                <Building2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="text-emerald-300 hidden md:inline text-[10px] font-medium">প্রতিষ্ঠান (সুপার অ্যাডমিন):</span>
                <select
                  value={institution.id}
                  onChange={(e) => switchInstitution(e.target.value)}
                  className="bg-transparent text-amber-300 font-bold text-xs focus:outline-none cursor-pointer pr-1"
                  title="অন্য প্রতিষ্ঠানের ওয়েবসাইট দেখুন (সুপার অ্যাডমিন)"
                >
                  {institutions.map((inst) => (
                    <option key={inst.id} value={inst.id} className="bg-slate-900 text-white py-1">
                      {inst.name_bn}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Share / Copy Dedicated Public Website URL */}
            <button
              onClick={() => (copyPublicLink ? copyPublicLink(institution.id) : null)}
              className="flex items-center gap-1.5 bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-700/70 rounded-lg px-2.5 py-1 text-[11px] text-emerald-200 hover:text-white transition-all shadow-2xs cursor-pointer"
              title="এই প্রতিষ্ঠানের স্বতন্ত্র পাবলিক ওয়েবসাইট লিংক কপি করুন"
            >
              <Share2 className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">ওয়েবসাইট লিংক কপি</span>
              <span className="sm:hidden">লিংক</span>
            </button>

            {/* Language Switcher */}
            <div className="flex items-center gap-0.5 bg-emerald-950/80 border border-emerald-800/80 rounded-lg p-0.5 text-[10px]">
              <button
                onClick={() => setLanguage('bn')}
                className={`px-1.5 py-0.5 rounded ${currentLanguage === 'bn' ? 'bg-emerald-600 text-white font-bold shadow-xs' : 'text-emerald-300 hover:text-white'}`}
              >
                বাংলা
              </button>
              <button
                onClick={() => setLanguage('en')}
                className={`px-1.5 py-0.5 rounded ${currentLanguage === 'en' ? 'bg-emerald-600 text-white font-bold shadow-xs' : 'text-emerald-300 hover:text-white'}`}
              >
                EN
              </button>
              <button
                onClick={() => setLanguage('ar')}
                className={`px-1.5 py-0.5 rounded ${currentLanguage === 'ar' ? 'bg-emerald-600 text-white font-bold shadow-xs' : 'text-emerald-300 hover:text-white'}`}
              >
                العربية
              </button>
            </div>

            {currentUserDetails ? (
              <button
                onClick={navigateToDashboard}
                className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg text-xs shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                title="ইআরপি ড্যাশবোর্ডে প্রবেশ করুন"
              >
                <span>ড্যাশবোর্ডে প্রবেশ</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={onOpenLoginModal}
                className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs shadow-xs transition-all cursor-pointer"
              >
                ERP লগইন
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Public Header & Navbar */}
      <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30 shadow-xs">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand Logo & Name (Connected to Settings) */}
          <div
            className="flex items-center gap-2.5 sm:gap-3 cursor-pointer group min-w-0 flex-1"
            onClick={() => setActiveTab('home')}
          >
            {institution.logo_url && isSafeClientUrl(institution.logo_url, false) ? (
              <img
                src={institution.logo_url}
                alt={institution.name_bn}
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl object-contain bg-white p-1 border border-slate-200 dark:border-slate-700 shadow-xs group-hover:scale-105 transition-transform shrink-0"
              />
            ) : (
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-bold text-xl shadow-xs group-hover:scale-105 transition-transform shrink-0">
                <Building className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h1 className="font-black text-sm sm:text-lg text-slate-900 dark:text-white leading-tight truncate">
                  {institution.name_bn}
                </h1>
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold shrink-0">
                  ভেরিফাইড
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {institution.name_en} · EIIN: {institution.code || institution.eiin_or_reg_no || 'N/A'}
              </p>
            </div>
          </div>

          {/* Top Header Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => setActiveTab('apply')}
              className="px-2.5 sm:px-3.5 py-2 bg-gradient-to-r from-emerald-700 to-teal-800 hover:from-emerald-800 hover:to-teal-900 text-white rounded-xl text-[11px] sm:text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>অনলাইন ভর্তি</span>
            </button>

            {/* Mobile Drawer Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 lg:hidden text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              title="সকল মেনু"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Primary Page Navigation Bar - Always visible across ALL viewports */}
        <div
          style={{ backgroundColor: brandColor }}
          className="bg-emerald-800 dark:bg-emerald-950 text-white border-t border-white/15 shadow-xs"
        >
          <div className="max-w-6xl mx-auto px-2 sm:px-4">
            <nav className="flex items-center gap-1 py-1.5 overflow-x-auto scrollbar-none whitespace-nowrap text-xs font-bold -mx-1 px-1">
              <button
                onClick={() => setActiveTab('home')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'home'
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-emerald-100 hover:bg-emerald-700/80 hover:text-white'
                }`}
              >
                <Building className="w-3.5 h-3.5" />
                <span>মূলপাতা</span>
              </button>
              <button
                onClick={() => setActiveTab('notices')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'notices'
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-emerald-100 hover:bg-emerald-700/80 hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>নোটিশ বোর্ড</span>
                <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse"></span>
              </button>
              <button
                onClick={() => setActiveTab('events')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'events'
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-emerald-100 hover:bg-emerald-700/80 hover:text-white'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>ইভেন্ট ও খবর</span>
              </button>
              <button
                onClick={() => setActiveTab('gallery')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'gallery'
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-emerald-100 hover:bg-emerald-700/80 hover:text-white'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>ফটো গ্যালারি</span>
              </button>
              <button
                onClick={() => setActiveTab('teachers')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'teachers'
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-emerald-100 hover:bg-emerald-700/80 hover:text-white'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>শিক্ষকমণ্ডলী</span>
              </button>
              <button
                onClick={() => setActiveTab('academic')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'academic'
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-emerald-100 hover:bg-emerald-700/80 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>একাডেমিক</span>
              </button>
              <button
                onClick={() => setActiveTab('apply')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'apply'
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-emerald-100 hover:bg-emerald-700/80 hover:text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>ভর্তি আবেদন</span>
              </button>
              <button
                onClick={() => setActiveTab('tracking')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'tracking'
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-emerald-100 hover:bg-emerald-700/80 hover:text-white'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>ভর্তি ট্র্যাকিং</span>
              </button>
              <button
                onClick={() => setActiveTab('results')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'results'
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-emerald-100 hover:bg-emerald-700/80 hover:text-white'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                <span>ফলাফল</span>
              </button>
              <button
                onClick={() => setActiveTab('downloads')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'downloads'
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-emerald-100 hover:bg-emerald-700/80 hover:text-white'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>ডাউনলোড</span>
              </button>
              <button
                onClick={onOpenVerifyModal}
                className="px-3 py-1.5 rounded-lg text-emerald-100 hover:bg-emerald-700/80 hover:text-white transition-all flex items-center gap-1.5 shrink-0"
                title="সনদ যাচাই"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>সনদ যাচাই</span>
              </button>
              <button
                onClick={() => setActiveTab('contact')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'contact'
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-emerald-100 hover:bg-emerald-700/80 hover:text-white'
                }`}
              >
                <Phone className="w-3.5 h-3.5" />
                <span>যোগাযোগ</span>
              </button>
            </nav>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-2 animate-in slide-in-from-top-2">
            {isSuperAdmin && institutions && institutions.length > 1 && (
              <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <Building2 className="w-4 h-4 text-emerald-600" />
                  <span>প্রতিষ্ঠান পরিবর্তন (সুপার অ্যাডমিন):</span>
                </div>
                <select
                  value={institution.id}
                  onChange={(e) => switchInstitution(e.target.value)}
                  className="px-2 py-1 bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200"
                >
                  {institutions.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name_bn}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-1 text-xs font-bold">
              {(
                [
                  { id: 'home', label: 'মূলপাতা' },
                  { id: 'apply', label: 'অনলাইন ভর্তি' },
                  { id: 'tracking', label: 'ভর্তি ট্র্যাকিং' },
                  { id: 'notices', label: 'নোটিশ বোর্ড' },
                  { id: 'teachers', label: 'শিক্ষকমণ্ডলী' },
                  { id: 'events', label: 'ইভেন্ট ও খবর' },
                  { id: 'gallery', label: 'ফটো গ্যালারি' },
                  { id: 'academic', label: 'একাডেমিক বিভাগ' },
                  { id: 'results', label: 'ফলাফল অনুসন্ধান' },
                  { id: 'downloads', label: 'ডাউনলোড' },
                  { id: 'contact', label: 'যোগাযোগ' },
                ] as { id: PublicWebsiteTab; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`p-2 rounded-lg text-left ${activeTab === item.id ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700' : 'text-slate-700 dark:text-slate-300'}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <button
                onClick={() => {
                  onOpenVerifyModal();
                  setMobileMenuOpen(false);
                }}
                className="text-xs font-bold text-emerald-600 flex items-center gap-1"
              >
                <QrCode className="w-4 h-4" />
                <span>সনদ ও রেজাল্ট যাচাই</span>
              </button>
              {currentUserDetails ? (
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateToDashboard();
                  }}
                  className="text-xs font-bold text-emerald-600 flex items-center gap-1 cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>ড্যাশবোর্ডে প্রবেশ</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    onOpenLoginModal();
                    setMobileMenuOpen(false);
                  }}
                  className="text-xs font-bold text-amber-600 flex items-center gap-1 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>ERP পোর্টাল লগইন</span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>
    </>
  );
};
