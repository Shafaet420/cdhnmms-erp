import React from 'react';
import {
  Phone,
  BookOpen,
  Search,
  ChevronRight,
  GraduationCap,
  Users,
  Award,
} from 'lucide-react';
import { EmployeeAvatar } from '../../common/EmployeeAvatar';

interface PublicTeachersTabProps {
  institution: any;
  isMadrasa: boolean;
  instDepartments: any[];
  instClasses: any[];
  activeTeachers: any[];
  teacherSearchQuery: string;
  setTeacherSearchQuery: (q: string) => void;
  selectedTeacherDept: string;
  setSelectedTeacherDept: (dept: string) => void;
  setSelectedTeacherModal: (teacher: any) => void;
}

export const PublicTeachersTab: React.FC<PublicTeachersTabProps> = ({
  institution,
  isMadrasa,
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
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-8 animate-in fade-in duration-300">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          <div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-emerald-600" />
              আমাদের সম্মানিত শিক্ষকবৃন্দ ও অনুষদ
            </span>
            <h2 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {isMadrasa ? 'দক্ষ ও নিবেদিতপ্রাণ ওলামায়ে কেরাম ও শিক্ষক পরিষদ' : 'দক্ষ ও নিবেদিতপ্রাণ শিক্ষক ও প্রশিক্ষক পরিষদ'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {institution.name_bn}-এর সকল সক্রিয় শিক্ষকের নাম, পদবী, শিক্ষাগত যোগ্যতা ও বিভাগ সংক্রান্ত পূর্ণাঙ্গ তথ্য।
            </p>
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="শিক্ষকের নাম বা যোগ্যতা লিখুন..."
              value={teacherSearchQuery}
              onChange={(e) => setTeacherSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        {/* Department Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pb-2">
          <button
            onClick={() => setSelectedTeacherDept('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              selectedTeacherDept === 'all'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            সকল বিভাগ ({activeTeachers.length})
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
          <div className="p-12 text-center text-slate-400 space-y-2">
            <Users className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700" />
            <p className="font-bold text-sm">কোনো শিক্ষক পাওয়া যায়নি</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
            {filtered.map((teacher) => (
              <div
                key={teacher.id}
                onClick={() => setSelectedTeacherModal(teacher)}
                className={`bg-white dark:bg-slate-900 rounded-2xl border overflow-hidden shadow-xs hover:shadow-md transition-all cursor-pointer group flex flex-col ${
                  teacher.is_principal
                    ? 'border-amber-400/80 dark:border-amber-500/60 ring-1 ring-amber-400/30 hover:border-amber-500'
                    : 'border-slate-200 dark:border-slate-800 hover:border-emerald-500/50'
                }`}
              >
                <div className="relative aspect-[4/4.2] sm:aspect-auto sm:h-52 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <EmployeeAvatar
                    photoUrl={teacher.photo_url}
                    gender={teacher.gender}
                    name={teacher.name_bn}
                    variant="card"
                    className="w-full h-full border-0"
                    imgClassName="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                  />
                  {teacher.is_principal ? (
                    <div className="absolute top-2 right-2 px-2.5 py-0.5 rounded-full bg-amber-600 text-white text-[9px] sm:text-[10px] font-bold shadow-xs flex items-center gap-1">
                      <Award className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      <span>{isMadrasa ? 'মুহতামিম / প্রধান' : 'প্রতিষ্ঠান প্রধান'}</span>
                    </div>
                  ) : (
                    <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[9px] sm:text-[10px] font-bold shadow-xs">
                      {teacher.status === 'active' ? 'সক্রিয় অনুষদ' : teacher.status}
                    </div>
                  )}
                  <div className="absolute bottom-2 left-2 px-1.5 sm:px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-white text-[9px] sm:text-[10px] font-mono">
                    ID: {teacher.teacher_id}
                  </div>
                </div>

                <div className="p-3 sm:p-5 space-y-2 sm:space-y-3 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 truncate max-w-full">
                        {teacher.department}
                      </span>
                      {teacher.experience_years !== undefined &&
                        teacher.experience_years !== null &&
                        Number.isFinite(Number(teacher.experience_years)) && (
                          <span className="text-[9px] sm:text-[10px] text-slate-400 font-medium">
                            {teacher.experience_years} বছর অভিজ্ঞতা
                          </span>
                        )}
                    </div>

                    <h3 className="font-bold text-xs sm:text-base text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors mt-1.5 sm:mt-2 line-clamp-1">
                      {teacher.name_bn}
                    </h3>
                    <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 font-sans line-clamp-1">
                      {teacher.name_en}
                    </p>
                    <p className="text-[10px] sm:text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5 sm:mt-1 line-clamp-1">
                      {teacher.designation}
                    </p>
                  </div>

                  <div className="space-y-1.5 sm:space-y-2 pt-2 sm:pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div className="flex items-start gap-1.5 sm:gap-2 text-slate-700 dark:text-slate-300">
                      <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 block">
                          শিক্ষাগত যোগ্যতা:
                        </span>
                        <span className="font-medium text-slate-800 dark:text-slate-200 text-[10px] sm:text-xs line-clamp-1">
                          {teacher.qualification}
                        </span>
                      </div>
                    </div>

                    {teacher.assigned_subjects && teacher.assigned_subjects.length > 0 && (
                      <div className="hidden sm:flex items-start gap-2 text-slate-600 dark:text-slate-400 text-[11px]">
                        <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span className="truncate">পাঠদান: {teacher.assigned_subjects.join(', ')}</span>
                      </div>
                    )}

                    <div className="pt-1.5 sm:pt-2 flex items-center justify-between gap-1">
                      <span className="text-[10px] sm:text-[11px] text-slate-400 flex items-center gap-1 font-mono truncate">
                        <Phone className="w-3 h-3 shrink-0" />
                        <span className="truncate">{teacher.mobile || institution?.phone || 'অফিসে যোগাযোগ করুন'}</span>
                      </span>
                      <span className="text-[10px] sm:text-xs font-bold text-emerald-700 dark:text-emerald-400 group-hover:underline flex items-center gap-0.5 shrink-0">
                        <span>বিস্তারিত</span>
                        <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
};
