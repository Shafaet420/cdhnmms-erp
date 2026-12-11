import React from 'react';
import {
  CheckCircle2,
  FileCheck2,
  FileText,
  GraduationCap,
  MessageSquare,
  QrCode,
  Users,
} from 'lucide-react';
import { Institution } from '../../../types';

interface PerspectiveSwitcherAndHeroProps {
  institution: Institution;
  isGuardianMode: boolean;
  setPerspectiveMode: (mode: 'guardian' | 'student') => void;
  showAllSiblingsDemo: boolean;
  setShowAllSiblingsDemo: React.Dispatch<React.SetStateAction<boolean>>;
  siblingChildren: any[];
  studentsCount: number;
  activeStudent: any;
  classes: any[];
  invoices: any[];
  fatherName: string;
  guardianMobile: string;
  className: string;
  isPresentToday: boolean;
  todayAttRecord: any;
  latestNotification: any;
  onSelectChild: (childId: string, childName: string) => void;
  onOpenIdQrModal: () => void;
  navigateToStudentTab: (tab: any) => void;
}

export const PerspectiveSwitcherAndHero: React.FC<PerspectiveSwitcherAndHeroProps> = ({
  institution,
  isGuardianMode,
  setPerspectiveMode,
  showAllSiblingsDemo,
  setShowAllSiblingsDemo,
  siblingChildren,
  studentsCount,
  activeStudent,
  classes,
  invoices,
  fatherName,
  guardianMobile,
  className,
  isPresentToday,
  todayAttRecord,
  latestNotification,
  onSelectChild,
  onOpenIdQrModal,
  navigateToStudentTab,
}) => {
  return (
    <>
      {/* 1. TOP ROLE PERSPECTIVE BAR & MULTI-CHILD ONE-CLICK SWITCHER */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
              {isGuardianMode ? <Users className="w-5 h-5" /> : <GraduationCap className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{institution.name_bn}</span>
                <span aria-hidden="true">·</span>
                <span>শিক্ষাবর্ষ {institution.current_session || '২০২৬'}</span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                {isGuardianMode
                  ? `অভিভাবক স্মার্ট কমান্ড ড্যাশবোর্ড (${fatherName})`
                  : `শিক্ষার্থী স্মার্ট একাডেমিক ড্যাশবোর্ড`}
              </h2>
            </div>
          </div>

          {/* Role Mode Switcher & Multi-Child Demo Toggle */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {siblingChildren.length < 2 && studentsCount > 1 && (
              <button
                type="button"
                onClick={() => setShowAllSiblingsDemo((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {showAllSiblingsDemo ? 'একক সন্তান ভিউ' : `একাধিক সন্তান সুইচার (${Math.min(studentsCount, 3)})`}
              </button>
            )}

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
              <button
                type="button"
                onClick={() => setPerspectiveMode('student')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  !isGuardianMode
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                শিক্ষার্থী ভিউ
              </button>
              <button
                type="button"
                onClick={() => setPerspectiveMode('guardian')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isGuardianMode
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                অভিভাবক ভিউ
              </button>
            </div>
          </div>
        </div>

        {/* One-Click Multi-Child Selector Cards */}
        {siblingChildren.length > 1 ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                সন্তান নির্বাচন করুন (এক ক্লিকে প্রোফাইল, হাজিরা ও ফি পরিবর্তন হবে)
              </span>
              <span className="font-mono tabular-nums">মোট সন্তান: {siblingChildren.length} জন</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {siblingChildren.map((child) => {
                const isSelected = child.id === activeStudent.id;
                const childCls = classes.find((c) => c.id === child.class_id);
                const childDue = invoices
                  .filter(
                    (inv) =>
                      (inv.student_id === child.id || inv.student_id === child.student_id) &&
                      inv.status !== 'Paid'
                  )
                  .reduce((s, i) => s + Number(i.due_amount || i.total_amount || 0), 0);

                return (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => onSelectChild(child.id, child.name_bn)}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-600 dark:border-emerald-500 shadow-2xs'
                        : 'bg-slate-50/60 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-700 shrink-0 border border-slate-300 dark:border-slate-600">
                        <img
                          src={child.photo_url}
                          alt={child.name_bn}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {child.name_bn}
                          </span>
                          {isSelected && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          <span className="truncate">{childCls?.name_bn || 'শ্রেণি'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">রোল {child.roll_no}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`text-xs font-mono font-bold tabular-nums block ${
                          childDue > 0
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {childDue > 0 ? `বকেয়া ৳${childDue}` : 'ফি পরিশোধিত'}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                        {child.student_id}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <span>অভিভাবক: <strong className="text-slate-900 dark:text-slate-200">{fatherName}</strong></span>
              <span aria-hidden="true">·</span>
              <span>মোবাইল: <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-200">{guardianMobile}</strong></span>
              <span aria-hidden="true">·</span>
              <span>সক্রিয় শিক্ষার্থী: <strong className="text-emerald-700 dark:text-emerald-400">{activeStudent.name_bn}</strong></span>
            </div>
            {latestNotification && (
              <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium truncate max-w-md">
                সর্বশেষ বার্তা: {latestNotification.title}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. HERO STUDENT IDENTITY & QUICK PORTAL DEEP-LINK BANNER */}
      <div className="bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 text-white rounded-2xl p-5 sm:p-7 border border-emerald-800/40 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Student Profile Identity */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 min-w-0">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-emerald-900/60 border-2 border-emerald-400/50 shrink-0 flex items-center justify-center relative">
              <img
                src={activeStudent.photo_url}
                alt={activeStudent.name_bn}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>

            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-200/90">
                <span className="font-mono tabular-nums">আইডি: {activeStudent.student_id}</span>
                <span aria-hidden="true">·</span>
                <span>{className}</span>
                <span aria-hidden="true">·</span>
                <span>শাখা: {activeStudent.section_id || 'ক'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">রোল: {activeStudent.roll_no}</span>
                {activeStudent.blood_group && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">রক্তের গ্রুপ: {activeStudent.blood_group}</span>
                  </>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                {activeStudent.name_bn}
              </h1>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 pt-0.5">
                <span className="flex items-center gap-1.5 text-emerald-300 font-semibold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {isPresentToday
                    ? `আজ উপস্থিত (${todayAttRecord?.in_time || '০৮:০৫ AM'})`
                    : 'আজকের হাজিরা পেন্ডিং'}
                </span>
                <span aria-hidden="true">·</span>
                <span>পিতা: {fatherName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">জরুরি যোগাযোগ: {guardianMobile}</span>
              </div>
            </div>
          </div>

          {/* 1-Click Portal Deep-Link Actions */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenIdQrModal}
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/15 transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <QrCode className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>ডিজিটাল আইডি ও QR</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToStudentTab('admit_card')}
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/15 transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileCheck2 className="w-4 h-4 text-amber-300 shrink-0" />
              <span>প্রবেশপত্র</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToStudentTab('documents')}
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/15 transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText className="w-4 h-4 text-sky-300 shrink-0" />
              <span>সনদ ও ডকুমেন্ট</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToStudentTab('messages')}
              className="px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>শিক্ষক মেসেজিং</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
