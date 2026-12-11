import React from 'react';
import { TrendingUp, ArrowRight } from 'lucide-react';
import { ClassBreakdownItem, MonthlyFinancePoint } from './institutionAdminHelpers';
import { AdminFinanceChartView } from './AdminFinanceChartView';

interface AdminAnalyticsSectionProps {
  analyticsTab: 'finance' | 'classes' | 'heatmap';
  onChangeAnalyticsTab: (tab: 'finance' | 'classes' | 'heatmap') => void;
  financeChartMode: 'area' | 'bar';
  onChangeFinanceChartMode: (mode: 'area' | 'bar') => void;
  monthlyFinanceSeries: MonthlyFinancePoint[];
  maxMonthlyVal: number;
  classBreakdown: ClassBreakdownItem[];
  classesCount: number;
  onNavigate: (view: string) => void;
}

export const AdminAnalyticsSection: React.FC<AdminAnalyticsSectionProps> = ({
  analyticsTab,
  onChangeAnalyticsTab,
  financeChartMode,
  onChangeFinanceChartMode,
  monthlyFinanceSeries,
  maxMonthlyVal,
  classBreakdown,
  classesCount,
  onNavigate,
}) => {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>আর্থিক প্রবাহ ও শ্রেণিভিত্তিক শিক্ষার্থী বিশ্লেষণ</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            চলতি শিক্ষাবর্ষের মাসিক ফি আদায় বনাম ব্যয় এবং শ্রেণিভিত্তিক আসন পূর্ণতার চিত্র
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => onChangeAnalyticsTab('finance')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              analyticsTab === 'finance'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            আয়-ব্যয় ও বকেয়া (৬ মাস)
          </button>
          <button
            type="button"
            onClick={() => onChangeAnalyticsTab('heatmap')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              analyticsTab === 'heatmap'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            উপস্থিতি হিটম্যাপ
          </button>
          <button
            type="button"
            onClick={() => onChangeAnalyticsTab('classes')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              analyticsTab === 'classes'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            শ্রেণিভিত্তিক আসন ({classesCount})
          </button>
        </div>
      </div>

      {analyticsTab === 'finance' ? (
        <AdminFinanceChartView
          monthlyFinanceSeries={monthlyFinanceSeries}
          maxMonthlyVal={maxMonthlyVal}
          financeChartMode={financeChartMode}
          onChangeMode={onChangeFinanceChartMode}
          onNavigateAccounting={() => onNavigate('accounting')}
        />
      ) : analyticsTab === 'heatmap' ? (
        <div className="pt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                <span>৮৫%+ (সন্তোষজনক উপস্থিতি)</span>
              </span>
              <span className="flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span>
                <span>৭০%–৮৪% (মধ্যম উপস্থিতি)</span>
              </span>
              <span className="flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-400">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span>
                <span>৭০% এর নিচে (মনোযোগ প্রয়োজন)</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>হাজিরা রেজিস্টার খুলুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {classBreakdown.map((cls) => {
              const isHigh = cls.attRate >= 85;
              const isMid = cls.attRate >= 70 && cls.attRate < 85;
              const toneClasses = isHigh
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70 hover:border-emerald-400'
                : isMid
                ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70 hover:border-amber-400'
                : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70 hover:border-rose-400';
              const badgeClasses = isHigh
                ? 'bg-emerald-600 text-white'
                : isMid
                ? 'bg-amber-500 text-white'
                : 'bg-rose-600 text-white';
              const barClasses = isHigh
                ? 'bg-emerald-600'
                : isMid
                ? 'bg-amber-500'
                : 'bg-rose-600';

              return (
                <div
                  key={`heat-${cls.id}`}
                  onClick={() => onNavigate('attendance')}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer ${toneClasses}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {cls.name}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold tabular-nums ${badgeClasses}`}>
                      {cls.attRate}% উপস্থিত
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white/80 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barClasses}`}
                      style={{ width: `${Math.max(8, cls.attRate)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 mt-2 tabular-nums">
                    <span>উপস্থিত: <strong className="text-emerald-700 dark:text-emerald-400">{cls.presentCount} জন</strong></span>
                    <span>অনুপস্থিত: <strong className="text-rose-600 dark:text-rose-400">{cls.absentCount} জন</strong></span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {classBreakdown.map((cls) => (
            <div
              key={cls.id}
              onClick={() => onNavigate('students')}
              className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 hover:border-emerald-400 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                <span className="truncate">{cls.name}</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {cls.count}/{cls.capacity} জন
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${Math.max(8, cls.fillPercent)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1.5 tabular-nums">
                <span>আসন পূর্ণতা: {cls.fillPercent}%</span>
                <span>শূন্য আসন: {Math.max(0, cls.capacity - cls.count)} টি</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
