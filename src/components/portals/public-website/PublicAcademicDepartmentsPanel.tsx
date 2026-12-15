import React from 'react';
import {
  Award,
  BookOpen,
  UserPlus,
  ArrowRight,
  GraduationCap,
  Users,
} from 'lucide-react';
import { AcademicSubTab, ApplyFormState, PublicWebsiteTab } from './types';
import { EmployeeAvatar } from '../../common/EmployeeAvatar';

interface PublicAcademicDepartmentsPanelProps {
  instDepartments: any[];
  instClasses: any[];
  activeTeachers: any[];
  setSelectedAcademicDept: (deptId: string) => void;
  setSelectedTeacherDept: (deptName: string) => void;
  setAcademicSubTab: (tab: AcademicSubTab) => void;
  setSelectedTeacherModal: (teacher: any) => void;
  setApplyForm: React.Dispatch<React.SetStateAction<ApplyFormState>>;
  setActiveTab: (tab: PublicWebsiteTab) => void;
}

export const PublicAcademicDepartmentsPanel: React.FC<PublicAcademicDepartmentsPanelProps> = ({
  instDepartments,
  instClasses,
  activeTeachers,
  setSelectedAcademicDept,
  setSelectedTeacherDept,
  setAcademicSubTab,
  setSelectedTeacherModal,
  setApplyForm,
  setActiveTab,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            শিক্ষা প্রতিষ্ঠান অনুষদ ও বিভাগসমূহ
          </h3>
          <p className="text-xs text-slate-500">
            ডাটাবেজে যুক্ত সক্রিয় বিভাগ এবং তাদের অধীনে পরিচালিত শ্রেণিসমূহ।
          </p>
        </div>
        <span className="text-xs text-slate-400">
          সর্বমোট {instDepartments.length}টি বিভাগ সক্রিয়
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {instDepartments.map((dept, idx) => {
          const deptClasses = instClasses.filter((c) => c.department === dept.id);
          const deptSeats = deptClasses.reduce((acc, c) => acc + (c.total_seats || 40), 0);
          const deptTeachers = activeTeachers.filter((t) => {
            const tDept = (t.department || '').toLowerCase();
            const dNameBn = (dept.name_bn || '').toLowerCase();
            const dNameEn = (dept.name_en || '').toLowerCase();
            const dId = (dept.id || '').toLowerCase();
            const teachesInDept = t.assigned_classes?.some((cid: string) => {
              const clsObj = instClasses.find((c) => c.id === cid);
              return clsObj && clsObj.department === dept.id;
            });

            return (
              teachesInDept ||
              tDept === dNameBn ||
              tDept === dNameEn ||
              tDept.includes(dNameBn) ||
              dNameBn.includes(tDept) ||
              (dId.includes('nurani') && (tDept.includes('নূরানী') || tDept.includes('nurani'))) ||
              (dId.includes('hifz') && (tDept.includes('হিফজ') || tDept.includes('hifz') || tDept.includes('তাহফিজ'))) ||
              (dId.includes('kitab') && (tDept.includes('কিতাব') || tDept.includes('হাদিস') || tDept.includes('ইসলামিক'))) ||
              (dId.includes('general') && (tDept.includes('জেনারেল') || tDept.includes('সাধারণ')))
            );
          });
          const minTuition =
            deptClasses.length > 0
              ? Math.min(...deptClasses.map((c) => c.monthly_tuition_fee || 500))
              : 500;

          return (
            <div
              key={dept.id}
              className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5 shadow-xs hover:border-emerald-500/50 hover:shadow-md transition-all space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold shadow-xs">
                    {idx % 3 === 0 ? (
                      <BookOpen className="w-6 h-6" />
                    ) : idx % 3 === 1 ? (
                      <Award className="w-6 h-6" />
                    ) : (
                      <GraduationCap className="w-6 h-6" />
                    )}
                  </div>
                  <div>
                    <h4 className="font-bold text-base text-slate-900 dark:text-white">
                      {dept.name_bn}
                    </h4>
                    <span className="text-xs text-slate-400 font-medium">
                      {dept.name_en || 'Academic Department'}
                    </span>
                  </div>
                </div>

                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  আইডি: {dept.id}
                </span>
              </div>

              {/* Summary Badges */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60 text-center">
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/50">
                  <span className="text-[10px] text-slate-400 block">শ্রেণি সংখ্যা</span>
                  <span className="font-bold text-xs text-slate-800 dark:text-slate-200">
                    {deptClasses.length}টি
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/50">
                  <span className="text-[10px] text-slate-400 block">আসন সংখ্যা</span>
                  <span className="font-bold text-xs text-emerald-700 dark:text-emerald-400">
                    {deptSeats} জন
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/50">
                  <span className="text-[10px] text-slate-400 block">টিউশন ফি</span>
                  <span className="font-bold text-xs text-slate-800 dark:text-slate-200">
                    ৳ {minTuition}+
                  </span>
                </div>
              </div>

              {/* Classes under this department */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-500 block">
                  অন্তর্ভুক্ত শ্রেণিসমূহ:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {deptClasses.length > 0 ? (
                    deptClasses.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          setSelectedAcademicDept(dept.id);
                          setAcademicSubTab('classes');
                        }}
                        className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-medium border border-emerald-200/60 hover:bg-emerald-100 transition-colors"
                      >
                        {c.name_bn}
                      </button>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400 italic">
                      এই বিভাগে এখনো কোনো শ্রেণি নির্ধারিত হয়নি
                    </span>
                  )}
                </div>
              </div>

              {/* Department Teachers with Full Name, Designation, and Qualification */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-emerald-600" />
                    বিভাগীয় শিক্ষক অনুষদ ({deptTeachers.length > 0 ? deptTeachers.length : activeTeachers.length} জন):
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTeacherDept(dept.name_bn);
                      setAcademicSubTab('teachers');
                    }}
                    className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold hover:underline"
                  >
                    সকল শিক্ষক ({deptTeachers.length > 0 ? deptTeachers.length : activeTeachers.length}) →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(deptTeachers.length > 0 ? deptTeachers : activeTeachers).slice(0, 4).map((t) => (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTeacherModal(t)}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/60 hover:border-emerald-500/50 cursor-pointer transition-all flex items-start gap-2.5 group"
                    >
                      <EmployeeAvatar
                        photoUrl={t.photo_url}
                        gender={t.gender}
                        name={t.name_bn}
                        variant="square"
                        className="w-10 h-10 rounded-lg border-emerald-200 dark:border-emerald-800"
                        imgClassName="w-full h-full object-cover object-top group-hover:scale-105 transition-transform"
                      />
                      <div className="overflow-hidden space-y-0.5 flex-1">
                        <h5 className="font-bold text-xs text-slate-900 dark:text-white truncate group-hover:text-emerald-600 transition-colors">
                          {t.name_bn}
                        </h5>
                        <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold truncate">
                          {t.designation}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate font-medium">
                          <Award className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                          <span>{t.qualification}</span>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-2">
                <button
                  onClick={() => {
                    setSelectedAcademicDept(dept.id);
                    setAcademicSubTab('classes');
                  }}
                  className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 flex items-center gap-1"
                >
                  <span>শ্রেণি তালিকা দেখুন</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => {
                    setApplyForm((prev) => ({
                      ...prev,
                      department_id: dept.id,
                      class_id: deptClasses[0]?.id || prev.class_id,
                    }));
                    setActiveTab('apply');
                  }}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>অনলাইন আবেদন</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
