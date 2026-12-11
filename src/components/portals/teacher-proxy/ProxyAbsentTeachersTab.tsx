import React from 'react';
import { Search } from 'lucide-react';
import { Teacher } from '../../../types';

interface ProxyAbsentTeachersTabProps {
  teachers: Teacher[];
  absentTeacherIds: string[];
  proxyWorkload: { [teacherId: string]: number };
  searchFilter: string;
  setSearchFilter: (val: string) => void;
  canManageProxy?: boolean;
  onToggleAbsence: (teacherId: string) => void;
}

export const ProxyAbsentTeachersTab: React.FC<ProxyAbsentTeachersTabProps> = ({
  teachers,
  absentTeacherIds,
  proxyWorkload,
  searchFilter,
  setSearchFilter,
  canManageProxy = false,
  onToggleAbsence,
}) => {
  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-700">
        <div>
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            শিক্ষক উপস্থিতি ও ছুটি ট্র্যাকার
          </h3>
          <p className="text-xs text-slate-500">
            যে শিক্ষক আজ ছুটিতে আছেন বা অনুপস্থিত, তার পাশে ক্লিক করে স্ট্যাটাস পরিবর্তন করুন।
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="শিক্ষক খুঁজুন..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="w-full text-xs pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {teachers
          .filter(
            (t) =>
              !searchFilter ||
              t.name_bn.toLowerCase().includes(searchFilter.toLowerCase()) ||
              t.department?.toLowerCase().includes(searchFilter.toLowerCase())
          )
          .map((teacher) => {
            const isAbsent = absentTeacherIds.includes(teacher.id);

            return (
              <div
                key={teacher.id}
                className={`p-4 rounded-xl border transition-all flex items-center justify-between ${
                  isAbsent
                    ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800'
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {teacher.name_bn}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {teacher.designation} • {teacher.department}
                  </div>
                  <div className="text-[10px] text-indigo-600 font-semibold">
                    সপ্তাহে বিকল্প ক্লাস: {proxyWorkload[teacher.id] || 0} টি
                  </div>
                </div>

                <button
                  disabled={!canManageProxy}
                  onClick={() => onToggleAbsence(teacher.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    !canManageProxy ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                  } ${
                    isAbsent
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-emerald-600 text-white shadow-xs'
                  }`}
                >
                  {isAbsent ? 'অনুপস্থিত' : 'উপস্থিত'}
                </button>
              </div>
            );
          })}
      </div>
    </div>
  );
};
