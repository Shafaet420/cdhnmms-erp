import React from 'react';
import { CheckSquare, Search, Square } from 'lucide-react';
import { toBengaliDigits } from '../../../services/documentEngine';
import { DocTypeOption } from './documentOptions';

interface BulkStudentTableProps {
  bulkClassStudents: any[];
  bulkSelectedStudentIds: string[];
  setBulkSelectedStudentIds: React.Dispatch<React.SetStateAction<string[]>>;
  bulkStudentSearch: string;
  setBulkStudentSearch: (val: string) => void;
  targetDoc: DocTypeOption;
  onOpenSinglePreview: (studentId: string, docOption: DocTypeOption) => void;
}

export const BulkStudentTable: React.FC<BulkStudentTableProps> = ({
  bulkClassStudents,
  bulkSelectedStudentIds,
  setBulkSelectedStudentIds,
  bulkStudentSearch,
  setBulkStudentSearch,
  targetDoc,
  onOpenSinglePreview,
}) => {
  const visibleStudents = bulkClassStudents.filter((s) => {
    if (!bulkStudentSearch.trim()) return true;
    const q = bulkStudentSearch.toLowerCase();
    return (
      s.name_bn?.toLowerCase().includes(q) ||
      s.name_en?.toLowerCase().includes(q) ||
      s.student_id?.toLowerCase().includes(q) ||
      String(s.roll_no).includes(q)
    );
  });
  const visibleIds = visibleStudents.map((s) => s.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => bulkSelectedStudentIds.includes(id));

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
      <div className="p-4 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (allVisibleSelected) {
                const visSet = new Set(visibleIds);
                setBulkSelectedStudentIds((prev) => prev.filter((id) => !visSet.has(id)));
              } else {
                setBulkSelectedStudentIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
              }
            }}
            className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white select-none cursor-pointer"
          >
            {allVisibleSelected ? (
              <CheckSquare className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            ) : (
              <Square className="w-4 h-4 text-slate-400" />
            )}
            <span>{bulkStudentSearch.trim() ? 'ফিল্টারকৃত সবগুলো নির্বাচন' : 'সবগুলো নির্বাচন করুন'}</span>
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            (মোট: {toBengaliDigits(bulkClassStudents.length)} জন | নির্বাচিত: {toBengaliDigits(bulkSelectedStudentIds.length)} জন)
          </span>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={bulkStudentSearch}
            onChange={(e) => setBulkStudentSearch(e.target.value)}
            placeholder="নাম, রোল বা আইডি দিয়ে খুঁজুন..."
            className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl text-xs focus:outline-none focus:border-emerald-600"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs select-none">
          <thead>
            <tr className="bg-slate-100/70 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <th className="p-3 w-10 text-center">বাছাই</th>
              <th className="p-3">রোল</th>
              <th className="p-3">শিক্ষার্থী নাম</th>
              <th className="p-3">আইডি নম্বর</th>
              <th className="p-3">পিতার নাম</th>
              <th className="p-3">মোবাইল</th>
              <th className="p-3">রক্তের গ্রুপ</th>
              <th className="p-3 text-right">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleStudents.map((s) => {
                const isChecked = bulkSelectedStudentIds.includes(s.id);
                return (
                  <tr
                    key={s.id}
                    onClick={() => {
                      if (isChecked) {
                        setBulkSelectedStudentIds((prev) => prev.filter((id) => id !== s.id));
                      } else {
                        setBulkSelectedStudentIds((prev) => [...prev, s.id]);
                      }
                    }}
                    className={`cursor-pointer select-none transition-colors ${
                      isChecked
                        ? 'bg-emerald-50/40 dark:bg-emerald-950/30 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/50'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="p-3 text-center">
                      {isChecked ? (
                        <CheckSquare className="w-4 h-4 text-emerald-700 dark:text-emerald-400 inline" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-300 dark:text-slate-600 inline" />
                      )}
                    </td>
                    <td className="p-3 font-bold text-slate-800 dark:text-slate-200">{toBengaliDigits(s.roll_no)}</td>
                    <td className="p-3">
                      <div className="font-bold text-slate-900 dark:text-white">{s.name_bn}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{s.name_en}</div>
                    </td>
                    <td className="p-3 font-mono text-slate-600 dark:text-slate-300">{s.student_id}</td>
                    <td className="p-3 text-slate-700 dark:text-slate-300">{s.father_name || 'নির্ধারিত নয়'}</td>
                    <td className="p-3 text-slate-600 dark:text-slate-300 font-mono">{s.guardian_mobile || '-'}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 rounded-md font-bold text-[10px]">
                        {s.blood_group || '-'}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenSinglePreview(s.id, targetDoc);
                        }}
                        className="px-2.5 py-1 bg-emerald-100 dark:bg-emerald-900/50 hover:bg-emerald-200 dark:hover:bg-emerald-900 text-emerald-800 dark:text-emerald-300 rounded-lg font-bold text-[10px] transition-colors"
                      >
                        একক প্রিভিউ
                      </button>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

