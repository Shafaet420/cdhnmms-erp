import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  Layers,
  Users,
} from 'lucide-react';
import { AcademicSubTab, ApplyFormState, PublicWebsiteTab } from './types';
import { PublicAcademicDepartmentsPanel } from './PublicAcademicDepartmentsPanel';
import { PublicAcademicClassesPanel } from './PublicAcademicClassesPanel';
import {
  PublicAcademicCurriculumPanel,
  PublicAcademicExamsPanel,
} from './PublicAcademicCurriculumExamsPanel';
import { PublicAcademicTeachersPanel } from './PublicAcademicTeachersPanel';
import { PublicAcademicRoutinesPanel } from './PublicAcademicRoutinesPanel';

interface PublicAcademicTabProps {
  institution: any;
  instDepartments: any[];
  instClasses: any[];
  instSubjects: any[];
  instRoutines: any[];
  totalSeats: number;
  activeTeachers: any[];
  academicSubTab: AcademicSubTab;
  setAcademicSubTab: (tab: AcademicSubTab) => void;
  selectedAcademicDept: string;
  setSelectedAcademicDept: (deptId: string) => void;
  teacherSearchQuery: string;
  setTeacherSearchQuery: (q: string) => void;
  selectedTeacherDept: string;
  setSelectedTeacherDept: (dept: string) => void;
  setSelectedTeacherModal: (teacher: any) => void;
  setApplyForm: React.Dispatch<React.SetStateAction<ApplyFormState>>;
  setActiveTab: (tab: PublicWebsiteTab) => void;
}

export const PublicAcademicTab: React.FC<PublicAcademicTabProps> = ({
  institution,
  instDepartments,
  instClasses,
  instSubjects,
  instRoutines,
  totalSeats,
  activeTeachers,
  academicSubTab,
  setAcademicSubTab,
  selectedAcademicDept,
  setSelectedAcademicDept,
  teacherSearchQuery,
  setTeacherSearchQuery,
  selectedTeacherDept,
  setSelectedTeacherDept,
  setSelectedTeacherModal,
  setApplyForm,
  setActiveTab,
}) => {
  const [selectedClassForRoutine, setSelectedClassForRoutine] = useState<string>('');
  const [selectedClassForSubject, setSelectedClassForSubject] = useState<string>('all');

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-8 animate-in fade-in duration-300">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-8">
        {/* Header & Database Sync Info */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-slate-100 dark:border-slate-800 pb-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-emerald-600" />
                একাডেমিক কাঠামো ও পাঠ্যক্রম
              </span>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                ডাটাবেজ সিঙ্কড
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {institution.name_bn}-এর একাডেমিক তথ্য ও সিলেবাস
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
              প্রতিষ্ঠান প্রশাসন ও সেটিংস ডাটাবেজ থেকে সরাসরি সম্প্রচারিত বিভাগ, শ্রেণি কাঠামো, বিষয়ভিত্তিক পাঠ্যক্রম ও ক্লাস রুটিনের হালনাগাদ তথ্য।
            </p>
          </div>

          {/* Quick Settings Badges */}
          <div className="flex flex-wrap sm:flex-col gap-2 shrink-0 bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium">সেশন:</span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400 font-mono">
                {institution.current_session || '২০২৬'}
              </span>
              {institution.hijri_session && (
                <span className="text-[11px] text-slate-500 font-mono">
                  ({institution.hijri_session})
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium">মূল্যায়ন পদ্ধতি:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200 text-[11px]">
                {institution.semester_mode === '2-semester'
                  ? '২ সেমিস্টার মোড'
                  : institution.semester_mode === '3-semester'
                  ? '৩ সেমিস্টার মোড'
                  : '৪ সেমিস্টার মোড'}
              </span>
            </div>
            {institution.eiin_or_reg_no && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400 font-medium">রেজি/EIIN:</span>
                <span className="font-bold text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                  {institution.eiin_or_reg_no}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Academic KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/40 text-center">
            <span className="text-xl sm:text-2xl font-black text-emerald-700 dark:text-emerald-300 font-mono block">
              {instDepartments.length}
            </span>
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">মোট বিভাগ</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/40 text-center">
            <span className="text-xl sm:text-2xl font-black text-amber-700 dark:text-amber-300 font-mono block">
              {instClasses.length}
            </span>
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">পাঠদান শ্রেণি</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/40 border border-teal-100 dark:border-teal-900/40 text-center">
            <span className="text-xl sm:text-2xl font-black text-teal-700 dark:text-teal-300 font-mono block">
              {totalSeats}
            </span>
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">মোট ধারণক্ষমতা</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/40 text-center">
            <span className="text-xl sm:text-2xl font-black text-blue-700 dark:text-blue-300 font-mono block">
              {activeTeachers.length}
            </span>
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">বিজ্ঞ শিক্ষকবৃন্দ</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-purple-50/70 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-900/40 text-center col-span-2 sm:col-span-1">
            <span className="text-xl sm:text-2xl font-black text-purple-700 dark:text-purple-300 font-mono block">
              {instSubjects.length}
            </span>
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">পাঠ্য বিষয়</span>
          </div>
        </div>

        {/* Sub-Tabs Navigation */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
          <button
            onClick={() => setAcademicSubTab('departments')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              academicSubTab === 'departments'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>বিভাগসমূহ ({instDepartments.length})</span>
          </button>
          <button
            onClick={() => setAcademicSubTab('classes')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              academicSubTab === 'classes'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>শ্রেণি ও আসন ({instClasses.length})</span>
          </button>
          <button
            onClick={() => setAcademicSubTab('curriculum')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              academicSubTab === 'curriculum'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>পাঠ্যক্রম ও বিষয় ({instSubjects.length})</span>
          </button>
          <button
            onClick={() => setAcademicSubTab('teachers')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              academicSubTab === 'teachers'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>শিক্ষকমণ্ডলী ও অনুষদ ({activeTeachers.length})</span>
          </button>
          <button
            onClick={() => setAcademicSubTab('routines')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              academicSubTab === 'routines'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>ক্লাস রুটিন ও সময়সূচী</span>
          </button>
          <button
            onClick={() => setAcademicSubTab('exams')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              academicSubTab === 'exams'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>পরীক্ষা ও সেমিস্টার পদ্ধতি</span>
          </button>
        </div>

        {academicSubTab === 'departments' && (
          <PublicAcademicDepartmentsPanel
            instDepartments={instDepartments}
            instClasses={instClasses}
            activeTeachers={activeTeachers}
            setSelectedAcademicDept={setSelectedAcademicDept}
            setSelectedTeacherDept={setSelectedTeacherDept}
            setAcademicSubTab={setAcademicSubTab}
            setSelectedTeacherModal={setSelectedTeacherModal}
            setApplyForm={setApplyForm}
            setActiveTab={setActiveTab}
          />
        )}

        {academicSubTab === 'classes' && (
          <PublicAcademicClassesPanel
            instDepartments={instDepartments}
            instClasses={instClasses}
            instSubjects={instSubjects}
            activeTeachers={activeTeachers}
            selectedAcademicDept={selectedAcademicDept}
            setSelectedAcademicDept={setSelectedAcademicDept}
            setSelectedClassForRoutine={setSelectedClassForRoutine}
            setSelectedClassForSubject={setSelectedClassForSubject}
            setAcademicSubTab={setAcademicSubTab}
            setApplyForm={setApplyForm}
            setActiveTab={setActiveTab}
          />
        )}

        {academicSubTab === 'curriculum' && (
          <PublicAcademicCurriculumPanel
            instClasses={instClasses}
            instSubjects={instSubjects}
            activeTeachers={activeTeachers}
            selectedClassForSubject={selectedClassForSubject}
            setSelectedClassForSubject={setSelectedClassForSubject}
          />
        )}

        {academicSubTab === 'teachers' && (
          <PublicAcademicTeachersPanel
            instDepartments={instDepartments}
            instClasses={instClasses}
            activeTeachers={activeTeachers}
            teacherSearchQuery={teacherSearchQuery}
            setTeacherSearchQuery={setTeacherSearchQuery}
            selectedTeacherDept={selectedTeacherDept}
            setSelectedTeacherDept={setSelectedTeacherDept}
            setSelectedTeacherModal={setSelectedTeacherModal}
          />
        )}

        {academicSubTab === 'routines' && (
          <PublicAcademicRoutinesPanel
            institution={institution}
            instClasses={instClasses}
            instRoutines={instRoutines}
            activeTeachers={activeTeachers}
            selectedClassForRoutine={selectedClassForRoutine}
            setSelectedClassForRoutine={setSelectedClassForRoutine}
          />
        )}

        {academicSubTab === 'exams' && (
          <PublicAcademicExamsPanel institution={institution} setActiveTab={setActiveTab} />
        )}
      </div>
    </main>
  );
};
