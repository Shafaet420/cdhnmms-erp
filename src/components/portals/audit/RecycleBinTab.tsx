import React, { useState } from 'react';
import { useERP } from '../../../context/ERPContext';
import { useAcademic } from '../../../context/AcademicContext';
import {
  Trash2,
  RotateCcw,
  AlertTriangle,
  Clock,
  User,
  GraduationCap,
  Briefcase,
  DollarSign,
  Search,
  Filter,
  CheckCircle2,
  KeyRound,
  Shield,
  Sparkles,
} from 'lucide-react';
import { hasDeleteAuthority } from '../../../utils/deletePermissions';

export const RecycleBinTab: React.FC = () => {
  const {
    recycleBin,
    restoreFromRecycleBin,
    permanentDeleteFromRecycleBin,
    emptyRecycleBin,
    institution,
    activeInstitutionId,
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    showToast,
  } = useERP();
  const { students, deleteStudent } = useAcademic();

  const canPurge = hasDeleteAuthority({
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    activeInstitutionId,
  });

  const [filterType, setFilterType] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [confirmEmptyModal, setConfirmEmptyModal] = useState<boolean>(false);
  const [itemToDeletePermanently, setItemToDeletePermanently] = useState<string | null>(null);

  const tenantRecycleBin = recycleBin.filter(
    (item) => !item.institution_id || item.institution_id === institution.id
  );

  // Filtered items
  const filteredItems = tenantRecycleBin.filter((item) => {
    const matchesType = filterType === 'ALL' || item.item_type === filterType;
    const matchesSearch =
      searchQuery === '' ||
      item.item_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.item_subtext && item.item_subtext.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.reason && item.reason.toLowerCase().includes(searchQuery.toLowerCase())) ||
      item.deleted_by_name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesType && matchesSearch;
  });

  const getItemTypeBadge = (type: string) => {
    switch (type) {
      case 'student':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 flex items-center gap-1">
            <GraduationCap className="w-3 h-3" /> শিক্ষার্থী
          </span>
        );
      case 'teacher':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center gap-1">
            <User className="w-3 h-3" /> শিক্ষক
          </span>
        );
      case 'staff':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 flex items-center gap-1">
            <Briefcase className="w-3 h-3" /> কর্মচারী / স্টাফ
          </span>
        );
      case 'user':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 flex items-center gap-1">
            <Shield className="w-3 h-3" /> ইউজার অ্যাকাউন্ট
          </span>
        );
      case 'user_access':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 flex items-center gap-1">
            <KeyRound className="w-3 h-3" /> লগইন এক্সেস
          </span>
        );
      case 'transaction':
      case 'invoice':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 flex items-center gap-1">
            <DollarSign className="w-3 h-3" /> আর্থিক হিসাব / ভাউচার
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300">
            {type}
          </span>
        );
    }
  };

  const calculateDaysRemaining = (retentionDateStr: string) => {
    try {
      const now = new Date().getTime();
      const target = new Date(retentionDateStr).getTime();
      const diffDays = Math.ceil((target - now) / (1000 * 60 * 60 * 24));
      return Math.max(0, diffDays);
    } catch (e) {
      return 30;
    }
  };

  // Quick action: Simulate soft-deleting an active student for demonstration
  const handleSimulateSoftDelete = async () => {
    if (!canPurge) {
      showToast('শুধুমাত্র সুপার অ্যাডমিন, প্রতিষ্ঠান অ্যাডমিন এবং প্রধান শিক্ষক ডিলিট করতে পারবেন।', 'error');
      return;
    }
    if (students.length > 0) {
      const target = students[students.length - 1];
      await deleteStudent(target.id, 'রিসাইকেল বিন সুরক্ষা টেস্ট');
    } else {
      showToast('কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।', 'warning');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Info */}
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white p-6 rounded-3xl shadow-lg border border-slate-800 relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold">
              <RotateCcw className="w-3.5 h-3.5" />
              সফট-ডিলিট সুরক্ষা ও রিসাইকেল বিন (Soft Delete & 30-Day Recycle Bin)
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              ডাটাবেস ট্র্যাশ ও ১-ক্লিক পুনরুদ্ধার সেন্টার
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              কোনো শিক্ষার্থী, শিক্ষক, কর্মচারী বা হিসাব ভাউচার সরাসরি স্থায়ীভাবে মুছে যায় না। সর্বোচ্চ <span className="font-bold text-amber-300">৩০ দিন</span> পর্যন্ত রিসাইকেল বিনে সুরক্ষিত থাকে এবং যেকোনো মুহূর্তে পূর্বাবস্থায় ফিরিয়ে আনা যায়।
            </p>
          </div>

          {canPurge && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleSimulateSoftDelete}
                className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs backdrop-blur-sm border border-white/20 transition-all flex items-center gap-2 cursor-pointer"
                title="টেস্ট করার জন্য শেষ শিক্ষার্থীকে সফট ডিলিট করুন"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                সফট ডিলিট টেস্ট করুন
              </button>
              {tenantRecycleBin.length > 0 && (
                <button
                  onClick={() => setConfirmEmptyModal(true)}
                  className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  রিসাইকেল বিন খালি করুন ({tenantRecycleBin.length})
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="রিসাইকেল বিনে নাম, আইডি বা বিবরণ দিয়ে খুঁজুন..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="py-2 px-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-white font-medium focus:outline-hidden"
          >
            <option value="ALL">সকল রেকর্ড ({tenantRecycleBin.length})</option>
            <option value="student">শিক্ষার্থী ({tenantRecycleBin.filter((r) => r.item_type === 'student').length})</option>
            <option value="teacher">শিক্ষক ({tenantRecycleBin.filter((r) => r.item_type === 'teacher').length})</option>
            <option value="staff">কর্মচারী / স্টাফ ({tenantRecycleBin.filter((r) => r.item_type === 'staff').length})</option>
            <option value="user">ইউজার অ্যাকাউন্ট ({tenantRecycleBin.filter((r) => r.item_type === 'user').length})</option>
            <option value="user_access">লগইন এক্সেস ({tenantRecycleBin.filter((r) => r.item_type === 'user_access').length})</option>
            <option value="transaction">আর্থিক ভাউচার ({tenantRecycleBin.filter((r) => r.item_type === 'transaction' || r.item_type === 'invoice').length})</option>
          </select>
        </div>
      </div>

      {/* Recycle Bin Items List */}
      <div className="space-y-3">
        {filteredItems.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 p-12 rounded-3xl border border-slate-200 dark:border-slate-700 text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center mx-auto text-emerald-600">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">রিসাইকেল বিন সম্পূর্ণ পরিষ্কার</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              বর্তমানে মুছে ফেলা কোনো রেকর্ড নেই। কোনো রেকর্ড ভুলবশত ডিলিট করা হলে তা এখানে ৩০ দিনের জন্য স্বয়ংক্রিয় সংরক্ষিত থাকবে।
            </p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const daysLeft = item.days_left ?? calculateDaysRemaining(item.retention_until);
            const isUrgent = daysLeft <= 5;

            return (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-800 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {getItemTypeBadge(item.item_type)}
                    <span className="font-mono text-[10px] text-slate-400">ID: {item.item_id}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                        isUrgent
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 animate-pulse'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      {daysLeft} দিন পর স্থায়ীভাবে মুছে যাবে
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {item.item_name}
                  </h4>

                  {item.item_subtext && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.item_subtext}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400 pt-1">
                    <span>
                      মুছে ফেলা হয়েছে: <strong className="text-slate-600 dark:text-slate-300 font-normal">{new Date(item.deleted_at).toLocaleString('bn-BD')}</strong>
                    </span>
                    <span>
                      অপারেটর: <strong className="text-slate-600 dark:text-slate-300 font-normal">{item.deleted_by_name} ({item.deleted_by_role})</strong>
                    </span>
                    {item.reason && (
                      <span className="italic text-slate-500">
                        কারণ: "{item.reason}"
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 flex-shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-700">
                  {canPurge ? (
                    <>
                      <button
                        onClick={() => restoreFromRecycleBin(item.id)}
                        className="py-2 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        পুনরুদ্ধার করুন
                      </button>
                      <button
                        onClick={() => setItemToDeletePermanently(item.id)}
                        className="py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950/60 dark:hover:text-rose-300 text-slate-600 dark:text-slate-300 font-bold text-xs transition-all flex items-center gap-1 cursor-pointer"
                        title="স্থায়ীভাবে মুছে ফেলুন"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        মুছে ফেলুন
                      </button>
                    </>
                  ) : (
                    <span className="text-[11px] font-medium text-slate-400">
                      শুধু অ্যাডমিন/প্রধান শিক্ষক পুনরুদ্ধার করতে পারবেন
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Confirmation Modal: Empty Recycle Bin */}
      {confirmEmptyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-rose-300 dark:border-rose-900 text-slate-800 dark:text-white space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                আপনি কি নিশ্চিতভাবে রিসাইকেল বিন খালি করতে চান?
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                রিসাইকেল বিনে থাকা মোট <strong className="text-rose-600 font-bold">{tenantRecycleBin.length} টি</strong> রেকর্ড স্থায়ীভাবে অপসারিত হবে এবং পরবর্তীতে আর কোনোভাবেই ফিরিয়ে আনা যাবে না।
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => setConfirmEmptyModal(false)}
                className="py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-bold"
              >
                বাতিল করুন
              </button>
              <button
                onClick={() => {
                  emptyRecycleBin();
                  setConfirmEmptyModal(false);
                }}
                className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md"
              >
                হ্যাঁ, খালি করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Delete single item permanently */}
      {itemToDeletePermanently && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-rose-300 dark:border-rose-900 text-slate-800 dark:text-white space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                রেকর্ডটি স্থায়ীভাবে মুছে ফেলতে চান?
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                এই রেকর্ডটি ডাটাবেস থেকে স্থায়ীভাবে মুছে যাবে। এটি আর কখনো পুনরুদ্ধার করা সম্ভব হবে না।
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => setItemToDeletePermanently(null)}
                className="py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-bold"
              >
                বাতিল
              </button>
              <button
                onClick={() => {
                  permanentDeleteFromRecycleBin(itemToDeletePermanently);
                  setItemToDeletePermanently(null);
                }}
                className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md"
              >
                স্থায়ীভাবে মুছুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
