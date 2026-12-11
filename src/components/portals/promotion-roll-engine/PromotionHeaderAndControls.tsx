import React from 'react';
import {
  CheckCircle2,
  Download,
  GraduationCap,
  Lock,
  Printer,
  Search,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { printElement } from '../../../utils/printUtils';
import { PromotionMetrics } from './promotionEngineHelpers';

interface PromotionHeaderAndControlsProps {
  institutionNameBn?: string;
  currentMode: string;
  currentSession: string;
  targetSession: string;
  setTargetSession: (val: string) => void;
  classes: any[];
  departments: any[];
  selectedClassId: string;
  onSelectSourceClass: (id: string) => void;
  selectedTargetClassId: string;
  defaultTargetClassId?: string;
  onSelectDefaultTargetClass: (id: string) => void;
  minGpaPass: number;
  setMinGpaPass: (val: number) => void;
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  metrics: PromotionMetrics;
  hasEvaluatedStudents: boolean;
  canExecutePromotion?: boolean;
  hasDuplicateRolls?: boolean;
  onOpenSettings: () => void;
  onOpenConfirmModal: () => void;
  onExportCSV: () => void;
  onExportPDF: () => void;
}

export const PromotionHeaderAndControls: React.FC<PromotionHeaderAndControlsProps> = ({
  institutionNameBn,
  currentMode,
  currentSession,
  targetSession,
  setTargetSession,
  classes,
  departments,
  selectedClassId,
  onSelectSourceClass,
  selectedTargetClassId,
  defaultTargetClassId,
  onSelectDefaultTargetClass,
  minGpaPass,
  setMinGpaPass,
  searchQuery,
  setSearchQuery,
  metrics,
  hasEvaluatedStudents,
  canExecutePromotion = true,
  hasDuplicateRolls = false,
  onOpenSettings,
  onOpenConfirmModal,
  onExportCSV,
  onExportPDF,
}) => {
  return (
    <>
      {/* 1. TOP BANNER: ACTIVE SEMESTER MODE & CALCULATION ENGINE RULES */}
      <div className="p-5 bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white rounded-3xl shadow-lg border border-purple-800/60 relative overflow-hidden">
        <div className="absolute -right-8 -bottom-10 opacity-10 pointer-events-none">
          <GraduationCap className="w-64 h-64 text-white" />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-400/30">
                <GraduationCap className="w-5 h-5 text-amber-300" />
              </span>
              <span className="text-xs uppercase font-extrabold tracking-wider text-purple-200">
                পরীক্ষা ও ফলাফল প্রমোশন অটোমেশন ইঞ্জিন
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2 flex-wrap">
              <span>শিক্ষার্থী প্রমোশন ও মেধা অনুসারে নতুন রোল নম্বর জেনারেশন</span>
            </h2>

            {/* Mode Specific Explanation Banner */}
            <div className="mt-3 p-3.5 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15 text-xs leading-relaxed space-y-1">
              <div className="flex items-center gap-2 font-bold text-amber-300 text-sm">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>
                  {currentMode === '4-semester'
                    ? '৪ সেমিস্টার সমন্বিত মূল্যায়ন মোড সক্রিয়'
                    : currentMode === '2-semester'
                    ? '২ সেমিস্টার মোড (ফাইনাল পরীক্ষা ভিত্তিক) সক্রিয়'
                    : '৩ সেমিস্টার মোড (ফাইনাল পরীক্ষা ভিত্তিক) সক্রিয়'}
                </span>
              </div>
              <p className="text-purple-100 font-medium">
                {currentMode === '4-semester' ? (
                  <>
                    <strong className="text-amber-200">মূল্যায়ন সূত্র:</strong> ৪টি সেমিস্টারের (১ম সেমিস্টার, ২য়
                    সেমিস্টার, ৩য় সেমিস্টার ও ৪র্থ সেমিস্টার) সকল পরীক্ষার প্রাপ্ত নম্বর
                    <strong> যোগ করে সর্বমোট নম্বর ও গড় জিপিএ</strong>-এর ভিত্তিতে মেধাক্রম ও পরবর্তী শিক্ষাবর্ষের নতুন
                    ক্লাস রোল নম্বর নির্ধারণ করা হচ্ছে।
                  </>
                ) : (
                  <>
                    <strong className="text-amber-200">মূল্যায়ন সূত্র:</strong> নীতি অনুযায়ী
                    <strong> শুধুমাত্র চূড়ান্ত / বার্ষিক (Final/Annual) পরীক্ষার নম্বরের ভিত্তিতে</strong> প্রমোশন ও ক্লাস
                    রোল নম্বর নির্ধারণ করা হচ্ছে। ১ম ও ২য় সেমিস্টারের নম্বর প্রমোশন বা রোলে যোগ করা হয়নি।
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Integrated Institution Settings Indicator & Direct Navigation */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-3">
            <div className="flex flex-wrap items-center gap-2 p-2 px-3.5 bg-black/40 backdrop-blur-md rounded-2xl border border-white/20 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                <span className="text-purple-200 text-xs font-medium">সেটিংস ও হোয়াইট-লেবেল ইঞ্জিন হতে নির্ধারিত:</span>
                <span className="font-extrabold text-white px-2.5 py-0.5 rounded-lg bg-white/20 border border-white/30 text-xs">
                  {currentMode === '4-semester'
                    ? '৪ সেমিস্টার মোড'
                    : currentMode === '3-semester'
                    ? '৩ সেমিস্টার মোড'
                    : '২ সেমিস্টার মোড'}
                </span>
                <span className="text-[10px] text-purple-200/90 font-medium bg-black/30 px-2 py-0.5 rounded-md flex items-center gap-1 border border-white/10">
                  <Lock className="w-2.5 h-2.5 text-amber-300" />
                  <span>লকড (শুধুমাত্র সেটিংস হতে পরিবর্তনযোগ্য)</span>
                </span>
              </div>

              <button
                type="button"
                onClick={onOpenSettings}
                className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-amber-300 hover:text-amber-200 font-semibold rounded-lg text-[11px] flex items-center gap-1.5 border border-white/20 transition-all cursor-pointer"
                title="সেটিংস পরিবর্তন করতে 'সেটিংস ও হোয়াইট-লেবেল ইঞ্জিন'-এ যান"
              >
                <Sliders className="w-3.5 h-3.5 text-amber-300" />
                <span>সেটিংস ও হোয়াইট-লেবেল ইঞ্জিনে যান</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {canExecutePromotion ? (
                <button
                  type="button"
                  onClick={onOpenConfirmModal}
                  disabled={!hasEvaluatedStudents || hasDuplicateRolls}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-black flex items-center gap-2 shadow-lg shadow-emerald-950/40 transition-all cursor-pointer"
                  title={hasDuplicateRolls ? 'ডুপ্লিকেট রোল সংশোধন করুন' : 'প্রমোশন কার্যকর করুন'}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>প্রমোশন কার্যকর ও রোল অনুমোদন</span>
                </button>
              ) : (
                <span className="px-3.5 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold">
                  চূড়ান্ত অনুমোদন কেবল অধ্যক্ষ / অ্যাডমিন করতে পারবেন
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. TRANSITION SETUP BAR */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 text-xs">
          {/* Current Class */}
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-bold mb-1">
              বর্তমান শ্রেণি নির্বাচন *
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => onSelectSourceClass(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold text-slate-900 dark:text-white"
            >
              {classes.map((c) => {
                const dept = departments.find((d) => d.id === c.department);
                return (
                  <option key={c.id} value={c.id}>
                    {c.name_bn || c.name} {dept ? `(${dept.name_bn})` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Current Session */}
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-bold mb-1">বর্তমান শিক্ষাবর্ষ</label>
            <div className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 font-mono font-bold text-slate-800 dark:text-slate-200">
              {currentSession} সেশন
            </div>
          </div>

          {/* Target Session */}
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-bold mb-1">
              পরবর্তী শিক্ষাবর্ষ (টার্গেট) *
            </label>
            <select
              value={targetSession}
              onChange={(e) => setTargetSession(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono font-bold text-slate-900 dark:text-white"
            >
              {(() => {
                const parsedBase = parseInt(
                  String(currentSession).replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))),
                  10
                );
                const baseYr = !isNaN(parsedBase) && parsedBase > 2000 ? parsedBase : new Date().getFullYear();
                const toBn = (n: number) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
                return [baseYr + 1, baseYr, baseYr + 2].map((yr) => (
                  <option key={yr} value={String(yr)}>
                    {toBn(yr)} শিক্ষাবর্ষ
                  </option>
                ));
              })()}
            </select>
          </div>

          {/* Target Class Default */}
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-bold mb-1 flex items-center justify-between">
              <span>উত্তীর্ণ হলে ডিফল্ট পরবর্তী শ্রেণি</span>
              <span className="text-[10px] text-emerald-600 font-bold">অটো নির্বাচিত</span>
            </label>
            <select
              value={selectedTargetClassId || defaultTargetClassId || ''}
              onChange={(e) => onSelectDefaultTargetClass(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/20 font-bold text-emerald-900 dark:text-emerald-300"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name_bn || c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Pass Threshold GPA */}
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-bold mb-1">উত্তীর্ণের ন্যূনতম জিপিএ</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="0.1"
                min="1.0"
                max="5.0"
                value={minGpaPass}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setMinGpaPass(Number.isFinite(val) ? Math.max(1, Math.min(5, val)) : 1);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono font-bold text-center"
              />
              <span className="text-slate-400 text-xs font-semibold whitespace-nowrap">বা তদূর্ধ্ব</span>
            </div>
          </div>
        </div>

        {/* Search & Export Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-700">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="শিক্ষার্থী নাম, আইডি বা রোল খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onExportCSV}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV এক্সপোর্ট</span>
            </button>

            <button
              type="button"
              onClick={onExportPDF}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF এক্সপোর্ট</span>
            </button>

            <button
              type="button"
              onClick={() =>
                printElement(
                  document.getElementById('promotion-register-print-area'),
                  `প্রমোশন রেজিস্টার - ${institutionNameBn}`
                )
              }
              className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer no-print"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>রেজিস্টার প্রিন্ট</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. METRIC SUMMARY CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
          <span className="text-[11px] font-bold text-slate-400 block mb-1">মোট শিক্ষার্থী</span>
          <span className="text-xl font-black font-mono text-slate-900 dark:text-white">{metrics.total} জন</span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/20">
          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 block mb-1">
            উত্তীর্ণ ও প্রমোশন যোগ্য
          </span>
          <span className="text-xl font-black font-mono text-emerald-700 dark:text-emerald-400">
            {metrics.promotedCount} জন
          </span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-rose-200 dark:border-rose-800/50 bg-rose-50/20">
          <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 block mb-1">
            অনুত্তীর্ণ / একই ক্লাসে বহাল
          </span>
          <span className="text-xl font-black font-mono text-rose-700 dark:text-rose-400">
            {metrics.retainedCount} জন
          </span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
          <span className="text-[11px] font-bold text-slate-400 block mb-1">
            {currentMode === '4-semester' ? 'সর্বোচ্চ মোট (৪ সেমিস্টার)' : 'সর্বোচ্চ ফাইনাল নম্বর'}
          </span>
          <span className="text-xl font-black font-mono text-purple-700 dark:text-purple-400">
            {metrics.highestMarks}
          </span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
          <span className="text-[11px] font-bold text-slate-400 block mb-1">গড় অর্জিত জিপিএ</span>
          <span className="text-xl font-black font-mono text-indigo-700 dark:text-indigo-400">
            {metrics.avgGpa} / ৫.০০
          </span>
        </div>
      </div>
    </>
  );
};
