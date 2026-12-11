import React from 'react';
import {
  DollarSign,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Calendar,
  Sparkles,
  Briefcase,
} from 'lucide-react';

interface PayrollHeaderAndMetricsProps {
  selectedMonth: string;
  monthOptions: string[];
  onChangeMonth: (month: string) => void;
  onBulkGenerate: () => void;
  onOpenCustomModal: () => void;
  canManagePayroll?: boolean;
  totalBudget: number;
  totalPaid: number;
  totalPending: number;
  beneficiaryCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filterType: 'all' | 'teacher' | 'staff';
  onFilterTypeChange: (type: 'all' | 'teacher' | 'staff') => void;
  filterStatus: 'all' | 'Paid' | 'Pending';
  onFilterStatusChange: (status: 'all' | 'Paid' | 'Pending') => void;
}

export const PayrollHeaderAndMetrics: React.FC<PayrollHeaderAndMetricsProps> = ({
  selectedMonth,
  monthOptions,
  onChangeMonth,
  onBulkGenerate,
  onOpenCustomModal,
  canManagePayroll = true,
  totalBudget,
  totalPaid,
  totalPending,
  beneficiaryCount,
  searchQuery,
  onSearchChange,
  filterType,
  onFilterTypeChange,
  filterStatus,
  onFilterStatusChange,
}) => {
  return (
    <>
      {/* Month Selector & Bulk Actions Header */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-emerald-900 rounded-3xl p-6 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-3 py-1 rounded-full bg-emerald-700/60 text-emerald-200 text-[11px] font-bold border border-emerald-500/30">
              মডিউল ৪: স্বয়ংক্রিয় বেতন ও পে-স্লিপ ইঞ্জিন
            </span>
          </div>
          <h2 className="text-2xl font-black">
            শিক্ষক ও স্টাফ বেতন ব্যবস্থাপনা (Automated Payroll)
          </h2>
          <p className="text-xs text-emerald-200/90 mt-1 max-w-xl">
            মাসিক মূল বেতন, বাড়িভাড়া ও চিকিৎসা ভাতা, বোনাস, হাজিরা কর্তন এবং এক ক্লিকে পে-স্লিপ প্রিন্ট ও হিসাব ভাউচার ইন্টিগ্রেশন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-emerald-950/60 p-1.5 rounded-2xl border border-emerald-500/30 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-300 ml-2" />
            <select
              value={selectedMonth}
              onChange={(e) => onChangeMonth(e.target.value)}
              className="bg-transparent text-white font-bold text-xs py-1.5 pr-3 outline-none cursor-pointer"
            >
              {monthOptions.map((m) => (
                <option key={m} value={m} className="bg-slate-900 text-white">
                  {m}
                </option>
              ))}
            </select>
          </div>

          {canManagePayroll && (
            <>
              <button
                onClick={onBulkGenerate}
                className="px-4 py-2.5 rounded-2xl bg-white text-emerald-900 hover:bg-emerald-50 font-bold text-xs shadow-md transition-all flex items-center gap-2 active:scale-95 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>মাসিক পেরোল তৈরি করুন</span>
              </button>

              <button
                onClick={onOpenCustomModal}
                className="px-3.5 py-2.5 rounded-2xl bg-emerald-700/70 hover:bg-emerald-700 text-white font-bold text-xs border border-emerald-400/40 shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>কাস্টম এন্ট্রি</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Metrics Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center gap-4">
          <div className="p-3 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 rounded-xl shrink-0">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              মোট পেরোল বাজেট ({selectedMonth})
            </span>
            <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 font-mono">
              ৳{totalBudget.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center gap-4">
          <div className="p-3 bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 rounded-xl shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              পরিশোধিত বেতন (Paid)
            </span>
            <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 font-mono">
              ৳{totalPaid.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center gap-4">
          <div className="p-3 bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 rounded-xl shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              বকেয়া / অপেক্ষমাণ (Pending)
            </span>
            <p className="text-xl font-extrabold text-amber-600 dark:text-amber-400 mt-0.5 font-mono">
              ৳{totalPending.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center gap-4">
          <div className="p-3 bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 rounded-xl shrink-0">
            <Briefcase className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              সুবিধাভোগী শিক্ষক ও স্টাফ
            </span>
            <p className="text-xl font-extrabold text-blue-600 dark:text-blue-400 mt-0.5">
              {beneficiaryCount} জন
            </p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="নাম, পে-স্লিপ নম্বর বা আইডি দিয়ে খুঁজুন..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Role Filter */}
          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl text-xs font-bold">
            <button
              onClick={() => onFilterTypeChange('all')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                filterType === 'all'
                  ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              সকল
            </button>
            <button
              onClick={() => onFilterTypeChange('teacher')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                filterType === 'teacher'
                  ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              শিক্ষক
            </button>
            <button
              onClick={() => onFilterTypeChange('staff')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                filterType === 'staff'
                  ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              স্টাফ
            </button>
          </div>

          {/* Status Filter */}
          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl text-xs font-bold">
            <button
              onClick={() => onFilterStatusChange('all')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                filterStatus === 'all'
                  ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              সব স্ট্যাটাস
            </button>
            <button
              onClick={() => onFilterStatusChange('Paid')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                filterStatus === 'Paid'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              পরিশোধিত
            </button>
            <button
              onClick={() => onFilterStatusChange('Pending')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                filterStatus === 'Pending'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              অপেক্ষমাণ
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
