import React from 'react';
import {
  Download,
  Edit2,
  Eye,
  FileCheck2,
  Filter,
  GraduationCap,
  Phone,
  Plus,
  Printer,
  QrCode,
  Search,
  Trash2,
} from 'lucide-react';
import { Institution, Student } from '../../../types';
import { toDialablePhoneNumber } from '../../../utils/phoneUtils';
import { printElement } from '../../../utils/printUtils';
import { getDefaultStudentPhoto } from './studentManagementHelpers';
import { toBengaliDigits } from '../../../utils/numberValidation';
import { StudentSortMode } from '../../../utils/studentSort';

interface StudentDirectoryHeaderAndTableProps {
  institution: Institution;
  totalStudentsCount: number;
  filteredStudentsCount: number;
  paginatedStudents: Student[];
  classes: any[];
  departments: any[];
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  selectedClassFilter: string;
  setSelectedClassFilter: (val: string) => void;
  sortBy: StudentSortMode;
  setSortBy: (mode: StudentSortMode) => void;
  safePage: number;
  totalPages: number;
  pageSize: number;
  setPageSize: (size: number) => void;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  onExportCSV: () => void;
  onExportPDF: () => void;
  onOpenAddModal: () => void;
  onOpenProfile: (std: Student) => void;
  onOpenEdit: (std: Student) => void;
  onOpenIdCard: (std: Student) => void;
  onOpenTCConfirm: (std: Student) => void;
  canManageStudents?: boolean;
  canDeleteStudent: (std: Student) => boolean;
  onDeleteStudent: (std: Student) => void;
}

export const StudentDirectoryHeaderAndTable: React.FC<StudentDirectoryHeaderAndTableProps> = ({
  institution,
  totalStudentsCount,
  filteredStudentsCount,
  paginatedStudents,
  classes,
  departments,
  searchQuery,
  setSearchQuery,
  selectedClassFilter,
  setSelectedClassFilter,
  sortBy,
  setSortBy,
  safePage,
  totalPages,
  pageSize,
  setPageSize,
  setCurrentPage,
  onExportCSV,
  onExportPDF,
  onOpenAddModal,
  onOpenProfile,
  onOpenEdit,
  onOpenIdCard,
  onOpenTCConfirm,
  canManageStudents = true,
  canDeleteStudent,
  onDeleteStudent,
}) => {
  return (
    <>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              শিক্ষার্থী ব্যবস্থাপনা মডিউল (Student Management)
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            মোট শিক্ষার্থী: <strong className="text-emerald-600 font-mono tabular-nums">{totalStudentsCount} জন</strong> ·{' '}
            {canManageStudents
              ? 'স্বয়ংক্রিয় স্টুডেন্ট আইডি ও রোল নম্বর জেনারেটর সক্রিয়'
              : 'রিড-অনলি একাডেমিক ভিউ (তথ্য সম্পাদনা কেবল অনুমোদিত স্টাফের জন্য)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onExportCSV}
            className="px-3 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            onClick={onExportPDF}
            className="px-3 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
          <button
            onClick={() =>
              printElement(
                document.getElementById('student-list-print-area'),
                `শিক্ষার্থী তালিকা - ${institution.name_bn}`
              )
            }
            className="px-3 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer no-print whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>তালিকা প্রিন্ট</span>
          </button>

          {canManageStudents && (
            <button
              onClick={onOpenAddModal}
              className="px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন শিক্ষার্থী ভর্তি</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="নাম, রোল, স্টুডেন্ট আইডি অথবা মোবাইল দিয়ে খুঁজুন..."
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400 shrink-0" />
          <select
            value={selectedClassFilter}
            onChange={(e) => setSelectedClassFilter(e.target.value)}
            className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
          >
            <option value="all">সকল শ্রেণি (All Classes)</option>
            {classes.map((cls) => {
              const dept = cls.department ? departments.find((d) => d.id === cls.department) : null;
              return (
                <option key={cls.id} value={cls.id}>
                  {cls.name_bn} {dept ? `(${dept.name_bn})` : ''}
                </option>
              );
            })}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as StudentSortMode)}
            aria-label="শিক্ষার্থীর ক্রম নির্বাচন"
            className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
          >
            <option value="roll">ক্রম: রোল নং</option>
            <option value="id">ক্রম: আইডি নং</option>
          </select>
        </div>
      </div>

      {/* Students Data Table (Desktop) & Mobile Smart Card View (< 640px) */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden shadow-xs">
        {/* Mobile Touch-Friendly Card View (< 640px) */}
        <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-700/60">
          {paginatedStudents.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">কোনো শিক্ষার্থী পাওয়া যায়নি</div>
          ) : (
            paginatedStudents.map((std, idx) => {
              const serialNo = toBengaliDigits((safePage - 1) * pageSize + idx + 1);
              const classObj = classes.find((c) => c.id === std.class_id);
              return (
                <div key={`mob-std-${std.id}`} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={std.photo_url || getDefaultStudentPhoto(std.gender)}
                        alt={std.name_bn || 'Student'}
                        className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = getDefaultStudentPhoto('Male');
                        }}
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white text-xs truncate flex items-center gap-1.5">
                          <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-extrabold shrink-0">
                            {serialNo}
                          </span>
                          <span className="truncate">{std.name_bn}</span>
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {classObj?.name_bn || std.class_id} • রোল: {std.roll_no}
                        </p>
                        <span className="inline-block mt-1 font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded text-[10px] border border-emerald-200 dark:border-emerald-800">
                          {std.student_id}
                        </span>
                      </div>
                    </div>

                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 shrink-0">
                      {std.blood_group}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
                    <a
                      href={`tel:${toDialablePhoneNumber(std.mobile)}`}
                      className="flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{std.mobile}</span>
                    </a>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onOpenProfile(std)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>প্রোফাইল</span>
                      </button>
                      <button
                        onClick={() => onOpenIdCard(std)}
                        className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-slate-700 text-blue-700 dark:text-blue-300 text-[11px] font-bold flex items-center gap-1"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>আইডি</span>
                      </button>
                      {canManageStudents && (
                        <>
                          <button
                            onClick={() => onOpenEdit({ ...std })}
                            className="p-1.5 rounded-lg bg-amber-50 dark:bg-slate-700 text-amber-700 dark:text-amber-300"
                            title="সম্পাদনা"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onOpenTCConfirm(std)}
                            className="p-1.5 rounded-lg bg-purple-50 dark:bg-slate-700 text-purple-700 dark:text-purple-300"
                            title="ছাড়পত্র (TC)"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {canDeleteStudent(std) && (
                        <button
                          type="button"
                          onClick={() => onDeleteStudent(std)}
                          className="p-1.5 rounded-lg bg-rose-50 dark:bg-slate-700 text-rose-600 dark:text-rose-300 cursor-pointer"
                          title="রিসাইকেল বিনে স্থানান্তর"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table View (>= 640px) */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="p-3.5 text-center w-14">ক্রমিক</th>
                <th className="p-3.5">শিক্ষার্থীর তথ্য ও ছবি</th>
                <th className="p-3.5">স্টুডেন্ট আইডি</th>
                <th className="p-3.5">শ্রেণি ও শাখা</th>
                <th className="p-3.5 text-center">রোল</th>
                <th className="p-3.5">অভিভাবক ও যোগাযোগ</th>
                <th className="p-3.5 text-center">রক্তের গ্রুপ</th>
                <th className="p-3.5 text-center">অবস্থা</th>
                <th className="p-3.5 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {paginatedStudents.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    কোনো শিক্ষার্থী পাওয়া যায়নি
                  </td>
                </tr>
              ) : (
                paginatedStudents.map((std, idx) => {
                  const serialNo = toBengaliDigits((safePage - 1) * pageSize + idx + 1);
                  const classObj = classes.find((c) => c.id === std.class_id);
                  return (
                    <tr key={std.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors">
                      <td className="p-3.5 text-center font-bold text-slate-500 dark:text-slate-400">
                        {serialNo}
                      </td>
                      <td className="p-3.5 flex items-center gap-3">
                        <img
                          src={std.photo_url || getDefaultStudentPhoto(std.gender)}
                          alt={std.name_bn || 'Student'}
                          className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = getDefaultStudentPhoto('Male');
                          }}
                        />
                        <div className="flex items-center gap-2">
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white text-xs">{std.name_bn}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{std.name_en}</p>
                          </div>
                          {canManageStudents && (
                            <button
                              onClick={() => onOpenEdit(std)}
                              className="p-1 rounded-md text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-700"
                              title="সম্পাদনা করুন"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="p-3.5">
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded text-[11px] border border-emerald-200 dark:border-emerald-800">
                          {std.student_id}
                        </span>
                      </td>

                      <td className="p-3.5 font-medium text-slate-800 dark:text-slate-200">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{classObj?.name_bn || std.class_id}</span>
                          {classObj?.department && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                              {departments.find((d) => d.id === classObj.department)?.name_bn || 'বিভাগ'}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 block">
                          শাখা: {std.section_id} • শিফট: {std.shift}
                        </span>
                      </td>

                      <td className="p-3.5 text-center font-bold text-slate-900 dark:text-white">{std.roll_no}</td>

                      <td className="p-3.5 text-slate-600 dark:text-slate-300">
                        <div className="flex items-center gap-1 text-[11px]">
                          <Phone className="w-3 h-3 text-emerald-600" />
                          <a
                            href={`tel:${toDialablePhoneNumber(std.mobile)}`}
                            className="font-mono font-bold hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline cursor-pointer"
                            title="মোবাইলের ডায়ালারে কল করতে চাপ দিন"
                          >
                            {std.mobile}
                          </a>
                        </div>
                        <span className="text-[10px] text-slate-400 block truncate max-w-[140px]">
                          {std.present_address}
                        </span>
                      </td>

                      <td className="p-3.5 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                          {std.blood_group}
                        </span>
                      </td>

                      <td className="p-3.5 text-center">
                        {std.status === 'inactive' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            নিষ্ক্রিয় (Inactive)
                          </span>
                        ) : std.status === 'suspended' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            স্থগিত (Suspended)
                          </span>
                        ) : std.status === 'graduated' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                            প্রাক্তন (Alumni)
                          </span>
                        ) : std.status === 'transferred' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                            ছাড়পত্রপ্রাপ্ত (TC)
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            সক্রিয় (Active)
                          </span>
                        )}
                      </td>

                      <td className="p-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => onOpenProfile(std)}
                            title="ডিজিটাল প্রোফাইল দেখুন"
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-700"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canManageStudents && (
                            <button
                              onClick={() => onOpenEdit({ ...std })}
                              title="তথ্য সম্পাদন করুন"
                              className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-700"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => onOpenIdCard(std)}
                            title="আইডি কার্ড প্রিন্ট"
                            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-700"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                          {canManageStudents && (
                            <button
                              onClick={() => onOpenTCConfirm(std)}
                              title="ছাড়পত্র (TC) ইস্যু করুন"
                              className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-700"
                            >
                              <FileCheck2 className="w-4 h-4" />
                            </button>
                          )}
                          {canDeleteStudent(std) && (
                            <button
                              type="button"
                              onClick={() => onDeleteStudent(std)}
                              title="রিসাইকেল বিনে স্থানান্তর (Delete)"
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Smart Pagination Footer */}
        <div className="px-4 py-3 bg-slate-50/80 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
            <span>
              দেখানো হচ্ছে{' '}
              <strong className="text-slate-900 dark:text-white">
                {filteredStudentsCount === 0 ? 0 : (safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, filteredStudentsCount)}
              </strong>{' '}
              (মোট {filteredStudentsCount} জন)
            </span>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <label className="flex items-center gap-1.5">
              <span>প্রতি পেজে:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs"
              >
                <option value={25}>২৫ জন</option>
                <option value={50}>৫০ জন</option>
                <option value={100}>১০০ জন</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-1.5 self-end sm:self-auto">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold disabled:opacity-40 cursor-pointer"
            >
              পূর্ববর্তী
            </button>
            <span className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold font-mono">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold disabled:opacity-40 cursor-pointer"
            >
              পরবর্তী
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
