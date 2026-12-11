import React from 'react';
import { Bus, CheckCircle2, CreditCard, Fingerprint } from 'lucide-react';
import { GatewayConfigState, HostelRoom, TransportRoute } from './futureModulesHelpers';

export const FutureTransportTab: React.FC<{
  routes: TransportRoute[];
  onSelectRoute: (rt: TransportRoute) => void;
}> = ({ routes, onSelectRoute }) => (
  <div className="space-y-4">
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {routes.map((rt) => (
        <div key={rt.id} className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold">
                <Bus className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                  {rt.routeTitle}
                </h4>
                <p className="text-[11px] text-slate-500 font-mono">গাড়ি নং: {rt.vehicleNo}</p>
              </div>
            </div>
            <span className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 rounded-lg text-xs font-bold">
              ৳{rt.monthlyFare}/মাসিক
            </span>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>চালক: {rt.driverName}</span>
              <span className="font-mono text-emerald-600">{rt.driverPhone}</span>
            </div>
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>বরাদ্দকৃত শিক্ষার্থী:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {rt.totalStudents} / {rt.capacity} জন
              </span>
            </div>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl">
            <span className="text-[11px] text-slate-400 font-semibold block mb-1">স্টপেজ ও পিকআপ পয়েন্ট:</span>
            <div className="flex flex-wrap gap-1.5">
              {rt.pickupPoints.map((p, idx) => (
                <span key={idx} className="px-2 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 text-[10px] text-slate-700 dark:text-slate-300 font-medium">
                  {p}
                </span>
              ))}
            </div>
          </div>

          <button
            disabled={rt.totalStudents >= rt.capacity}
            onClick={() => onSelectRoute(rt)}
            className="w-full py-2 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:text-slate-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer disabled:cursor-not-allowed shadow-xs"
          >
            {rt.totalStudents >= rt.capacity ? 'আসন পূর্ণ (সিট খালি নেই)' : 'নতুন শিক্ষার্থী বরাদ্দ করুন'}
          </button>
        </div>
      ))}
    </div>
  </div>
);

export const FutureHostelTab: React.FC<{
  rooms: HostelRoom[];
  onSelectRoom: (rm: HostelRoom) => void;
}> = ({ rooms, onSelectRoom }) => (
  <div className="space-y-4">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {rooms.map((rm) => (
        <div key={rm.id} className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400">
              কক্ষ নং {rm.roomNo} ({rm.floor})
            </span>
            <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 rounded text-[10px] font-bold">
              ৳{rm.monthlyCharge}/মাস
            </span>
          </div>

          <h4 className="font-bold text-slate-900 dark:text-white text-xs">
            {rm.buildingName}
          </h4>

          <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex justify-between">
              <span>সিট খালি:</span>
              <span className="font-bold text-emerald-600">
                {rm.capacity - rm.allottedStudents} টি (মোট {rm.capacity} টি)
              </span>
            </div>
            <div className="flex justify-between">
              <span>তত্ত্বাবধায়ক:</span>
              <span>{rm.supervisor}</span>
            </div>
          </div>

          <button
            disabled={rm.allottedStudents >= rm.capacity}
            onClick={() => onSelectRoom(rm)}
            className="w-full py-2 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:text-slate-500 text-white rounded-xl text-xs font-bold transition-all mt-2 cursor-pointer disabled:cursor-not-allowed shadow-xs"
          >
            {rm.allottedStudents >= rm.capacity ? 'কক্ষ পূর্ণ (সিট খালি নেই)' : 'সিট বুকিং / বরাদ্দ করুন'}
          </button>
        </div>
      ))}
    </div>
  </div>
);

export const FutureGatewaysTab: React.FC<{
  gateways: GatewayConfigState;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}> = ({ gateways, showToast }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
    {/* Biometric & Attendance Hardware */}
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-bold">
          <Fingerprint className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-bold text-slate-900 dark:text-white text-sm">
            বায়োমেট্রিক ও আরএফআইডি ডিভাইস কনফিগারেশন
          </h3>
          <p className="text-[11px] text-slate-500">ZKTeco ও ফিঙ্গারপ্রিন্ট অটোমেটিক সিঙ্ক</p>
        </div>
      </div>

      <div className="space-y-3 text-xs">
        <div>
          <label className="block text-slate-500 mb-1">ডিভাইস মডেল</label>
          <input
            type="text"
            value={gateways.biometricModel}
            readOnly
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono"
          />
        </div>
        <div>
          <label className="block text-slate-500 mb-1">ডিভাইস আইপি অ্যাড্রেস</label>
          <input
            type="text"
            value={gateways.biometricIP}
            readOnly
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono"
          />
        </div>
        <div className="flex items-center justify-between p-3 bg-emerald-50 dark:bg-emerald-950/60 rounded-xl">
          <span className="font-semibold text-emerald-800 dark:text-emerald-300">ডিভাইস কানেকশন স্ট্যাটাস:</span>
          <span className="flex items-center gap-1 text-emerald-700 font-bold">
            <CheckCircle2 className="w-4 h-4" /> অনলাইন ও সিঙ্ক সক্রিয়
          </span>
        </div>
      </div>

      <button
        onClick={() => showToast('বায়োমেট্রিক পাঞ্চ ডাটা সফলভাবে ডাউনলোড ও সিঙ্ক হয়েছে।', 'success')}
        className="w-full py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
      >
        আজকের হাজিরা ডাটা সিঙ্ক করুন
      </button>
    </div>

    {/* Payment Gateways (bKash, Nagad, Rocket) */}
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center font-bold">
          <CreditCard className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-bold text-slate-900 dark:text-white text-sm">
            অনলাইন মোবাইল ফিন্যান্সিয়াল গেটওয়ে (MFS)
          </h3>
          <p className="text-[11px] text-slate-500">বিকাশ, নগদ, রকেট ও কার্ড পেমেন্ট সেটিংস</p>
        </div>
      </div>

      <div className="space-y-3 text-xs">
        <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl flex items-center justify-between">
          <div>
            <div className="font-bold text-slate-900 dark:text-white">বিকাশ পেমেন্ট গেটওয়ে (bKash PGW)</div>
            <div className="text-[11px] text-slate-500 font-mono">মার্চেন্ট: {gateways.bkashMerchant}</div>
          </div>
          <span
            className={`px-2 py-0.5 text-[10px] font-bold rounded ${
              gateways.bkashStatus
                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
            }`}
          >
            {gateways.bkashStatus ? 'সক্রিয় (Active)' : 'নিষ্ক্রিয়'}
          </span>
        </div>

        <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl flex items-center justify-between">
          <div>
            <div className="font-bold text-slate-900 dark:text-white">নগদ ইসলামিক গেটওয়ে (Nagad MFS)</div>
            <div className="text-[11px] text-slate-500 font-mono">মার্চেন্ট: {gateways.nagadMerchant}</div>
          </div>
          <span
            className={`px-2 py-0.5 text-[10px] font-bold rounded ${
              gateways.nagadStatus
                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
            }`}
          >
            {gateways.nagadStatus ? 'সক্রিয় (Active)' : 'নিষ্ক্রিয়'}
          </span>
        </div>

        <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl flex items-center justify-between">
          <div>
            <div className="font-bold text-slate-900 dark:text-white">রকেট / ডিবিবিএল (Rocket PGW)</div>
            <div className="text-[11px] text-slate-500 font-mono">মার্চেন্ট: {gateways.rocketMerchant}</div>
          </div>
          <span
            className={`px-2 py-0.5 text-[10px] font-bold rounded ${
              gateways.rocketStatus
                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
            }`}
          >
            {gateways.rocketStatus ? 'সক্রিয় (Active)' : 'প্রস্তুত'}
          </span>
        </div>
      </div>

      <button
        onClick={() => showToast('গেটওয়ে টেস্ট ট্রানজেকশন সফল হয়েছে।', 'success')}
        className="w-full py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
      >
        টেস্ট পেমেন্ট যাচাই করুন (Test Ping)
      </button>
    </div>
  </div>
);
