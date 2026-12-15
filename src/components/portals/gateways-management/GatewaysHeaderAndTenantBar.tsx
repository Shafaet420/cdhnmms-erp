import React from 'react';
import { Institution } from '../../../types';
import {
  CreditCard,
  MessageSquare,
  ShieldCheck,
  Printer,
} from 'lucide-react';

interface GatewaysHeaderAndTenantBarProps {
  activeSection: 'payment' | 'sms';
  onChangeSection: (section: 'payment' | 'sms') => void;
  enabledPaymentCount: number;
  activeSMSProvider: string;
  isSuperAdmin: boolean;
  selectedInstitution: Institution;
  institution: Institution;
  institutions: Institution[];
  selectedInstId: string;
  onSelectInstitution: (instId: string) => void;
  onOpenStandeeModal: () => void;
}

export const GatewaysHeaderAndTenantBar: React.FC<GatewaysHeaderAndTenantBarProps> = ({
  activeSection,
  onChangeSection,
  enabledPaymentCount,
  activeSMSProvider,
  isSuperAdmin,
  selectedInstitution,
  institution,
  institutions,
  selectedInstId,
  onSelectInstitution,
  onOpenStandeeModal,
}) => {
  return (
    <>
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-emerald-950 rounded-3xl p-6 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-3 py-1 rounded-full bg-emerald-700/60 text-emerald-200 text-[11px] font-bold border border-emerald-500/30">
              মডিউল ৭: অনলাইন পেমেন্ট ও এসএমএস গেটওয়ে হাব
            </span>
          </div>
          <h2 className="text-2xl font-black">
            পেমেন্ট ও এসএমএস গেটওয়ে কনফিগারেশন (Gateway Integration Hub)
          </h2>
          <p className="text-xs text-emerald-200/90 mt-1 max-w-xl">
            বিকাশ মার্চেন্ট, নগদ, এসএসএলকমার্জ পেমেন্ট গেটওয়ে কনফিগারেশন এবং আপনার প্রতিষ্ঠানের SMS ও WhatsApp ব্যালেন্স হিস্ট্রি।
          </p>
        </div>

        <div className="flex p-1 bg-emerald-950/80 rounded-2xl border border-emerald-500/30 text-xs font-bold">
          <button
            onClick={() => onChangeSection('payment')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
              activeSection === 'payment'
                ? 'bg-white text-emerald-950 shadow-md'
                : 'text-emerald-200 hover:text-white'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>পেমেন্ট গেটওয়ে ({enabledPaymentCount} সক্রিয়)</span>
          </button>
          <button
            onClick={() => onChangeSection('sms')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
              activeSection === 'sms'
                ? 'bg-white text-emerald-950 shadow-md'
                : 'text-emerald-200 hover:text-white'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>SMS ও WhatsApp ব্যালেন্স ({activeSMSProvider || 'SMS'})</span>
          </button>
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
                {isSuperAdmin ? 'প্রতিষ্ঠান ভিত্তিক পেমেন্ট কনফিগারেশন' : 'অফিসিয়াল পেমেন্ট ও মার্চেন্ট গেটওয়ে'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/40">
                ভেরিফায়েড মার্চেন্ট
              </span>
            </div>
            <h3 className="text-base font-extrabold text-white mt-0.5">
              {selectedInstitution.name_bn} ({selectedInstitution.code})
            </h3>
            <p className="text-[11px] text-blue-200/80 mt-0.5">
              অনলাইন পেমেন্ট ও বাংলা কিউআর লেনদেন সরাসরি প্রতিষ্ঠানের নিবন্ধিত ব্যাংক ও মার্চেন্ট একাউন্টে জমা হবে।
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          {isSuperAdmin ? (
            <div className="flex-1 md:flex-initial">
              <label className="block text-[10px] font-bold text-blue-300 mb-1">
                প্রতিষ্ঠান বেছে নিন (সুপার অ্যাডমিন):
              </label>
              <select
                value={selectedInstId}
                onChange={(e) => onSelectInstitution(e.target.value)}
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
                স্বতন্ত্র প্রতিষ্ঠান:
              </label>
              <div className="px-3.5 py-2 rounded-xl bg-slate-900/90 border border-blue-400/50 text-xs font-bold text-white flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                <span>{institution.name_bn} ({institution.code})</span>
              </div>
            </div>
          )}
          <button
            onClick={onOpenStandeeModal}
            className="mt-4 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-md cursor-pointer transition-all shrink-0"
            title="এই প্রতিষ্ঠানের বাংলা কিউআর স্ট্যান্ডি প্রিন্ট করুন"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>স্ট্যান্ডি প্রিন্ট</span>
          </button>
        </div>
      </div>
    </>
  );
};
