import React from 'react';
import {
  User,
  Search,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { Institution, Student } from '../../../types';
import { EmployeeAvatar } from '../../common/EmployeeAvatar';
import { BanglaQRMerchantConfig } from './BanglaQRHeaderAndTenantBar';

interface BanglaQRCounterTabProps {
  studentSearch: string;
  setStudentSearch: (val: string) => void;
  filteredStudents: Student[];
  selectedStudent: Student | undefined;
  setSelectedStudentId: (id: string) => void;
  className: string;
  feeCategory: string;
  setFeeCategory: (val: string) => void;
  isMadrasa: boolean;
  selectedMonth: string;
  setSelectedMonth: (val: string) => void;
  dynamicFeeMonths: string[];
  customAmount: number;
  setCustomAmount: (amt: number) => void;
  trxIdInput: string;
  setTrxIdInput: (val: string) => void;
  canCollectPayment?: boolean;
  isProcessing: boolean;
  onConfirmPayment: () => void;
  targetInstitution: Institution;
  merchantConfig: BanglaQRMerchantConfig;
  dynamicQRUrl: string;
}

export const BanglaQRCounterTab: React.FC<BanglaQRCounterTabProps> = ({
  studentSearch,
  setStudentSearch,
  filteredStudents,
  selectedStudent,
  setSelectedStudentId,
  className,
  feeCategory,
  setFeeCategory,
  isMadrasa,
  selectedMonth,
  setSelectedMonth,
  dynamicFeeMonths,
  customAmount,
  setCustomAmount,
  trxIdInput,
  setTrxIdInput,
  canCollectPayment = true,
  isProcessing,
  onConfirmPayment,
  targetInstitution,
  merchantConfig,
  dynamicQRUrl,
}) => {
  const isTrxValid = /^[A-Za-z0-9_-]{4,40}$/.test(trxIdInput.trim());
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Form: Student Selection & Amount */}
      <div className="lg:col-span-7 space-y-5">
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <User className="w-5 h-5 text-emerald-600" />
              <span>শিক্ষার্থী নির্বাচন ও ফি নির্ধারণ</span>
            </h3>
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-full">
              ডাইনামিক কিউআর জেনারেশন
            </span>
          </div>

          {/* Student Search */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              শিক্ষার্থী খুঁজুন (নাম, রোল বা আইডি):
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="নাম, রোল ০১, অথবা মোবাইল দিয়ে ফিল্টার করুন..."
                className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
              />
            </div>
          </div>

          {/* Student Dropdown */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              শিক্ষার্থী তালিকা ({filteredStudents.length} জন):
            </label>
            <select
              value={selectedStudent?.id || ''}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-xs"
            >
              {filteredStudents.length === 0 ? (
                <option value="">কোনো শিক্ষার্থী পাওয়া যায়নি</option>
              ) : (
                filteredStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name_bn} • রোল: {s.roll_no} • আইডি: {s.student_id} • অভিভাবক: {s.father_name || s.guardian_mobile}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Selected Student Preview Card */}
          {selectedStudent && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-slate-900 dark:to-emerald-950/20 border border-emerald-200 dark:border-emerald-800 flex items-center gap-4">
              <EmployeeAvatar
                photoUrl={selectedStudent.photo_url}
                gender={selectedStudent.gender}
                name={selectedStudent.name_bn}
                className="w-14 h-14 rounded-2xl border-2 border-emerald-500 shadow-xs"
              />
              <div className="flex-1 truncate text-xs">
                <span className="font-mono text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-emerald-300">
                  {selectedStudent.student_id}
                </span>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-1 truncate">
                  {selectedStudent.name_bn}
                </h4>
                <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                  শ্রেণি: <strong>{className}</strong> • রোল: <strong>{selectedStudent.roll_no}</strong> • মোবাইল: <strong>{selectedStudent.guardian_mobile || selectedStudent.mobile}</strong>
                </p>
              </div>
            </div>
          )}

          {/* Month & Fee Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                ফি ক্যাটাগরি:
              </label>
              <select
                value={feeCategory}
                onChange={(e) => setFeeCategory(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-bold"
              >
                <option value="মাসিক বেতন ও টিউশন ফি">মাসিক বেতন ও টিউশন ফি</option>
                <option value="ভর্তি ও সেশন ফি">ভর্তি ও সেশন ফি</option>
                <option value="সাময়িক পরীক্ষা ফি">সাময়িক পরীক্ষা ফি</option>
                <option value={isMadrasa ? 'বোর্ডিং ও মেস চার্জ' : 'হোস্টেল ও ডাইনিং চার্জ'}>
                  {isMadrasa ? 'বোর্ডিং ও মেস চার্জ' : 'হোস্টেল ও ডাইনিং চার্জ'}
                </option>
                <option value={isMadrasa ? 'হিফজখানা তিলাওয়াত ফি' : 'ল্যাবরেটরি ও আইসিটি ফি'}>
                  {isMadrasa ? 'হিফজখানা তিলাওয়াত ফি' : 'ল্যাবরেটরি ও আইসিটি ফি'}
                </option>
                <option value="সনদ ও মার্কশীট ফি">সনদ ও মার্কশীট ফি</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                বেতনের মাস:
              </label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-bold"
              >
                {dynamicFeeMonths.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Amount Input & Presets */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              পরিশোধের অংক (টাকা):
            </label>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative flex-1">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-emerald-700 text-lg">৳</span>
                <input
                  type="number"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full pl-9 pr-4 py-2.5 text-lg font-black font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  min="1"
                  max="100000"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[500, 800, 1200, 2000, 3500].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCustomAmount(amt)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      customAmount === amt
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    ৳{amt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Counter TrxID Verification & Confirmation Action */}
          {canCollectPayment ? (
            <div className="pt-2 space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  ব্যাংক / ওয়ালেট ট্রানজ্যাকশন আইডি (TrxID) *
                </label>
                <input
                  type="text"
                  value={trxIdInput}
                  onChange={(e) => setTrxIdInput(e.target.value)}
                  placeholder="অভিভাবকের পেমেন্ট সফল হওয়ার পর প্রাপ্ত TrxID লিখুন (যেমন: BQR89X2K9)"
                  maxLength={40}
                  className="w-full px-3.5 py-2.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <p className="text-[11px] text-slate-500">
                  অভিভাবক কিউআর স্ক্যান করে পেমেন্ট সম্পন্ন করলে ব্যাংক/মোবাইল নোটিফিকেশনের TrxID মিলিয়ে এখানে লিখুন।
                </p>
              </div>
              <button
                type="button"
                onClick={onConfirmPayment}
                disabled={isProcessing || !selectedStudent || !customAmount || customAmount <= 0 || !isTrxValid}
                className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>পেমেন্ট প্রসেসিং হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-200" />
                    <span>TrxID যাচাই করে পেমেন্ট কনফার্ম ও রসিদ তৈরি করুন</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-800 dark:text-amber-200 text-center">
              শুধুমাত্র হিসাবরক্ষক বা প্রতিষ্ঠান প্রশাসক কাউন্টার পেমেন্ট কনফার্ম করতে পারবেন।
            </div>
          )}
        </div>
      </div>

      {/* Right Preview: Live Bangla QR Standee Card */}
      <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border-2 border-emerald-500 shadow-xl space-y-5 text-center relative overflow-hidden">
          {/* Top Bangladesh Bank Badge */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>বাংলাদেশ ব্যাংক অনুমোদিত</span>
            </div>
            <div className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold text-[10px]">
              জাতীয় স্ট্যান্ডার্ড
            </div>
          </div>

          {/* Official Bangla QR Logo Badge */}
          <div className="flex flex-col items-center">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-2xl bg-slate-900 text-white shadow-md">
              <div className="w-5 h-5 rounded-full bg-rose-600 flex items-center justify-center font-bold text-[10px] text-white">
                বাং
              </div>
              <span className="font-black text-sm tracking-wide text-emerald-400">
                বাংলা <span className="text-white">কিউআর</span>
              </span>
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-2">
              {targetInstitution.name_bn}
            </h3>
            <p className="text-[11px] text-slate-500">
              মার্চেন্ট আইডি: <span className="font-mono font-bold text-emerald-700">{merchantConfig.merchant_id}</span>
            </p>
          </div>

          {/* Live Scannable QR Code */}
          <div className="relative inline-block mx-auto p-4 bg-white rounded-2xl shadow-inner border-2 border-dashed border-emerald-400">
            {dynamicQRUrl ? (
              <img
                src={dynamicQRUrl}
                alt="Bangla QR"
                className="w-52 h-52 object-contain mx-auto"
              />
            ) : (
              <div className="w-52 h-52 flex items-center justify-center text-slate-400">
                <RefreshCw className="w-6 h-6 animate-spin" />
              </div>
            )}
            {/* Floating scan tag */}
            <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 bg-emerald-800 text-white text-[10px] font-black px-3 py-0.5 rounded-full shadow-md whitespace-nowrap">
              ৳{customAmount} ফিক্সড কিউআর
            </div>
          </div>

          {/* Instructions */}
          <div className="space-y-1.5 text-xs">
            <p className="font-bold text-slate-800 dark:text-slate-100">
              যেকোনো অ্যাপ দিয়ে স্ক্যান করে ফি পরিশোধ করুন
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              বিকাশ, নগদ, রকেট, উপায়, সেলফিন (ইসলামী ব্যাংক) ও সকল ব্যাংকিং অ্যাপ সমর্থিত
            </p>
          </div>

          {/* Supported Wallets Row & Simulation */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-2">
            <div className="grid grid-cols-4 gap-2 text-[10px] font-bold text-slate-700 dark:text-slate-300">
              <div className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 border border-rose-200">
                bKash
              </div>
              <div className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 border border-amber-200">
                নগদ
              </div>
              <div className="p-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-700 border border-purple-200">
                রকেট
              </div>
              <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 border border-blue-200">
                Cellfin
              </div>
            </div>

            <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
              স্ক্যান ও পেমেন্ট সম্পন্ন হলে বাম পাশের ঘরে TrxID লিখে রশিদ ইস্যু করুন।
            </p>
          </div>
        </div>

        {/* Quick Helper Banner */}
        <div className="bg-emerald-50 dark:bg-emerald-950/40 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-300 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">সরাসরি অ্যাকাউন্টে জমা:</span>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
              বাংলা কিউআরে পেমেন্ট করার সাথে সাথে প্রতিষ্ঠানের {merchantConfig.acquiring_bank} অ্যাকাউন্টে ফি সরাসরি জমা হয়।
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
