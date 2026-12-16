import React from 'react';
import {
  Building,
  Phone,
  Mail,
  MapPin,
  ChevronRight,
  QrCode,
  GraduationCap,
  Globe,
} from 'lucide-react';
import { PublicWebsiteTab } from './types';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { resolveInstitutionPrincipal } from '../../../utils/principalSyncHelpers';

interface PublicFooterProps {
  institution: any;
  websiteConfig: any;
  isMadrasa: boolean;
  activeTeachers?: any[];
  setActiveTab: (tab: PublicWebsiteTab) => void;
  onOpenVerifyModal: () => void;
  onOpenLoginModal: () => void;
}

export const PublicFooter: React.FC<PublicFooterProps> = ({
  institution,
  websiteConfig,
  isMadrasa,
  activeTeachers = [],
  setActiveTab,
  onOpenVerifyModal,
  onOpenLoginModal,
}) => {
  const principal = resolveInstitutionPrincipal(
    institution,
    activeTeachers,
    isMadrasa,
    websiteConfig?.principal_message_bn
  );

  return (
    <footer className="bg-slate-900 text-slate-300 pt-12 pb-8 border-t border-slate-800 font-bangla mt-16">
      <div className="max-w-6xl mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-slate-800">
        {/* Col 1: Identity & Logo */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            {institution.logo_url && isSafeClientUrl(institution.logo_url, false) ? (
              <img
                src={institution.logo_url}
                alt={institution.name_bn}
                className="w-12 h-12 rounded-xl object-contain bg-white p-1 shadow-sm"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-bold text-xl shadow-sm">
                <Building className="w-6 h-6" />
              </div>
            )}
            <div>
              <h3 className="font-extrabold text-base text-white leading-tight">
                {institution.name_bn}
              </h3>
              <p className="text-[10px] text-slate-400 font-sans">
                {institution.name_en}
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed text-justify">
            {websiteConfig.about_text_bn ||
              institution.motto_bn ||
              (isMadrasa
                ? 'কুরআনুল কারীমের নূর ও আধুনিক সাধারণ শিক্ষার এক অনুপম সমন্বয়। দ্বীনি মূল্যবোধ, তাকওয়া ও আন্তর্জাতিক মানের জ্ঞানচর্চায় এক অনন্য শিক্ষাঙ্গন।'
                : 'নৈতিক মূল্যবোধ, বিজ্ঞানমনস্ক চেতনা ও আধুনিক শিক্ষার সমন্বয়ে এক আদর্শ বিদ্যাপীঠ।')}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-950 text-emerald-400 text-[11px] font-mono font-bold border border-emerald-800/60">
              EIIN / রেজিঃ {institution.eiin_or_reg_no || institution.code || 'INST'}
            </span>
            {institution.established_year && (
              <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px] font-bold">
                স্থাপিত: {institution.established_year}
              </span>
            )}
          </div>
        </div>

        {/* Col 2: Quick Links */}
        <div className="space-y-3">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            প্রয়োজনীয় লিংক
          </h4>
          <ul className="space-y-2 text-xs">
            <li>
              <button
                onClick={() => setActiveTab('apply')}
                className="hover:text-emerald-400 transition-colors flex items-center gap-1.5"
              >
                <ChevronRight className="w-3.5 h-3.5 text-emerald-500" />
                <span>অনলাইন ভর্তি আবেদন</span>
              </button>
            </li>
            <li>
              <button
                onClick={() => setActiveTab('notices')}
                className="hover:text-emerald-400 transition-colors flex items-center gap-1.5"
              >
                <ChevronRight className="w-3.5 h-3.5 text-emerald-500" />
                <span>নোটিশ বোর্ড ও প্রজ্ঞাপন</span>
              </button>
            </li>
            <li>
              <button
                onClick={() => setActiveTab('events')}
                className="hover:text-emerald-400 transition-colors flex items-center gap-1.5"
              >
                <ChevronRight className="w-3.5 h-3.5 text-emerald-500" />
                <span>ক্যাম্পাস ইভেন্ট ও খবর</span>
              </button>
            </li>
            <li>
              <button
                onClick={() => setActiveTab('gallery')}
                className="hover:text-emerald-400 transition-colors flex items-center gap-1.5"
              >
                <ChevronRight className="w-3.5 h-3.5 text-emerald-500" />
                <span>ফটো ও ভিডিও গ্যালারি</span>
              </button>
            </li>
            <li>
              <button
                onClick={() => setActiveTab('teachers')}
                className="hover:text-emerald-400 transition-colors flex items-center gap-1.5"
              >
                <ChevronRight className="w-3.5 h-3.5 text-emerald-500" />
                <span>সম্মানিত শিক্ষকমণ্ডলী</span>
              </button>
            </li>
            <li>
              <button
                onClick={() => setActiveTab('tracking')}
                className="hover:text-emerald-400 transition-colors flex items-center gap-1.5"
              >
                <ChevronRight className="w-3.5 h-3.5 text-emerald-500" />
                <span>ভর্তি আবেদন ট্র্যাকিং</span>
              </button>
            </li>
            <li>
              <button
                onClick={() => setActiveTab('results')}
                className="hover:text-emerald-400 transition-colors flex items-center gap-1.5"
              >
                <ChevronRight className="w-3.5 h-3.5 text-emerald-500" />
                <span>অনলাইন ফলাফল অনুসন্ধান</span>
              </button>
            </li>
            <li>
              <button
                onClick={() => setActiveTab('downloads')}
                className="hover:text-emerald-400 transition-colors flex items-center gap-1.5"
              >
                <ChevronRight className="w-3.5 h-3.5 text-emerald-500" />
                <span>ডাউনলোড রিসোর্স ও ফরম</span>
              </button>
            </li>
            <li>
              <button
                onClick={onOpenVerifyModal}
                className="hover:text-emerald-400 transition-colors flex items-center gap-1.5 text-emerald-300 font-semibold"
              >
                <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                <span>সনদ ও ডকুমেন্টস যাচাই</span>
              </button>
            </li>
          </ul>
        </div>

        {/* Col 3: Head of Institution / Principal */}
        <div className="space-y-3">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            প্রতিষ্ঠান প্রধান
          </h4>
          <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700/60 space-y-3">
            <div className="flex items-center gap-3">
              {principal.photo && isSafeClientUrl(principal.photo, false) ? (
                <img
                  src={principal.photo}
                  alt={principal.name || 'প্রতিষ্ঠান প্রধান'}
                  className="w-12 h-12 rounded-xl object-cover object-top border border-emerald-600/50 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-emerald-900/60 border border-emerald-600/50 flex items-center justify-center text-emerald-300 shrink-0">
                  <GraduationCap className="w-6 h-6" />
                </div>
              )}
              <div>
                <h5 className="font-bold text-white text-xs leading-snug">
                  {principal.name}
                </h5>
                <p className="text-[11px] text-emerald-400 font-semibold mt-0.5">
                  {principal.designation}
                </p>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 line-clamp-3 leading-relaxed">
              {principal.speech ||
                (isMadrasa
                  ? 'দ্বীনি ও জাগতিক শিক্ষার সমন্বয়ে আলোকিত প্রজন্ম গড়াই আমাদের লক্ষ্য।'
                  : 'আধুনিক জ্ঞান, বিজ্ঞান ও নৈতিক শিক্ষার সমন্বয়ে আলোকিত প্রজন্ম গড়াই আমাদের লক্ষ্য।')}
            </p>
          </div>
        </div>

        {/* Col 4: Contact & Campus Info */}
        <div className="space-y-3">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            যোগাযোগের ঠিকানা
          </h4>
          <ul className="space-y-2.5 text-xs text-slate-400">
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{institution.address_bn || institution.address || 'বাংলাদেশ'}</span>
            </li>
            <li className="flex items-center gap-2.5 font-mono">
              <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{institution.phone || '+৮৮০ ১৭১২-৩৪৫৬৭৮'}</span>
            </li>
            <li className="flex items-center gap-2.5 font-mono">
              <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{institution.email || `info@${(institution.code || 'edu').toLowerCase()}.edu.bd`}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="font-mono text-emerald-400">
                {institution.website || `https://${(institution.code || 'edu').toLowerCase()}.edu.bd`}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Copyright Bar */}
      <div className="max-w-6xl mx-auto px-4 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
        <p>{institution.footer_text || `© ${new Date().getFullYear()} ${institution.name_bn}। সর্বস্বত্ব সংরক্ষিত।`}</p>
        <div className="flex items-center gap-4 text-[11px]">
          <span>{isMadrasa ? 'ডিজিটাল মাদ্রাসা ও শিক্ষা অটোমেশন প্ল্যাটফর্ম' : 'স্মার্ট শিক্ষা প্রতিষ্ঠান ইআরপি ও অটোমেশন প্ল্যাটফর্ম'}</span>
          <span>•</span>
          <button
            onClick={onOpenLoginModal}
            className="text-emerald-400 hover:underline font-bold"
          >
            অফিসিয়াল পোর্টাল লগইন
          </button>
        </div>
      </div>
    </footer>
  );
};
