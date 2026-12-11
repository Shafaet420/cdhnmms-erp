import React from 'react';
import { useERP } from '../../context/ERPContext';
import { ShieldAlert, AlertTriangle, MonitorX, LogIn } from 'lucide-react';

export const ConcurrentSessionModal: React.FC = () => {
  const { isConcurrentSessionModalOpen, dismissConcurrentSessionModal } = useERP();

  if (!isConcurrentSessionModalOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border-2 border-rose-300 max-w-md w-full overflow-hidden text-slate-800">
        {/* Header */}
        <div className="bg-gradient-to-r from-rose-600 to-red-700 px-6 py-5 text-white flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center flex-shrink-0 animate-pulse">
            <ShieldAlert className="w-7 h-7 text-white" />
          </div>
          <div>
            <h3 className="text-lg font-bold">একযোগে বহু-ডিভাইস লগইন শনাক্ত</h3>
            <p className="text-xs text-rose-100 font-medium">Concurrent Device Session Control</p>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 text-center space-y-4">
          <div className="w-20 h-20 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-600">
            <MonitorX className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <h4 className="text-base font-bold text-slate-900">
              আপনার অ্যাকাউন্টে অন্য একটি ডিভাইস থেকে লগইন করা হয়েছে!
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              সিস্টেম নিরাপত্তার নীতি অনুসারে একই অ্যাডমিন বা স্টাফ অ্যাকাউন্ট একযোগে একাধিক ব্রাউজার বা বিভিন্ন স্থান থেকে ব্যবহার করা নিষিদ্ধ।
            </p>
            <div className="bg-rose-50 rounded-xl p-3 border border-rose-200 text-left text-xs text-rose-800 flex items-start gap-2 mt-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>
                অননুমোদিত অ্যাক্সেস বা তথ্য ফাঁস প্রতিরোধে আপনার পূর্ববর্তী এই সেশনটি বন্ধ করে দেওয়া হয়েছে। যদি আপনি নিজেই অন্য ডিভাইসে না থাকেন, তবে দ্রুত পাসওয়ার্ড পরিবর্তন করুন।
              </span>
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={dismissConcurrentSessionModal}
              className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4 text-emerald-400" />
              ঠিক আছে, বুঝেছি
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
