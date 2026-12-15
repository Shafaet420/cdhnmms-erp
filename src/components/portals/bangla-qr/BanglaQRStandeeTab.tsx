import React from 'react';
import { Printer, RefreshCw } from 'lucide-react';
import { printElement } from '../../../utils/printUtils';
import { Institution } from '../../../types';
import { BanglaQRMerchantConfig } from './BanglaQRHeaderAndTenantBar';

interface BanglaQRStandeeTabProps {
  targetInstitution: Institution;
  staticStandeeQRUrl: string;
  merchantConfig: BanglaQRMerchantConfig;
}

export const BanglaQRStandeeTab: React.FC<BanglaQRStandeeTabProps> = ({
  targetInstitution,
  staticStandeeQRUrl,
  merchantConfig,
}) => {
  const isMerchantConfigured = Boolean(
    merchantConfig.merchant_id?.trim() && merchantConfig.acquiring_bank?.trim()
  );

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            প্রতিষ্ঠানের ক্যাশ কাউন্টার টেবিল স্ট্যান্ডি (Counter Table Standee)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isMerchantConfigured
              ? 'অফিসের টেবিল অথবা ফি কালেকশন কাউন্টারে অ্যাক্রিলিক স্ট্যান্ড বা ফ্রেমে প্রদর্শনের জন্য রেডিমেড প্রিন্ট শিট।'
              : 'স্ট্যান্ডি প্রিন্ট করার আগে "মার্চেন্ট কনফিগ" ট্যাবে মার্চেন্ট আইডি (MID) ও সেটেলমেন্ট ব্যাংক যুক্ত করুন।'}
          </p>
        </div>
        <button
          type="button"
          disabled={!isMerchantConfigured}
          onClick={() => printElement(document.getElementById('bangla-qr-standee-print'), 'Bangla QR Standee')}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-2 shadow-xs cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>স্ট্যান্ডি প্রিন্ট করুন</span>
        </button>
      </div>

      {/* Printable Standee Sheet */}
      <div className="flex justify-center p-4 bg-slate-100 dark:bg-slate-900/50 rounded-3xl">
        <div
          id="bangla-qr-standee-print"
          className="w-full max-w-[440px] bg-white text-slate-900 p-8 rounded-3xl border-4 border-emerald-800 shadow-2xl space-y-6 text-center"
        >
          {/* Top Official Banner */}
          <div className="border-b-2 border-emerald-700 pb-3">
            <div className="flex items-center justify-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-full bg-rose-600 flex items-center justify-center font-bold text-xs text-white">
                বাং
              </div>
              <span className="font-black text-2xl tracking-wide text-emerald-900">
                বাংলা <span className="text-rose-600">কিউআর</span>
              </span>
            </div>
            <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
              বাংলাদেশ ব্যাংক জাতীয় স্ট্যান্ডার্ড পেমেন্ট সিস্টেম
            </div>
          </div>

          {/* Institution Details */}
          <div className="space-y-1">
            {targetInstitution.logo_url && (
              <img
                src={targetInstitution.logo_url}
                alt={targetInstitution.name_bn}
                className="w-14 h-14 object-contain mx-auto mb-1"
              />
            )}
            <h2 className="text-lg font-black text-emerald-950 font-serif leading-tight">
              {targetInstitution.name_bn}
            </h2>
            <p className="text-[10px] text-slate-600 font-medium">
              {targetInstitution.address_bn || targetInstitution.address || ''}
            </p>
          </div>

          {/* QR Code Container */}
          <div className="p-4 bg-white rounded-3xl border-2 border-emerald-700 shadow-sm inline-block mx-auto">
            {staticStandeeQRUrl ? (
              <img
                src={staticStandeeQRUrl}
                alt="Bangla QR Standee"
                className="w-64 h-64 object-contain mx-auto"
              />
            ) : (
              <div className="w-64 h-64 flex items-center justify-center">
                <RefreshCw className="w-8 h-8 animate-spin text-emerald-600" />
              </div>
            )}
          </div>

          {/* Scan Text */}
          <div className="space-y-1">
            <div className="inline-block px-4 py-1.5 rounded-full bg-emerald-800 text-white font-black text-xs tracking-wide">
              যেকোনো ব্যাংক বা বিকাশ/নগদ অ্যাপ দিয়ে স্ক্যান করুন
            </div>
            <p className="text-[11px] text-slate-600 font-semibold pt-1">
              স্ক্যান করে যেকোনো পরিমাণ টিউশন ও পরীক্ষা ফি সরাসরি পরিশোধ করুন
            </p>
          </div>

          {/* Merchant & Bank Credentials */}
          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 text-[10px] text-left space-y-1 font-mono">
            <div className="flex justify-between">
              <span className="text-slate-500">মার্চেন্ট আইডি (MID):</span>
              <strong className={merchantConfig.merchant_id?.trim() ? 'text-slate-800' : 'text-amber-700 font-sans'}>
                {merchantConfig.merchant_id?.trim() || 'কনফিগার করা হয়নি'}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">টার্মিনাল আইডি (TID):</span>
              <strong className="text-slate-800">{merchantConfig.terminal_id?.trim() || 'TID-01'}</strong>
            </div>
            <div className="flex justify-between font-sans">
              <span className="text-slate-500">সেটেলমেন্ট ব্যাংক:</span>
              <strong className={merchantConfig.acquiring_bank?.trim() ? 'text-emerald-800' : 'text-amber-700'}>
                {merchantConfig.acquiring_bank?.trim() || 'কনফিগার করা হয়নি'}
              </strong>
            </div>
          </div>

          {/* Supported Apps Badges */}
          <div className="pt-2 border-t border-slate-200">
            <span className="text-[10px] font-bold text-slate-500 block mb-2 uppercase tracking-wider">
              সমর্থিত পেমেন্ট চ্যানেল ও ওয়ালেট
            </span>
            <div className="grid grid-cols-4 gap-2 text-[10px] font-bold">
              <div className="p-1.5 bg-rose-100 text-rose-800 rounded-lg">bKash</div>
              <div className="p-1.5 bg-amber-100 text-amber-800 rounded-lg">নগদ</div>
              <div className="p-1.5 bg-purple-100 text-purple-800 rounded-lg">রকেট</div>
              <div className="p-1.5 bg-emerald-100 text-emerald-800 rounded-lg">Cellfin</div>
              <div className="p-1.5 bg-blue-100 text-blue-800 rounded-lg">City Touch</div>
              <div className="p-1.5 bg-teal-100 text-teal-800 rounded-lg">Upay</div>
              <div className="p-1.5 bg-indigo-100 text-indigo-800 rounded-lg">Visa/Card</div>
              <div className="p-1.5 bg-orange-100 text-orange-800 rounded-lg">Tap/MCash</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
