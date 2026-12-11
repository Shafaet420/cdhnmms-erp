import React from 'react';
import { Search, ShieldCheck, Key, Upload } from 'lucide-react';
import { SampleQRTokenItem } from './qrScannerHelpers';

interface QRUploadAndManualTabsProps {
  activeTab: 'camera' | 'manual' | 'upload';
  tokenInput: string;
  setTokenInput: (val: string) => void;
  handleVerify: (token: string) => void;
  handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  sampleTokens: SampleQRTokenItem[];
}

export const QRUploadAndManualTabs: React.FC<QRUploadAndManualTabsProps> = ({
  activeTab,
  tokenInput,
  setTokenInput,
  handleVerify,
  handleFileUpload,
  sampleTokens,
}) => {
  if (activeTab === 'upload') {
    return (
      <div className="space-y-4">
        <label className="border-2 border-dashed border-emerald-400 dark:border-emerald-600/60 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 transition-all group">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform mb-2">
            <Upload className="w-6 h-6" />
          </div>
          <h4 className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100">
            কিউআর কোডের ছবি নির্বাচন করুন বা ড্র্যাগ করুন
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            আইডি কার্ড, অ্যাডমিট কার্ড বা সার্টিফিকেটের স্ক্রিনশট বা ফটো (PNG, JPG)
          </p>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>
      </div>
    );
  }

  if (activeTab === 'manual') {
    return (
      <div className="space-y-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleVerify(tokenInput)}
              placeholder="কিউআর টোকেন (CDH-SIG:... বা সিরিয়াল) পেস্ট করুন..."
              className="w-full pl-9 pr-3 py-2 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <button
            onClick={() => handleVerify(tokenInput)}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 flex-shrink-0 cursor-pointer"
          >
            <Key className="w-3.5 h-3.5" />
            যাচাই করুন
          </button>
        </div>

        {/* Quick Demo Tokens & Tamper Lab */}
        <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              নিরাপত্তা টেস্টিং ল্যাব (নমুনা কিউআর):
            </span>
            <span className="text-[10px] text-slate-500">ক্লিক করলেই অটো-ভেরিফাই হবে</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {sampleTokens.map((s, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setTokenInput(s.token);
                  handleVerify(s.token);
                }}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors cursor-pointer ${
                  s.label.includes('নকল')
                    ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300'
                    : s.label.includes('খাঁটি')
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300 font-bold'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return null;
};
