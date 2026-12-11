import React from 'react';
import { Institution } from '../../../types';

interface AcademicDepartmentsTabProps {
  departments: any[];
  classes: any[];
  institution: Institution;
}

export const AcademicDepartmentsTab: React.FC<AcademicDepartmentsTabProps> = ({
  departments,
  classes,
  institution,
}) => (
  <div className="space-y-4">
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {departments.map((dept) => {
        const deptClasses = classes.filter((c) => c.department === dept.id);
        return (
          <div
            key={dept.id}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-mono text-xs font-bold border border-teal-200 dark:border-teal-800">
                {dept.name_en?.slice(0, 4).toUpperCase() || 'DEPT'}
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                সেশন {institution.current_session || '২০২৬'}
              </span>
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">{dept.name_bn}</h3>
              <p className="text-xs text-slate-400">{dept.name_en}</p>
            </div>
            <div className="text-xs space-y-2 text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-700 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">অন্তর্ভুক্ত শ্রেণি সমূহ:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{deptClasses.length}টি</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {deptClasses.length === 0 ? (
                  <span className="text-[11px] text-slate-400 italic">কোনো শ্রেণি যুক্ত নেই</span>
                ) : (
                  deptClasses.map((cls) => (
                    <span
                      key={cls.id}
                      className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-300"
                    >
                      {cls.name_bn}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

interface AcademicClassesTabProps {
  classes: any[];
  departments: any[];
  institution: Institution;
}

export const AcademicClassesTab: React.FC<AcademicClassesTabProps> = ({
  classes,
  departments,
  institution,
}) => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
    {classes.map((c) => {
      const dept = departments.find((d) => d.id === c.department);
      return (
        <div
          key={c.id}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="p-2 rounded-xl bg-emerald-50 text-emerald-700 font-mono text-xs font-bold">
              {c.code || `C-${c.numeric_code ?? 0}`}
            </span>
            {dept ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                {dept.name_bn}
              </span>
            ) : (
              <span className="text-[11px] text-slate-400">
                সেশন {institution.current_session || '২০২৬'}
              </span>
            )}
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">{c.name_bn}</h3>
            <p className="text-xs text-slate-400">{c.name_en}</p>
          </div>
          <div className="text-xs space-y-1 text-slate-600 dark:text-slate-300 border-t pt-2">
            <p>
              শাখা সমূহ: <strong>{(c.sections || []).join(', ') || 'ক'}</strong>
            </p>
            <p>
              আসন সংখ্যা: <strong>{c.max_capacity || c.total_seats || 50} জন</strong>
            </p>
            <p>
              মাসিক ফি স্কেল: <strong className="text-emerald-700">৳{c.monthly_tuition_fee}</strong>
            </p>
          </div>
        </div>
      );
    })}
  </div>
);

interface AcademicSubjectsTabProps {
  subjects: any[];
  classes: any[];
}

export const AcademicSubjectsTab: React.FC<AcademicSubjectsTabProps> = ({
  subjects,
  classes,
}) => (
  <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-x-auto shadow-xs">
    <table className="w-full text-xs text-left min-w-[640px]">
      <thead className="bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-bold border-b">
        <tr>
          <th className="p-3.5">বিষয় কোড</th>
          <th className="p-3.5">বিষয়ের নাম (বাংলা ও ইংরেজি)</th>
          <th className="p-3.5 text-center">পূর্ণমান (Total Marks)</th>
          <th className="p-3.5 text-center">পাস মার্ক</th>
          <th className="p-3.5 text-center">শ্রেণি</th>
          <th className="p-3.5 text-center">ধরণ</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
        {subjects.length === 0 ? (
          <tr>
            <td colSpan={6} className="p-8 text-center text-slate-400">
              এখনো কোনো বিষয় যুক্ত করা হয়নি।
            </td>
          </tr>
        ) : (
          subjects.map((sub) => {
            const subClass = classes.find((c) => c.id === sub.class_id);
            return (
              <tr key={sub.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                <td className="p-3.5 font-mono font-bold text-emerald-700">{sub.code}</td>
                <td className="p-3.5">
                  <p className="font-bold text-slate-900 dark:text-white">{sub.name_bn}</p>
                  <p className="text-[11px] text-slate-400">{sub.name_en}</p>
                </td>
                <td className="p-3.5 text-center font-bold">{sub.total_marks}</td>
                <td className="p-3.5 text-center font-bold text-rose-600">{sub.pass_marks}</td>
                <td className="p-3.5 text-center text-slate-600 dark:text-slate-300 font-medium">
                  {subClass?.name_bn || 'সকল শ্রেণি'}
                </td>
                <td className="p-3.5 text-center">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    {sub.is_compulsory ? 'আবশ্যিক (Compulsory)' : 'ঐচ্ছিক'}
                  </span>
                </td>
              </tr>
            );
          })
        )}
      </tbody>
    </table>
  </div>
);
