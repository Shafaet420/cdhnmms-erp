import React from 'react';
import { QrCode, DollarSign, Printer, Sliders, ShieldCheck } from 'lucide-react';
import { Institution } from '../../../types';

export interface BanglaQRMerchantConfig {
  merchant_name_bn: string;
  merchant_name_en: string;
  merchant_id: string;
  terminal_id: string;
  acquiring_bank: string;
  bank_branch: string;
  bank_account_no: string;
  routing_no: string;
  merchant_category_code: string;
}

interface BanglaQRHeaderAndTenantBarProps {
  activeTab: 'counter' | 'standee' | 'config';
  setActiveTab: (tab: 'counter' | 'standee' | 'config') => void;
  isSuperAdmin: boolean;
  canConfigureMerchant?: boolean;
  selectedInstId: string;
  setSelectedInstId: (id: string) => void;
  institutions: Institution[];
  institution: Institution;
  targetInstitution: Institution;
}

export const BanglaQRHeaderAndTenantBar: React.FC<BanglaQRHeaderAndTenantBarProps> = ({
  activeTab,
  setActiveTab,
  isSuperAdmin,
  canConfigureMerchant = true,
  selectedInstId,
  setSelectedInstId,
  institutions,
  institution,
  targetInstitution,
}) => {
  return (
    <>
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-emerald-950 rounded-3xl p-6 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-3 py-1 rounded-full bg-emerald-700/60 text-emerald-200 text-[11px] font-bold border border-emerald-500/30">
              বাংলাদেশ ব্যাংক জাতীয় পেমেন্ট স্ট্যান্ডার্ড
            </span>
          </div>
          <h2 className="text-2xl font-black flex items-center gap-2.5">
            <QrCode className="w-7 h-7 text-amber-300" />
            <span>বাংলা কিউআর পেমেন্ট সিস্টেম (Bangla QR Payment Hub)</span>
          </h2>
          <p className="text-xs text-emerald-200/90 mt-1 max-w-xl">
            যেকোনো ব্যাংক (Cellfin, City Touch, ব্র্যাক, সোনালী) এবং যেকোনো এমএফএস (বিকাশ, নগদ, রকেট, উপায়) অ্যাপ দিয়ে স্ক্যান করে এক ক্লিকে প্রতিষ্ঠানের ফি পরিশোধ।
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex p-1 bg-emerald-950/80 rounded-2xl border border-emerald-500/30 text-xs font-bold">
          <button
            onClick={() => setActiveTab('counter')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'counter'
                ? 'bg-white text-emerald-950 shadow-md'
                : 'text-emerald-200 hover:text-white'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>লাইভ কিউআর কাউন্টার</span>
          </button>
          <button
            onClick={() => setActiveTab('standee')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'standee'
                ? 'bg-white text-emerald-950 shadow-md'
                : 'text-emerald-200 hover:text-white'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>কাউন্টার স্ট্যান্ডি প্রিন্ট</span>
          </button>
          {canConfigureMerchant && (
            <button
              onClick={() => setActiveTab('config')}
              className={`px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'config'
                  ? 'bg-white text-emerald-950 shadow-md'
                  : 'text-emerald-200 hover:text-white'
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>মার্চেন্ট সেটিংস</span>
            </button>
          )}
        </div>
      </div>

      {/* Multi-Institution Isolation Header & Switcher */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-950 rounded-2xl p-4 text-white shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-blue-700/60">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/40 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6 text-blue-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-blue-200 uppercase tracking-wider">
                {isSuperAdmin ? 'প্রতিষ্ঠান ভিত্তিক বাংলা কিউআর কাউন্টার' : 'অফিসিয়াল বাংলা কিউআর মার্চেন্ট কাউন্টার'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/40">
                ভেরিফায়েড মার্চেন্ট
              </span>
            </div>
            <h3 className="text-base font-extrabold text-white mt-0.5">
              {targetInstitution.name_bn} ({targetInstitution.code})
            </h3>
            <p className="text-[11px] text-blue-200/80 mt-0.5">
              এই কাউন্টার থেকে গৃহীত সকল বাংলা কিউআর পেমেন্ট তাৎক্ষণিকভাবে প্রতিষ্ঠানের ব্যাংক একাউন্ট ও ক্যাশবুকে যুক্ত হবে।
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          {isSuperAdmin ? (
            <div className="flex-1 md:flex-initial">
              <label className="block text-[10px] font-bold text-blue-300 mb-1">
                প্রতিষ্ঠান পরিবর্তন করুন (সুপার অ্যাডমিন):
              </label>
              <select
                value={selectedInstId}
                onChange={(e) => setSelectedInstId(e.target.value)}
                className="w-full md:w-64 px-3 py-2 rounded-xl bg-slate-900/90 border border-blue-400/50 text-xs font-bold text-white focus:outline-hidden focus:ring-2 focus:ring-blue-400 cursor-pointer"
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id} className="bg-slate-900 text-white">
                    {inst.name_bn} ({inst.code})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex-1 md:flex-initial">
              <label className="block text-[10px] font-bold text-blue-300 mb-1">
                সক্রিয় প্রতিষ্ঠান:
              </label>
              <div className="px-3.5 py-2 rounded-xl bg-slate-900/90 border border-blue-400/50 text-xs font-bold text-white flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                <span>{institution.name_bn} ({institution.code})</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
