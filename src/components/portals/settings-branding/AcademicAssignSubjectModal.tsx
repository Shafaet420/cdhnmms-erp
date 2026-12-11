import React, { useState } from 'react';
import { useERP } from '../../../context/ERPContext';
import { useAcademic } from '../../../context/AcademicContext';

interface AcademicAssignSubjectModalProps {
  classId: string;
  onClose: () => void;
}

export const AcademicAssignSubjectModal: React.FC<AcademicAssignSubjectModalProps> = ({
  classId,
  onClose,
}) => {
  const { showToast } = useERP();
  const { classes, subjects, addSubject, deleteSubject } = useAcademic();

  const [modalSubCode, setModalSubCode] = useState('');
  const [modalSubBn, setModalSubBn] = useState('');
  const [modalSubEn, setModalSubEn] = useState('');

  const classSubjects = subjects.filter((s) => s.class_id === classId || s.class_id === 'all');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden border border-slate-200 dark:border-slate-700 flex flex-col max-h-[90vh]">
        <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
          <div>
            <h3 className="text-lg font-bold text-slate-800 dark:text-white">
              {classes.find((c) => c.id === classId)?.name_bn} - এর বিষয়সমূহ
            </h3>
            <p className="text-xs text-slate-500 mt-1">এই শ্রেণির জন্য নির্দিষ্ট বিষয় যোগ করুন বা মুছে ফেলুন</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-6">
          {/* Add Subject Quick Form */}
          <div className="bg-emerald-50 dark:bg-emerald-900/20 p-4 rounded-xl border border-emerald-100 dark:border-emerald-800/30">
            <h4 className="text-sm font-semibold text-emerald-800 dark:text-emerald-400 mb-3 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-emerald-200 dark:bg-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-300 text-xs">
                +
              </span>
              নতুন বিষয় যুক্ত করুন
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">কোড (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={modalSubCode}
                  onChange={(e) => setModalSubCode(e.target.value)}
                  placeholder="e.g. 101"
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">নাম (বাংলা)</label>
                <input
                  type="text"
                  value={modalSubBn}
                  onChange={(e) => setModalSubBn(e.target.value)}
                  placeholder="উদাঃ বাংলা ১ম"
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">নাম (ইংরেজি)</label>
                <input
                  type="text"
                  value={modalSubEn}
                  onChange={(e) => setModalSubEn(e.target.value)}
                  placeholder="e.g. Bangla 1st"
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                onClick={() => {
                  if (!modalSubBn.trim()) {
                    showToast('বাংলা নাম দেওয়া আবশ্যক।', 'error');
                    return;
                  }

                  addSubject({
                    code: modalSubCode.trim(),
                    name_bn: modalSubBn.trim(),
                    name_en: modalSubEn.trim(),
                    class_id: classId,
                    total_marks: 100,
                    pass_marks: 33,
                  });

                  setModalSubCode('');
                  setModalSubBn('');
                  setModalSubEn('');
                }}
                className="px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors shadow-sm"
              >
                যুক্ত করুন
              </button>
            </div>
          </div>

          {/* Assigned Subjects List */}
          <div>
            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-3">নির্ধারিত বিষয়সমূহ</h4>
            <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-xs">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-[11px] uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="px-4 py-2">কোড</th>
                    <th className="px-4 py-2">বিষয় (বাংলা)</th>
                    <th className="px-4 py-2">বিষয় (ইংরেজি)</th>
                    <th className="px-4 py-2 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700 bg-white dark:bg-slate-800">
                  {classSubjects.map((subject) => (
                    <tr key={subject.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors text-sm">
                      <td className="px-4 py-2 text-slate-600 dark:text-slate-400 font-medium">
                        {subject.code || '-'}
                        {subject.class_id === 'all' && (
                          <span className="ml-2 inline-block px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 rounded text-[9px] font-bold">
                            সাধারণ
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-slate-800 dark:text-slate-200 font-semibold">{subject.name_bn}</td>
                      <td className="px-4 py-2 text-slate-600 dark:text-slate-400">{subject.name_en}</td>
                      <td className="px-4 py-2 text-right space-x-2">
                        {subject.class_id !== 'all' ? (
                          <button
                            onClick={() => {
                              deleteSubject(subject.id);
                            }}
                            className="text-red-500 hover:text-red-600 text-xs font-medium cursor-pointer"
                          >
                            ডিলিট
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400">অপরিবর্তনযোগ্য</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {classSubjects.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-slate-400 text-xs">
                        এই শ্রেণির জন্য কোনো বিষয় পাওয়া যায়নি।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
