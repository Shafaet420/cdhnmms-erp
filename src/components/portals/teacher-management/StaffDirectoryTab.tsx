import React from 'react';
import { Staff } from '../../../types';
import { Sparkles, Edit3, Trash2 } from 'lucide-react';

interface StaffDirectoryTabProps {
  staffList: Staff[];
  canManageHR: boolean;
  canViewSensitiveHR: boolean;
  actorIdentifiers: Set<string>;
  onEdit: (staff: Staff) => void;
  canDeleteStaff: (staff: Staff) => boolean;
  onDelete: (staff: Staff) => void;
}

export const StaffDirectoryTab: React.FC<StaffDirectoryTabProps> = ({
  staffList,
  canManageHR,
  canViewSensitiveHR,
  actorIdentifiers,
  onEdit,
  canDeleteStaff,
  onDelete,
}) => {
  const isSelfStaff = (s: Staff): boolean => {
    const keys = [s.id, s.employee_id, s.mobile, s.email]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase());
    return keys.some((k) => actorIdentifiers.has(k));
  };

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden shadow-xs">
      <div className="overflow-x-auto">
      <table className="w-full text-xs text-left min-w-[680px]">
        <thead className="bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-bold border-b">
          <tr>
            <th className="p-3.5">কর্মকর্তার নাম</th>
            <th className="p-3.5">ইউজার / এমপ্লয়ি আইডি</th>
            <th className="p-3.5">পদবী ও বিভাগ</th>
            <th className="p-3.5">মোবাইল</th>
            <th className="p-3.5">অটো ইউজার স্ট্যাটাস</th>
            {canViewSensitiveHR && <th className="p-3.5 text-right">মাসিক বেতন</th>}
            {(canManageHR || staffList.some(canDeleteStaff)) && (
              <th className="p-3.5 text-right">অ্যাকশন</th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
          {!staffList || staffList.length === 0 ? (
            <tr>
              <td colSpan={canViewSensitiveHR ? 7 : 6} className="p-8 text-center text-slate-400">
                কোনো কর্মকর্তা বা স্টাফ পাওয়া যায়নি।
              </td>
            </tr>
          ) : (
            staffList.map((s) => {
              const showSalary = canViewSensitiveHR || isSelfStaff(s);
              return (
                <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                  <td className="p-3.5 font-bold text-slate-900 dark:text-white">{s.name_bn}</td>
                  <td className="p-3.5 font-mono font-bold text-emerald-700 dark:text-emerald-400">{s.employee_id}</td>
                  <td className="p-3.5">
                    {s.designation} <span className="text-slate-400 block text-[10px]">{s.department}</span>
                  </td>
                  <td className="p-3.5 font-mono text-slate-700 dark:text-slate-300">{s.mobile}</td>
                  <td className="p-3.5">
                    {s.login_disabled ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                        <span>লগইন বিচ্ছিন্ন</span>
                      </span>
                    ) : s.status === 'active' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                        <Sparkles className="w-3 h-3" />
                        <span>সক্রিয় ({s.mobile ? 'লগইন সচল' : 'মোবাইল নেই'})</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                        <span>নিষ্ক্রিয়</span>
                      </span>
                    )}
                  </td>
                  {canViewSensitiveHR && (
                    <td className="p-3.5 text-right font-mono font-bold text-emerald-800">
                      {showSalary ? `৳${(s.salary_amount || 0).toLocaleString()}` : '***'}
                    </td>
                  )}
                  {(canManageHR || canDeleteStaff(s)) && (
                    <td className="p-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {canManageHR && (
                          <button
                            onClick={() => onEdit(s)}
                            className="p-1.5 text-xs rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 transition-colors cursor-pointer"
                            title="স্টাফের তথ্য সম্পাদনা"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDeleteStaff(s) && (
                          <button
                            onClick={() => onDelete(s)}
                            className="p-1.5 text-xs rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 transition-colors cursor-pointer"
                            title="স্টাফ মুছে ফেলুন (রিসাইকেল বিনে যাবে)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
      </div>
    </div>
  );
};
