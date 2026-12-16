import React, { useState } from 'react';
import { ArchiveRestore, CheckCircle2, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { RecycleBinItem } from '../../../types';
import { useERP } from '../../../context/ERPContext';
import { hasDeleteAuthority } from '../../../utils/deletePermissions';

interface AuditRecycleBinTabProps {
  isMadrasa: boolean;
  scopedRecycleBin: RecycleBinItem[];
  restoreFromRecycleBin: (id: string) => void;
  permanentDeleteFromRecycleBin: (id: string) => void;
  emptyRecycleBin: () => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const AuditRecycleBinTab: React.FC<AuditRecycleBinTabProps> = ({
  isMadrasa,
  scopedRecycleBin,
  restoreFromRecycleBin,
  permanentDeleteFromRecycleBin,
  emptyRecycleBin,
  showToast,
}) => {
  const { currentUserDetails, currentUserRole, currentUserRoles, activeInstitutionId } = useERP();
  const canPurge = hasDeleteAuthority({
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    activeInstitutionId,
  });

  const [recycleTypeFilter, setRecycleTypeFilter] = useState<string>('ALL');
  const [recycleSearch, setRecycleSearch] = useState<string>('');
  const [confirmEmptyBin, setConfirmEmptyBin] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredItems = scopedRecycleBin.filter((item) => {
    const matchesType = recycleTypeFilter === 'ALL' || item.item_type === recycleTypeFilter;
    const matchesSearch =
      !recycleSearch ||
      (item.item_name || '').toLowerCase().includes(recycleSearch.toLowerCase()) ||
      (item.item_subtext && item.item_subtext.toLowerCase().includes(recycleSearch.toLowerCase())) ||
      (item.reason && item.reason.toLowerCase().includes(recycleSearch.toLowerCase())) ||
      (item.item_id || '').toLowerCase().includes(recycleSearch.toLowerCase());
    return matchesType && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Safeguard Assurance Banner */}
      <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-300 dark:border-amber-700/60 p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
            <ArchiveRestore className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              সফট-ডিলিট সুরক্ষা ও ৩০ দিনের কোয়ারেন্টিন রিসাইকেল বিন
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 font-bold border border-amber-300 dark:border-amber-700">
                Active Protection
              </span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed max-w-2xl">
              {isMadrasa ? 'মাদ্রাসার' : 'প্রতিষ্ঠানের'} কোনো শিক্ষার্থী, শিক্ষক, কর্মচারী বা ফি রেকর্ড সরাসরি ডেটাবেস থেকে হার্ড-ডিলিট হয় না। ভুলবশত মুছে ফেলা রেকর্ড ৩০ দিনের জন্য এই ট্র্যাশে সংরক্ষিত থাকে এবং যেকোনো সময় এক ক্লিকে পূর্বাবস্থায় ফিরিয়ে আনা যায়।
            </p>
          </div>
        </div>

        {canPurge && scopedRecycleBin.length > 0 && (
          <button
            onClick={() => {
              if (!confirmEmptyBin) {
                setConfirmEmptyBin(true);
                return;
              }
              setConfirmEmptyBin(false);
              emptyRecycleBin();
            }}
            onBlur={() => setConfirmEmptyBin(false)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 self-start md:self-auto cursor-pointer shrink-0 ${
              confirmEmptyBin
                ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-700'
                : 'bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            {confirmEmptyBin ? 'নিশ্চিত স্থায়ীভাবে খালি করুন?' : 'রিসাইকেল বিন খালি করুন'}
          </button>
        )}
      </div>

      {/* Quick Statistics KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs">
          <p className="text-[11px] text-slate-500 font-medium">রিসাইকেল বিনে মোট রেকর্ড</p>
          <p className="text-xl font-bold text-amber-600 font-mono mt-1">{scopedRecycleBin.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs">
          <p className="text-[11px] text-slate-500 font-medium">শিক্ষার্থী প্রোফাইল</p>
          <p className="text-xl font-bold text-blue-600 font-mono mt-1">
            {scopedRecycleBin.filter((i) => i.item_type === 'student').length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs">
          <p className="text-[11px] text-slate-500 font-medium">শিক্ষক, স্টাফ ও ইউজার</p>
          <p className="text-xl font-bold text-emerald-600 font-mono mt-1">
            {scopedRecycleBin.filter((i) => ['teacher', 'staff', 'user', 'user_access'].includes(i.item_type)).length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs">
          <p className="text-[11px] text-slate-500 font-medium">ফি ও হিসাব রেকর্ড</p>
          <p className="text-xl font-bold text-purple-600 font-mono mt-1">
            {scopedRecycleBin.filter((i) => i.item_type === 'transaction' || i.item_type === 'invoice').length}
          </p>
        </div>
      </div>

      {/* Search & Type Filter Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="w-full sm:w-80 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-2">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={recycleSearch}
            onChange={(e) => setRecycleSearch(e.target.value)}
            placeholder="নাম, আইডি বা কারণ লিখে খুঁজুন..."
            className="w-full text-xs bg-transparent border-0 focus:outline-hidden text-slate-900 dark:text-white"
          />
          {recycleSearch && (
            <button onClick={() => setRecycleSearch('')} className="text-slate-400 hover:text-slate-600 text-xs">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 w-full sm:w-auto">
          {[
            { id: 'ALL', label: 'সকল রেকর্ড' },
            { id: 'student', label: 'শিক্ষার্থী' },
            { id: 'teacher', label: 'শিক্ষক' },
            { id: 'staff', label: 'স্টাফ' },
            { id: 'user', label: 'ইউজার অ্যাকাউন্ট' },
            { id: 'user_access', label: 'লগইন এক্সেস' },
            { id: 'transaction', label: 'ফি/লেনদেন' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setRecycleTypeFilter(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                recycleTypeFilter === t.id
                  ? 'bg-amber-500 text-white shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Recycle Bin Items List / Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
        {scopedRecycleBin.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3 opacity-80" />
            <h4 className="text-base font-bold text-slate-700 dark:text-slate-300">রিসাইকেল বিন সম্পূর্ণ পরিষ্কার</h4>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              বর্তমানে ট্র্যাশে কোনো মোছা ফাইল নেই। কোনো শিক্ষার্থী বা শিক্ষক মুছে ফেলা হলে তা ৩০ দিনের জন্য এই নিরাপদ বাক্সে জমা থাকবে।
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 uppercase">
                  <th className="p-3.5">রেকর্ডের নাম ও তথ্য</th>
                  <th className="p-3.5">ধরন</th>
                  <th className="p-3.5">মোছার তারিখ ও সময়</th>
                  <th className="p-3.5">অপারেটর ও আইপি</th>
                  <th className="p-3.5">মোছার কারণ</th>
                  <th className="p-3.5">অবশিষ্ট সময় (৩০ দিন)</th>
                  <th className="p-3.5 text-center">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {filteredItems.map((item) => {
                  const retentionTotal = item.retention_days || 30;
                  const deletedMs = Date.parse(item.deleted_at || '');
                  const retentionUntilMs = item.retention_until ? Date.parse(item.retention_until) : NaN;
                  const computedDaysLeft = Number.isFinite(retentionUntilMs)
                    ? Math.max(0, Math.ceil((retentionUntilMs - Date.now()) / (1000 * 60 * 60 * 24)))
                    : Number.isFinite(deletedMs)
                    ? Math.max(0, retentionTotal - Math.floor((Date.now() - deletedMs) / (1000 * 60 * 60 * 24)))
                    : item.days_left ?? retentionTotal;
                  const daysLeft = Math.min(retentionTotal, computedDaysLeft);
                  const progressPct = Math.max(0, Math.min(100, Math.round((daysLeft / retentionTotal) * 100)));

                  return (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors">
                      <td className="p-3.5">
                        <div className="font-bold text-slate-900 dark:text-white text-xs">{item.item_name}</div>
                        {item.item_subtext && (
                          <p className="text-[10px] text-slate-500 font-mono mt-0.5">{item.item_subtext}</p>
                        )}
                        <span className="text-[10px] font-mono text-slate-400">ID: {item.item_id}</span>
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                            item.item_type === 'student'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300'
                              : item.item_type === 'teacher'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                              : item.item_type === 'staff'
                              ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300'
                              : item.item_type === 'user'
                              ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300'
                              : item.item_type === 'user_access'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                          }`}
                        >
                          {item.item_type === 'student'
                            ? 'শিক্ষার্থী'
                            : item.item_type === 'teacher'
                            ? 'শিক্ষক'
                            : item.item_type === 'staff'
                            ? 'স্টাফ'
                            : item.item_type === 'user'
                            ? 'ইউজার অ্যাকাউন্ট'
                            : item.item_type === 'user_access'
                            ? 'লগইন এক্সেস'
                            : 'ফি/লেনদেন'}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-600 dark:text-slate-300 font-mono text-[11px] whitespace-nowrap">
                        {(item.deleted_at || '').replace('T', ' ').substring(0, 19)}
                      </td>
                      <td className="p-3.5 text-[11px]">
                        <div className="font-bold text-slate-800 dark:text-slate-200">
                          {item.deleted_by_name || item.deleted_by || 'অ্যাডমিন'}
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">
                          {item.ip_address || item.deleted_by_role || 'সিস্টেম'}
                        </span>
                      </td>
                      <td className="p-3.5 text-[11px] text-slate-600 dark:text-slate-300 max-w-xs truncate" title={item.reason}>
                        {item.reason || 'সিস্টেম থেকে মোছা'}
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-16 bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                daysLeft > 10 ? 'bg-emerald-500' : daysLeft > 3 ? 'bg-amber-500' : 'bg-rose-500'
                              }`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <span className="font-mono font-bold text-[11px] text-slate-700 dark:text-slate-300">
                            {daysLeft} দিন
                          </span>
                        </div>
                      </td>
                      <td className="p-3.5 text-center whitespace-nowrap">
                        {canPurge ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => restoreFromRecycleBin(item.id)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center gap-1 shadow-2xs cursor-pointer"
                              title="পূর্বাবস্থায় ফিরিয়ে আনুন (Restore)"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              পুনরুদ্ধার
                            </button>
                            <button
                              onClick={() => {
                                if (confirmDeleteId !== item.id) {
                                  setConfirmDeleteId(item.id);
                                  return;
                                }
                                setConfirmDeleteId(null);
                                permanentDeleteFromRecycleBin(item.id);
                              }}
                              onBlur={() => {
                                if (confirmDeleteId === item.id) setConfirmDeleteId(null);
                              }}
                              className={`rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                                confirmDeleteId === item.id
                                  ? 'px-2 py-1 bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700'
                                  : 'p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                              }`}
                              title="স্থায়ীভাবে মুছুন (Permanent Delete)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {confirmDeleteId === item.id && <span>নিশ্চিত?</span>}
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400">
                            শুধু অ্যাডমিন/প্রধান শিক্ষক
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
