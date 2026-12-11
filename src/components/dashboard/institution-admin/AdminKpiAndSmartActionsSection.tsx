import React from 'react';
import {
  TrendingUp,
  ChevronRight,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react';

export interface StatCardItem {
  title: string;
  value: string | number;
  subtitle: string;
  meta: string;
  icon: React.ComponentType<{ className?: string }>;
  borderHover: string;
  iconBg: string;
  view: string;
}

export interface ActionableTaskItem {
  id: string;
  title: string;
  desc: string;
  urgent: boolean;
  cta: string;
  view: string;
}

interface AdminKpiAndSmartActionsSectionProps {
  statCards: StatCardItem[];
  actionableTasks: ActionableTaskItem[];
  onNavigate: (view: string) => void;
}

export const AdminKpiAndSmartActionsSection: React.FC<AdminKpiAndSmartActionsSectionProps> = ({
  statCards,
  actionableTasks,
  onNavigate,
}) => {
  return (
    <>
      {/* 1. OPERATIONAL SUMMARY STAT CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div
              key={idx}
              onClick={() => onNavigate(stat.view)}
              className={`bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 ${stat.borderHover} transition-all shadow-xs cursor-pointer group hover:-translate-y-0.5`}
            >
              <div className="flex items-center justify-between">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${stat.iconBg} transition-transform group-hover:scale-105`}>
                  <Icon className="w-5 h-5" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />
              </div>

              <div className="mt-4">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {stat.title}
                </div>
                <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5">
                  {stat.value}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 flex items-center gap-1.5 font-medium">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{stat.subtitle}</span>
                </div>
                <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800/80 tabular-nums">
                  {stat.meta}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 1.5 SMART ACTION CENTER (TODAY'S ACTIONABLE TASKS) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>আজকের করণীয় ও স্মার্ট অ্যাকশন সেন্টার</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              দৈনিক প্রশাসনিক অগ্রাধিকার ও তাৎক্ষণিক সিদ্ধান্ত গ্রহণের সংক্ষিপ্ত তালিকা
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            সক্রিয় টাস্ক: {actionableTasks.filter((t) => t.urgent).length} টি মনোযোগ প্রয়োজন
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
          {actionableTasks.map((task) => (
            <div
              key={task.id}
              onClick={() => onNavigate(task.view)}
              className={`p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between group ${
                task.urgent
                  ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-800/50 hover:border-amber-400'
                  : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800 hover:border-emerald-400'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      task.urgent ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
                    }`}
                  />
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 group-hover:underline flex items-center gap-0.5">
                    <span>{task.cta}</span>
                    <ChevronRight className="w-3 h-3" />
                  </span>
                </div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug tabular-nums">
                  {task.title}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {task.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};
