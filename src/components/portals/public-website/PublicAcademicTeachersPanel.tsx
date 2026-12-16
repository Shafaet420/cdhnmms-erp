import React from 'react';
import {
  BookOpen,
  Search,
  ChevronRight,
  GraduationCap,
  Users,
  Award,
} from 'lucide-react';
import { EmployeeAvatar } from '../../common/EmployeeAvatar';

interface PublicAcademicTeachersPanelProps {
  instDepartments: any[];
  instClasses: any[];
  activeTeachers: any[];
  teacherSearchQuery: string;
  setTeacherSearchQuery: (q: string) => void;
  selectedTeacherDept: string;
  setSelectedTeacherDept: (dept: string) => void;
  setSelectedTeacherModal: (teacher: any) => void;
}

export const PublicAcademicTeachersPanel: React.FC<PublicAcademicTeachersPanelProps> = ({
  instDepartments,
  instClasses,
  activeTeachers,
  teacherSearchQuery,
  setTeacherSearchQuery,
  selectedTeacherDept,
  setSelectedTeacherDept,
  setSelectedTeacherModal,
}) => {
  const deptOptions = Array.from(
    new Set([
      ...instDepartments.map((d) => d.name_bn),
      ...activeTeachers.map((t) => t.department).filter(Boolean),
    ])
  );

  const isDeptSelected = (dName: string) => {
    if (selectedTeacherDept === dName) return true;
    if (!selectedTeacherDept || selectedTeacherDept === 'all') return false;
    const s = selectedTeacherDept.toLowerCase();
    const d = dName.toLowerCase();
    return d === s || d.includes(s) || s.includes(d);
  };

  const q = teacherSearchQuery.toLowerCase().trim();
  const filtered = activeTeachers.filter((t) => {
    let matchDept = selectedTeacherDept === 'all';
    if (!matchDept) {
      const s = selectedTeacherDept.toLowerCase();
      const tDept = (t.department || '').toLowerCase();
      const teachesInSelectedDept = t.assigned_classes?.some((cid: string) => {
        const clsObj = instClasses.find((c) => c.id === cid);
        const dObj = instDepartments.find((d) => d.id === clsObj?.department);
        return dObj && (dObj.name_bn.toLowerCase().includes(s) || s.includes(dObj.name_bn.toLowerCase()));
      });

      matchDept =
        tDept === s ||
        tDept.includes(s) ||
        s.includes(tDept) ||
        Boolean(teachesInSelectedDept);
    }

    const matchQuery =
      !q ||
      t.name_bn.toLowerCase().includes(q) ||
      (t.name_en && t.name_en.toLowerCase().includes(q)) ||
      t.designation.toLowerCase().includes(q) ||
      t.qualification.toLowerCase().includes(q) ||
      t.department.toLowerCase().includes(q);
    return matchDept && matchQuery;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-emerald-600" />
            শিক্ষকমণ্ডলী ও অনুষদ পরিষদ (Faculty & Teachers)
          </h3>
          <p className="text-xs text-slate-500">
            ডাটাবেজ থেকে সরাসরি সম্প্রচারিত সকল সম্মানিত শিক্ষকের নাম, পদবী, শিক্ষাগত যোগ্যতা ও বিভাগ সংক্রান্ত বিবরণ।
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="শিক্ষকের নাম, পদবী বা যোগ্যতা..."
            value={teacherSearchQuery}
            onChange={(e) => setTeacherSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>
      </div>

      {/* Department Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5 pb-2">
        <button
          onClick={() => setSelectedTeacherDept('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
            selectedTeacherDept === 'all'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
          }`}
        >
          সকল শিক্ষক ({activeTeachers.length})
        </button>
        {deptOptions.map((dept) => {
          const active = isDeptSelected(dept);
          return (
            <button
              key={dept}
              onClick={() => setSelectedTeacherDept(dept)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                active
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {dept}
            </button>
          );
        })}
      </div>

      {/* Teachers Grid */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center text-slate-400 space-y-2 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
          <Users className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
          <p className="font-bold text-sm">কোনো শিক্ষক পাওয়া যায়নি</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
          {filtered.map((t) => (
            <div
              key={t.id}
              onClick={() => setSelectedTeacherModal(t)}
              className={`bg-white dark:bg-slate-800/90 rounded-2xl border overflow-hidden shadow-xs hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between ${
                t.is_principal
                  ? 'border-amber-400/80 dark:border-amber-500/60 ring-1 ring-amber-400/30 hover:border-amber-500'
                  : 'border-slate-200 dark:border-slate-700 hover:border-emerald-500/50'
              }`}
            >
              <div>
                <div className="relative aspect-[4/4.2] sm:aspect-auto sm:h-52 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <EmployeeAvatar
                    photoUrl={t.photo_url}
                    gender={t.gender}
                    name={t.name_bn}
                    variant="card"
                    className="w-full h-full border-0"
                    imgClassName="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                  />
                  {t.is_principal ? (
                    <div className="absolute top-2 right-2 px-2.5 py-0.5 rounded-full bg-amber-600 text-white text-[9px] sm:text-[10px] font-bold shadow-xs flex items-center gap-1">
                      <Award className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      <span>প্রতিষ্ঠান প্রধান</span>
                    </div>
                  ) : (
                    <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[9px] sm:text-[10px] font-bold shadow-xs">
                      সক্রিয় অনুষদ
                    </div>
                  )}
                  <div className="absolute bottom-2 left-2 px-1.5 sm:px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-white text-[9px] sm:text-[10px] font-mono">
                    ID: {t.teacher_id}
                  </div>
                </div>

                <div className="p-3 sm:p-5 space-y-2 sm:space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 truncate max-w-full">
                      {t.department}
                    </span>
                    {t.experience_years !== undefined &&
                      t.experience_years !== null &&
                      Number.isFinite(Number(t.experience_years)) && (
                        <span className="text-[9px] sm:text-[10px] text-slate-400 font-medium">
                          {t.experience_years} বছর অভিজ্ঞতা
                        </span>
                      )}
                  </div>

                  <div>
                    <h4 className="font-bold text-xs sm:text-base text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors line-clamp-1">
                      {t.name_bn}
                    </h4>
                    <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                      {t.name_en}
                    </p>
                    <div className="mt-1 sm:mt-1.5 inline-block px-2 sm:px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 font-bold text-[10px] sm:text-xs line-clamp-1">
                      {t.designation}
                    </div>
                  </div>

                  <div className="p-2 sm:p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 space-y-1 sm:space-y-1.5">
                    <div className="flex items-start gap-1.5 sm:gap-2">
                      <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 block uppercase">
                          শিক্ষাগত যোগ্যতা
                        </span>
                        <span className="font-bold text-slate-800 dark:text-slate-200 text-[10px] sm:text-xs line-clamp-1">
                          {t.qualification}
                        </span>
                      </div>
                    </div>

                    {t.assigned_subjects && t.assigned_subjects.length > 0 && (
                      <div className="hidden sm:flex items-start gap-2 pt-1 border-t border-slate-200/50 dark:border-slate-700/50 text-[11px]">
                        <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span className="text-slate-600 dark:text-slate-300 truncate">
                          পাঠদান: {t.assigned_subjects.join(', ')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-3 pb-3 sm:px-5 sm:pb-5 pt-0">
                <button
                  type="button"
                  className="w-full py-1.5 sm:py-2 bg-slate-100 dark:bg-slate-700 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-600 text-slate-700 dark:text-slate-200 rounded-xl text-[10px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1"
                >
                  <span>প্রোফাইল দেখুন</span>
                  <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
