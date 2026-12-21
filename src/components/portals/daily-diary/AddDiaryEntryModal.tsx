import React from 'react';
import { BookOpen, X } from 'lucide-react';
import { AcademicClass } from '../../../types';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface AddDiaryEntryModalProps {
  isOpen: boolean;
  canAddOrEditDiary: boolean;
  isMadrasa: boolean;
  currentClass?: AcademicClass;
  classes: AcademicClass[];
  selectedDate: string;
  setSelectedDate: (val: string) => void;
  newSubjectName: string;
  setNewSubjectName: (val: string) => void;
  newTeacherName: string;
  setNewTeacherName: (val: string) => void;
  newPeriodNo: number;
  setNewPeriodNo: (val: number) => void;
  newUrgency: 'normal' | 'important' | 'exam_prep';
  setNewUrgency: (val: 'normal' | 'important' | 'exam_prep') => void;
  newClasswork: string;
  setNewClasswork: (val: string) => void;
  newHomework: string;
  setNewHomework: (val: string) => void;
  newReferencePage: string;
  setNewReferencePage: (val: string) => void;
  newTeacherNote: string;
  setNewTeacherNote: (val: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void | Promise<void>;
}

export const AddDiaryEntryModal: React.FC<AddDiaryEntryModalProps> = ({
  isOpen,
  canAddOrEditDiary,
  isMadrasa,
  currentClass,
  classes,
  selectedDate,
  setSelectedDate,
  newSubjectName,
  setNewSubjectName,
  newTeacherName,
  setNewTeacherName,
  newPeriodNo,
  setNewPeriodNo,
  newUrgency,
  setNewUrgency,
  newClasswork,
  setNewClasswork,
  newHomework,
  setNewHomework,
  newReferencePage,
  setNewReferencePage,
  newTeacherNote,
  setNewTeacherNote,
  onClose,
  onSubmit,
}) => {
  const { isSubmitting, runWithLock } = useSubmitLock();

  if (!canAddOrEditDiary || !isOpen) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runWithLock(() => onSubmit(e));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <BookOpen size={20} className="text-emerald-600" />
            <h4 className="font-bold text-base text-slate-900 dark:text-white">
              দৈনিক পাঠ (ডাইরী) যুক্ত করুন
            </h4>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1 font-semibold">শ্রেণি</label>
              <input
                type="text"
                disabled
                value={currentClass?.name_bn || classes[0]?.name_bn || 'প্রযোজ্য শ্রেণি'}
                className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl font-bold text-slate-700 dark:text-slate-300"
              />
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1 font-semibold">তারিখ</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1 font-semibold">বিষয়ের নাম *</label>
              <input
                type="text"
                required
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder={isMadrasa ? 'যেমন: কুরআনুল কারীম ও তাজবীদ / বাংলা' : 'যেমন: বাংলা সাহিত্য / গণিত / ইংরেজি'}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1 font-semibold">শিক্ষকের নাম *</label>
              <input
                type="text"
                required
                value={newTeacherName}
                onChange={(e) => setNewTeacherName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1 font-semibold">পিরিয়ড নম্বর</label>
              <select
                value={newPeriodNo}
                onChange={(e) => setNewPeriodNo(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-white"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((num) => (
                  <option key={num} value={num}>
                    পিরিয়ড {num}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1 font-semibold">গুরুত্ব / ধরণ</label>
              <select
                value={newUrgency}
                onChange={(e) => setNewUrgency(e.target.value as 'normal' | 'important' | 'exam_prep')}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-white"
              >
                <option value="normal">সাধারণ পাঠ (Normal)</option>
                <option value="important">জরুরি হোমওয়ার্ক (Important)</option>
                <option value="exam_prep">পরীক্ষার প্রস্তুতি (Exam Prep)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1 font-semibold">
              শ্রেণিকক্ষের পাঠ (আজ যা পড়ানো হয়েছে) *
            </label>
            <textarea
              required
              rows={2}
              value={newClasswork}
              onChange={(e) => setNewClasswork(e.target.value)}
              placeholder="আজ শ্রেণিকক্ষে কি কি পড়ানো হয়েছে তা সংক্ষেপে লিখুন..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-white resize-none"
            />
          </div>

          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1 font-semibold">
              বাড়ির কাজ / হোমওয়ার্ক (আগামীকালের পড়া) *
            </label>
            <textarea
              required
              rows={2}
              value={newHomework}
              onChange={(e) => setNewHomework(e.target.value)}
              placeholder="বাড়ির কাজের সম্পূর্ণ নির্দেশনা লিখুন..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-white resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1 font-semibold">পৃষ্ঠা / অনুশীলনী নম্বর</label>
              <input
                type="text"
                value={newReferencePage}
                onChange={(e) => setNewReferencePage(e.target.value)}
                placeholder="যেমন: পৃষ্ঠা ৩৬, অনু: ৪.১"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1 font-semibold">শিক্ষকের বিশেষ নোট</label>
              <input
                type="text"
                value={newTeacherNote}
                onChange={(e) => setNewTeacherNote(e.target.value)}
                placeholder="অভিভাবকদের জন্য নির্দেশনা..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isSubmitting}
              label="ডাইরী প্রকাশ করুন"
              loadingLabel="প্রকাশ হচ্ছে..."
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-xs"
            />
          </div>
        </form>
      </div>
    </div>
  );
};
