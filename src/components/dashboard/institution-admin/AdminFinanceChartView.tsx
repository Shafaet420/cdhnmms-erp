import React from 'react';
import { ArrowRight } from 'lucide-react';
import { MonthlyFinancePoint } from './institutionAdminHelpers';

interface AdminFinanceChartViewProps {
  monthlyFinanceSeries: MonthlyFinancePoint[];
  maxMonthlyVal: number;
  financeChartMode: 'area' | 'bar';
  onChangeMode: (mode: 'area' | 'bar') => void;
  onNavigateAccounting: () => void;
}

export const AdminFinanceChartView: React.FC<AdminFinanceChartViewProps> = ({
  monthlyFinanceSeries,
  maxMonthlyVal,
  financeChartMode,
  onChangeMode,
  onNavigateAccounting,
}) => {
  const chartW = 600;
  const chartH = 140;
  const padX = 36;
  const padY = 16;
  const usableW = chartW - padX * 2;
  const usableH = chartH - padY * 2;

  const getPts = (key: 'income' | 'expense' | 'due') =>
    monthlyFinanceSeries.map((d, i) => {
      const x = padX + (i / Math.max(1, monthlyFinanceSeries.length - 1)) * usableW;
      const y = padY + usableH - (d[key] / maxMonthlyVal) * usableH;
      return { x, y, val: d[key], label: d.label, short: d.key };
    });

  const incPts = getPts('income');
  const expPts = getPts('expense');
  const duePts = getPts('due');

  const toLine = (pts: { x: number; y: number }[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const toArea = (pts: { x: number; y: number }[]) =>
    `${toLine(pts)} L ${pts[pts.length - 1].x.toFixed(1)} ${(padY + usableH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padY + usableH).toFixed(1)} Z`;

  return (
    <div className="pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
            <span className="w-3 h-3 rounded-sm bg-emerald-600 inline-block"></span>
            <span>আদায়কৃত ফি ও আয়</span>
          </span>
          <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
            <span className="w-3 h-3 rounded-sm bg-amber-500/80 inline-block"></span>
            <span>প্রাতিষ্ঠানিক ব্যয় ও ভাউচার</span>
          </span>
          <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
            <span className="w-3 h-3 rounded-sm bg-rose-500/80 inline-block"></span>
            <span>চলতি বকেয়া (Due)</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => onChangeMode('area')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                financeChartMode === 'area'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              এরিয়া চার্ট (Area)
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('bar')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                financeChartMode === 'bar'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              বার চার্ট (Bar)
            </button>
          </div>

          <button
            type="button"
            onClick={onNavigateAccounting}
            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>পূর্ণাঙ্গ লেজার ও ক্যাশবুক দেখুন</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {financeChartMode === 'area' ? (
        <div className="relative bg-slate-50/60 dark:bg-slate-800/30 rounded-xl border border-slate-100 dark:border-slate-800/80 p-3 sm:p-4">
          <div className="space-y-2">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-40 overflow-visible">
              <defs>
                <linearGradient id="incAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#059669" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#059669" stopOpacity="0.02" />
                </linearGradient>
                <linearGradient id="expAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="dueAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal Guide Lines */}
              {[0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                const yPos = padY + usableH * ratio;
                return (
                  <line
                    key={idx}
                    x1={padX}
                    y1={yPos}
                    x2={chartW - padX}
                    y2={yPos}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-700/60"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Area Fills */}
              <path d={toArea(incPts)} fill="url(#incAreaGrad)" />
              <path d={toArea(expPts)} fill="url(#expAreaGrad)" />
              <path d={toArea(duePts)} fill="url(#dueAreaGrad)" />

              {/* Stroke Lines */}
              <path d={toLine(incPts)} fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" />
              <path d={toLine(expPts)} fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" />
              <path d={toLine(duePts)} fill="none" stroke="#f43f5e" strokeWidth="2" strokeDasharray="4 3" strokeLinecap="round" />

              {/* Interactive Data Points */}
              {incPts.map((p, idx) => (
                <g key={`pt-${idx}`}>
                  <circle cx={p.x} cy={p.y} r="4" className="fill-emerald-600 stroke-white dark:stroke-slate-900" strokeWidth="1.5">
                    <title>{`${p.label} আয়: ৳${p.val.toLocaleString('en-IN')}`}</title>
                  </circle>
                  <circle cx={expPts[idx].x} cy={expPts[idx].y} r="3.5" className="fill-amber-500 stroke-white dark:stroke-slate-900" strokeWidth="1.5">
                    <title>{`${expPts[idx].label} ব্যয়: ৳${expPts[idx].val.toLocaleString('en-IN')}`}</title>
                  </circle>
                  <circle cx={duePts[idx].x} cy={duePts[idx].y} r="3.5" className="fill-rose-500 stroke-white dark:stroke-slate-900" strokeWidth="1.5">
                    <title>{`${duePts[idx].label} বকেয়া: ৳${duePts[idx].val.toLocaleString('en-IN')}`}</title>
                  </circle>
                </g>
              ))}
            </svg>

            <div className="grid grid-cols-6 gap-2 text-center pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
              {monthlyFinanceSeries.map((item) => (
                <div key={`lbl-${item.key}`} className="flex flex-col items-center">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">{item.key}</span>
                  <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                    ৳{(item.income / 1000).toFixed(1)}k
                  </span>
                  <span className="text-[9px] font-mono text-rose-600 dark:text-rose-400">
                    বকেয়া: ৳{(item.due / 1000).toFixed(1)}k
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-44 pt-4 px-2 bg-slate-50/60 dark:bg-slate-800/30 rounded-xl border border-slate-100 dark:border-slate-800/80">
          {monthlyFinanceSeries.map((item) => {
            const incHeight = Math.max(14, Math.round((item.income / maxMonthlyVal) * 120));
            const expHeight = Math.max(10, Math.round((item.expense / maxMonthlyVal) * 120));
            const dueHeight = Math.max(8, Math.round((item.due / maxMonthlyVal) * 120));
            return (
              <div key={item.key} className="flex flex-col items-center gap-2 group">
                <div className="flex items-end justify-center gap-1 sm:gap-1.5 w-full h-32">
                  <div className="flex flex-col items-center">
                    <span className="text-[9px] font-mono text-emerald-700 dark:text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity tabular-nums mb-0.5">
                      ৳{(item.income / 1000).toFixed(1)}k
                    </span>
                    <div
                      style={{ height: `${incHeight}px` }}
                      className="w-2.5 sm:w-4 rounded-t-md bg-emerald-600 dark:bg-emerald-500 group-hover:bg-emerald-500 transition-all"
                      title={`${item.label} আয়: ৳${item.income.toLocaleString('en-IN')}`}
                    />
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-[9px] font-mono text-amber-600 dark:text-amber-400 opacity-0 group-hover:opacity-100 transition-opacity tabular-nums mb-0.5">
                      ৳{(item.expense / 1000).toFixed(1)}k
                    </span>
                    <div
                      style={{ height: `${expHeight}px` }}
                      className="w-2.5 sm:w-4 rounded-t-md bg-amber-500/80 dark:bg-amber-500/70 group-hover:bg-amber-400 transition-all"
                      title={`${item.label} ব্যয়: ৳${item.expense.toLocaleString('en-IN')}`}
                    />
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-[9px] font-mono text-rose-600 dark:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity tabular-nums mb-0.5">
                      ৳{(item.due / 1000).toFixed(1)}k
                    </span>
                    <div
                      style={{ height: `${dueHeight}px` }}
                      className="w-2.5 sm:w-4 rounded-t-md bg-rose-500/80 dark:bg-rose-500/70 group-hover:bg-rose-400 transition-all"
                      title={`${item.label} বকেয়া: ৳${item.due.toLocaleString('en-IN')}`}
                    />
                  </div>
                </div>
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 pb-2">
                  {item.key}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
