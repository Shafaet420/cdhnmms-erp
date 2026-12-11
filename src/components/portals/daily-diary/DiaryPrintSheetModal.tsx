import React from 'react';
import { Printer, X } from 'lucide-react';
import { AcademicClass, DailyDiaryItem, Institution, Student } from '../../../types';
import { getBengaliWeekday, resolveDiarySignatureForStudent } from './dailyDiaryHelpers';

interface DiaryPrintSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPrint: () => void;
  institution: Institution;
  isMadrasa: boolean;
  student?: Student;
  activeStudentKey?: string;
  currentClass?: AcademicClass;
  classes: AcademicClass[];
  selectedDate: string;
  dateDiaries: DailyDiaryItem[];
}

export const DiaryPrintSheetModal: React.FC<DiaryPrintSheetModalProps> = ({
  isOpen,
  onClose,
  onPrint,
  institution,
  isMadrasa,
  student,
  activeStudentKey,
  currentClass,
  classes,
  selectedDate,
  dateDiaries,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto text-slate-900">
        {/* Modal Controls */}
        <div className="flex items-center justify-between pb-3 border-b print:hidden">
          <div className="flex items-center gap-2">
            <Printer className="text-emerald-700 w-5 h-5" />
            <h4 className="font-bold text-base">দৈনিক পাঠ ডাইরী শিট (প্রিন্ট প্রিভিউ)</h4>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onPrint}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Printer size={15} />
              প্রিন্ট করুন
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Printable Sheet Body */}
        <div
          id="daily-diary-print-sheet"
          className="p-6 border-2 border-emerald-800 rounded-xl bg-white space-y-5 print-area erp-a4-single-page print:p-0 print:border-0 print:rounded-none"
        >
          {/* Institutional Header */}
          <div className="text-center space-y-1 pb-4 border-b-2 border-emerald-800">
            <h2 className="text-2xl font-bold text-emerald-900">{institution.name_bn}</h2>
            <p className="text-xs text-slate-600">{institution.address_bn || institution.address || ''} • মোবাইল: {institution.phone || ''}</p>
            <div className="inline-block mt-2 px-4 py-1 bg-emerald-800 text-white text-xs font-bold rounded-full">
              শিক্ষার্থী দৈনিক পাঠ ও বাড়ির কাজ বিবরণী (Class Diary)
            </div>
          </div>

          {/* Student & Class Meta */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 bg-slate-50 rounded-lg text-xs font-medium border border-slate-200">
            <div>
              <span className="text-slate-500 block">শিক্ষার্থীর নাম:</span>
              <strong className="text-slate-900">{student?.name_bn || 'সকল শিক্ষার্থী'}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">আইডি ও রোল:</span>
              <strong className="text-slate-900">{student?.student_id ? `${student.student_id} (রোল: ${student.roll_no || '--'})` : 'শ্রেণি ডাইরী'}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">শ্রেণি ও শাখা:</span>
              <strong className="text-slate-900">{currentClass?.name_bn || classes[0]?.name_bn || 'প্রযোজ্য শ্রেণি'} ({student?.section_id || 'ক'})</strong>
            </div>
            <div>
              <span className="text-slate-500 block">ডাইরীর তারিখ:</span>
              <strong className="text-slate-900">{selectedDate} ({getBengaliWeekday(selectedDate)})</strong>
            </div>
          </div>

          {/* Subject Diary Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse border border-slate-300">
              <thead className="bg-emerald-800 text-white">
                <tr>
                  <th className="border border-emerald-700 p-2.5 text-center w-12">পিরিয়ড</th>
                  <th className="border border-emerald-700 p-2.5 text-left w-36">বিষয় ও শিক্ষক</th>
                  <th className="border border-emerald-700 p-2.5 text-left">শ্রেণিকক্ষের পাঠ (Classwork)</th>
                  <th className="border border-emerald-700 p-2.5 text-left">বাড়ির কাজ (Homework)</th>
                  <th className="border border-emerald-700 p-2.5 text-center w-20">পৃষ্ঠা</th>
                  <th className="border border-emerald-700 p-2.5 text-center w-24">শিক্ষক স্বাক্ষর</th>
                  <th className="border border-emerald-700 p-2.5 text-center w-24">অভিভাবক স্বাক্ষর</th>
                </tr>
              </thead>
              <tbody>
                {dateDiaries.map((diary, i) => (
                  <tr key={diary.id} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                    <td className="border border-slate-300 p-2 text-center font-bold">
                      {diary.period_no || i + 1}
                    </td>
                    <td className="border border-slate-300 p-2">
                      <p className="font-bold text-slate-900">{diary.subject_name}</p>
                      <p className="text-[10px] text-slate-500">{diary.teacher_name}</p>
                    </td>
                    <td className="border border-slate-300 p-2 leading-relaxed">
                      {diary.classwork}
                    </td>
                    <td className="border border-slate-300 p-2 leading-relaxed font-medium text-slate-900">
                      {diary.homework}
                      {diary.teacher_note && (
                        <p className="text-[10px] text-emerald-800 mt-1 italic">
                          * {diary.teacher_note}
                        </p>
                      )}
                    </td>
                    <td className="border border-slate-300 p-2 text-center font-mono">
                      {diary.reference_page || '--'}
                    </td>
                    <td className="border border-slate-300 p-2 text-center">
                      <span className="font-serif italic text-emerald-900 text-xs">স্বাক্ষরিত</span>
                    </td>
                    <td className="border border-slate-300 p-2 text-center">
                      {resolveDiarySignatureForStudent(diary, activeStudentKey, student).guardian_signed ? (
                        <span className="text-emerald-700 font-bold">✓ স্বাক্ষরিত</span>
                      ) : (
                        <span className="text-slate-300">দস্তখত</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Signature Footer */}
          <div className="pt-10 grid grid-cols-3 gap-6 text-center text-xs">
            <div className="space-y-1">
              <div className="border-t border-slate-400 pt-1 font-bold text-slate-800">
                শ্রেণি শিক্ষকের স্বাক্ষর
              </div>
              <p className="text-[10px] text-slate-500">তারিখসহ অনুমোদন</p>
            </div>
            <div className="space-y-1">
              <div className="border-t border-slate-400 pt-1 font-bold text-slate-800">
                অভিভাবকের স্বাক্ষর
              </div>
              <p className="text-[10px] text-slate-500">গৃহশিক্ষণ ও তদারকি নিশ্চিতকরণ</p>
            </div>
            <div className="space-y-1">
              <div className="border-t border-slate-400 pt-1 font-bold text-slate-800">
                {isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক'}
              </div>
              <p className="text-[10px] text-slate-500">{institution.principal_name}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
