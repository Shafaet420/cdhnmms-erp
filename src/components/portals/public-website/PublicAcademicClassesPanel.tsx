import React, { useState } from 'react';
import {
  BookOpen,
  UserPlus,
  Search,
  Clock,
  GraduationCap,
  Users,
} from 'lucide-react';
import { AcademicSubTab, ApplyFormState, PublicWebsiteTab } from './types';

interface PublicAcademicClassesPanelProps {
  instDepartments: any[];
  instClasses: any[];
  instSubjects: any[];
  activeTeachers: any[];
  selectedAcademicDept: string;
  setSelectedAcademicDept: (deptId: string) => void;
  setSelectedClassForRoutine: (classId: string) => void;
  setSelectedClassForSubject: (classId: string) => void;
  setAcademicSubTab: (tab: AcademicSubTab) => void;
  setApplyForm: React.Dispatch<React.SetStateAction<ApplyFormState>>;
  setActiveTab: (tab: PublicWebsiteTab) => void;
}

export const PublicAcademicClassesPanel: React.FC<PublicAcademicClassesPanelProps> = ({
  instDepartments,
  instClasses,
  instSubjects,
  activeTeachers,
  selectedAcademicDept,
  setSelectedAcademicDept,
  setSelectedClassForRoutine,
  setSelectedClassForSubject,
  setAcademicSubTab,
  setApplyForm,
  setActiveTab,
}) => {
  const [academicSearchQuery, setAcademicSearchQuery] = useState<string>('');

  const q = academicSearchQuery.toLowerCase().trim();
  const filtered = instClasses.filter((cls) => {
    const matchDept = selectedAcademicDept === 'all' || cls.department === selectedAcademicDept;
    const matchQuery =
      !q ||
      cls.name_bn.toLowerCase().includes(q) ||
      (cls.name_en && cls.name_en.toLowerCase().includes(q));
    return matchDept && matchQuery;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            সক্রিয় শ্রেণি কাঠামো, আসন ও ভর্তি তথ্য
          </h3>
          <p className="text-xs text-slate-500">
            সকল শ্রেণির শাখা, আসন ধারণক্ষমতা ও মাসিক টিউশন ফির বিস্তারিত বিবরণ।
          </p>
        </div>

        {/* Class Search */}
        <div className="relative w-full sm:w-60">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="শ্রেণির নাম লিখুন..."
            value={academicSearchQuery}
            onChange={(e) => setAcademicSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>
      </div>

      {/* Department Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5 pb-2">
        <button
          onClick={() => setSelectedAcademicDept('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
            selectedAcademicDept === 'all'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
          }`}
        >
          সকল বিভাগ ({instClasses.length})
        </button>
        {instDepartments.map((dept) => {
          const count = instClasses.filter((c) => c.department === dept.id).length;
          return (
            <button
              key={dept.id}
              onClick={() => setSelectedAcademicDept(dept.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                selectedAcademicDept === dept.id
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {dept.name_bn} ({count})
            </button>
          );
        })}
      </div>

      {/* Classes Grid */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center text-slate-400 space-y-2">
          <GraduationCap className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700" />
          <p className="font-bold text-sm">কোনো শ্রেণি পাওয়া যায়নি</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((cls) => {
            const dept = instDepartments.find((d) => d.id === cls.department);
            const classSubjects = instSubjects.filter((s) => s.class_id === cls.id);
            const classTeachers = activeTeachers.filter(
              (t) =>
                t.assigned_classes &&
                (t.assigned_classes.includes(cls.id) || t.assigned_classes.includes(cls.name_bn))
            );

            return (
              <div
                key={cls.id}
                className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs hover:border-emerald-500/50 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        {dept ? dept.name_bn : 'সাধারণ বিভাগ'}
                      </span>
                      <h4 className="font-bold text-base text-slate-900 dark:text-white mt-1.5">
                        {cls.name_bn}
                      </h4>
                      <span className="text-xs text-slate-400 block font-medium">
                        {cls.name_en} {cls.name_ar ? `• ${cls.name_ar}` : ''}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block">কোড</span>
                      <span className="font-mono font-bold text-xs text-slate-700 dark:text-slate-300">
                        #{cls.numeric_code ?? '০'}
                      </span>
                    </div>
                  </div>

                  {/* Class Specs */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60 text-xs">
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                      <span className="text-[10px] text-slate-400 block">শাখা (Sections)</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {cls.sections && cls.sections.length > 0 ? cls.sections.join(', ') : 'ক শাখা'}
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                      <span className="text-[10px] text-slate-400 block">ধারণক্ষমতা</span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400 font-mono">
                        {cls.total_seats || 40} জন
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                      <span className="text-[10px] text-slate-400 block">মাসিক বেতন</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                        ৳ {cls.monthly_tuition_fee?.toLocaleString() || '৭৫০'}
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                      <span className="text-[10px] text-slate-400 block">পাঠ্য বিষয়</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                        {classSubjects.length > 0 ? `${classSubjects.length}টি বিষয়` : `${instSubjects.length}টি বিষয়`}
                      </span>
                    </div>
                  </div>

                  {/* Responsible Teachers */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 flex items-center gap-1 font-semibold">
                      <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      শ্রেণি শিক্ষক / অনুষদ:
                    </span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400 truncate max-w-[170px]">
                      {classTeachers.length > 0
                        ? classTeachers.map((t) => `${t.name_bn} (${t.designation})`).join(', ')
                        : 'অনুষদ নির্ধারিত'}
                    </span>
                  </div>
                </div>

                {/* Class Actions */}
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setSelectedClassForRoutine(cls.id);
                        setAcademicSubTab('routines');
                      }}
                      className="flex-1 py-1.5 px-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-[11px] font-bold transition-colors flex items-center justify-center gap-1"
                    >
                      <Clock className="w-3 h-3 text-emerald-600" />
                      <span>রুটিন</span>
                    </button>
                    <button
                      onClick={() => {
                        setSelectedClassForSubject(cls.id);
                        setAcademicSubTab('curriculum');
                      }}
                      className="flex-1 py-1.5 px-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-[11px] font-bold transition-colors flex items-center justify-center gap-1"
                    >
                      <BookOpen className="w-3 h-3 text-emerald-600" />
                      <span>সিলেবাস</span>
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      setApplyForm((prev) => ({
                        ...prev,
                        class_id: cls.id,
                        department_id: cls.department || '',
                      }));
                      setActiveTab('apply');
                    }}
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>এই শ্রেণিতে অনলাইনে আবেদন করুন</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
