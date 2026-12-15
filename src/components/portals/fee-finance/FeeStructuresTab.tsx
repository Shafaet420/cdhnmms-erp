import React, { useState } from 'react';
import { Edit3, Filter, Plus, Power, Search, Trash2 } from 'lucide-react';
import { FeeStructure } from '../../../types';

interface FeeStructuresTabProps {
  instFeeStructures: FeeStructure[];
  departments: any[];
  classes: any[];
  hasWriteAuthority?: boolean;
  handleOpenAddFeeModal: () => void;
  handleOpenEditFeeModal: (fee: FeeStructure) => void;
  handleDeleteFeeStructure: (id: string, name?: string) => void;
  onToggleActive?: (fee: FeeStructure) => void;
}

export const FeeStructuresTab: React.FC<FeeStructuresTabProps> = ({
  instFeeStructures,
  departments,
  classes,
  hasWriteAuthority = true,
  handleOpenAddFeeModal,
  handleOpenEditFeeModal,
  handleDeleteFeeStructure,
  onToggleActive,
}) => {
  const [structureDeptFilter, setStructureDeptFilter] = useState<string>('all');
  const [structureClassFilter, setStructureClassFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDeleteFee, setPendingDeleteFee] = useState<FeeStructure | null>(null);

  const filteredStructures = instFeeStructures.filter((f) => {
    const matchDept = structureDeptFilter === 'all' || f.department_id === 'all' || !f.department_id || f.department_id === structureDeptFilter;
    const matchClass = structureClassFilter === 'all' || f.class_id === 'all' || !f.class_id || f.class_id === structureClassFilter;
    const isActive = f.is_active !== false;
    const matchStatus =
      statusFilter === 'all' || (statusFilter === 'active' ? isActive : !isActive);
    const matchSearch =
      !searchQuery.trim() ||
      (f.fee_name_bn && f.fee_name_bn.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (f.description && f.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      f.fee_type.toLowerCase().includes(searchQuery.toLowerCase());
    return matchDept && matchClass && matchStatus && matchSearch;
  });

  return (
    <div className="space-y-4">
      {/* Action Bar & Dynamic Filters */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
            <Filter size={14} className="text-emerald-600" />
            <span>ফিল্টার:</span>
          </div>

          {/* Department filter */}
          <select
            value={structureDeptFilter}
            onChange={(e) => {
              const nextDept = e.target.value;
              setStructureDeptFilter(nextDept);
              if (nextDept !== 'all' && structureClassFilter !== 'all') {
                const stillValid = classes.some(
                  (c) => c.id === structureClassFilter && (!c.department || c.department === nextDept)
                );
                if (!stillValid) setStructureClassFilter('all');
              }
            }}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
          >
            <option value="all">সকল বিভাগ (All Departments)</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name_bn}
              </option>
            ))}
          </select>

          {/* Class filter */}
          <select
            value={structureClassFilter}
            onChange={(e) => setStructureClassFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
          >
            <option value="all">সকল শ্রেণি (All Classes)</option>
            {(structureDeptFilter === 'all'
              ? classes
              : classes.filter((c) => !c.department || c.department === structureDeptFilter)
            ).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name_bn}
              </option>
            ))}
          </select>

          {/* Active/Inactive filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
          >
            <option value="all">সব স্ট্যাটাস</option>
            <option value="active">সক্রিয় (Active)</option>
            <option value="inactive">নিষ্ক্রিয় (Inactive)</option>
          </select>

          {/* Search */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ফি এর নাম অনুসন্ধান..."
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        {/* Add New Fee Structure Button */}
        {hasWriteAuthority && (
          <button
            onClick={handleOpenAddFeeModal}
            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer shrink-0"
          >
            <Plus size={15} />
            <span>নতুন ফি খাত যোগ করুন (মিলাদ/অনুষ্ঠান/অন্যান্য)</span>
          </button>
        )}
      </div>

      {/* Fee Cards Grid */}
      {filteredStructures.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">কোনো ফি খাত পাওয়া যায়নি</p>
          <p className="text-xs text-slate-400">ফিল্টার পরিবর্তন করুন অথবা নতুন ফি খাত যুক্ত করুন।</p>
          {(structureDeptFilter !== 'all' || structureClassFilter !== 'all' || statusFilter !== 'all' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setStructureDeptFilter('all');
                setStructureClassFilter('all');
                setStatusFilter('all');
                setSearchQuery('');
              }}
              className="mt-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              ফিল্টার রিসেট করুন
            </button>
          )}
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredStructures.map((f) => {
          const deptObj = departments.find((d) => d.id === f.department_id);
          const classObj = classes.find((c) => c.id === f.class_id);
          const isEventFee = f.fee_type === 'Event / Milad' || f.fee_type === 'Cultural' || f.frequency === 'Event';
          const isActive = f.is_active !== false;

          return (
            <div
              key={f.id}
              className={`bg-white dark:bg-slate-800 p-5 rounded-2xl border shadow-xs transition-all flex flex-col justify-between space-y-3 group ${
                isActive
                  ? 'border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                  : 'border-dashed border-slate-300 dark:border-slate-700 opacity-70'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        isEventFee
                          ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      }`}
                    >
                      {f.frequency} • {f.fee_type}
                    </span>
                    {!isActive && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                        নিষ্ক্রিয়
                      </span>
                    )}
                  </div>

                  {hasWriteAuthority && (
                    <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity shrink-0">
                      {onToggleActive && (
                        <button
                          type="button"
                          onClick={() => onToggleActive(f)}
                          className={`p-1 rounded-lg transition-colors cursor-pointer ${
                            isActive
                              ? 'hover:bg-amber-50 dark:hover:bg-amber-950/40 text-emerald-600'
                              : 'hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-400'
                          }`}
                          title={isActive ? 'খাতটি নিষ্ক্রিয় করুন' : 'খাতটি পুনরায় সক্রিয় করুন'}
                        >
                          <Power size={13} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenEditFeeModal(f)}
                        className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                        title="ফি সম্পাদনা করুন"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteFee(f)}
                        className="p-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500 transition-colors cursor-pointer"
                        title="ফি মুছে ফেলুন"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>

                <h3 className="font-bold text-sm text-slate-900 dark:text-white mt-2 leading-snug">{f.fee_name_bn}</h3>

                {f.description && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{f.description}</p>
                )}

                <div className="pt-2 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700/60 font-semibold text-slate-600 dark:text-slate-300">
                    বিভাগ: {f.department_id === 'all' || !f.department_id ? 'সকল বিভাগ (সার্বজনীন)' : deptObj?.name_bn || f.department_id}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700/60 font-semibold text-slate-600 dark:text-slate-300">
                    শ্রেণি: {f.class_id === 'all' || !f.class_id ? 'সকল শ্রেণি (সার্বজনীন)' : classObj?.name_bn || f.class_id}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-700/70 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 font-medium">নির্ধারিত স্কেল:</span>
                <span className="text-xl font-black text-emerald-700 dark:text-emerald-400 font-mono">৳{f.amount}</span>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Safe Delete Confirmation Modal for Fee Structure */}
      {pendingDeleteFee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs">
            <h3 className="font-bold text-sm text-rose-700 dark:text-rose-400">
              ফি খাত মুছে ফেলার নিশ্চিতকরণ
            </h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              আপনি কি নিশ্চিত যে <strong>{pendingDeleteFee.fee_name_bn}</strong> (৳{pendingDeleteFee.amount.toLocaleString()}) ফি খাতটি মুছে ফেলতে চান? এটি পূর্বে ইস্যুকৃত কোনো রশিদকে প্রভাবিত করবে না এবং রিসাইকেল বিন থেকে পুনরুদ্ধার করা যাবে।
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setPendingDeleteFee(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={() => {
                  handleDeleteFeeStructure(pendingDeleteFee.id, pendingDeleteFee.fee_name_bn);
                  setPendingDeleteFee(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
              >
                হ্যাঁ, মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
