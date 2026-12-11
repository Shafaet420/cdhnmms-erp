import React, { useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { useAcademic } from '../../../context/AcademicContext';

export const AcademicSubjectsPanel: React.FC = () => {
  const { showToast } = useERP();
  const { departments, classes, subjects, addSubject, updateSubject, deleteSubject } = useAcademic();

  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [subjectFormClass, setSubjectFormClass] = useState('all');
  const [subjectFormCode, setSubjectFormCode] = useState('');
  const [subjectFormNameBn, setSubjectFormNameBn] = useState('');
  const [subjectFormNameEn, setSubjectFormNameEn] = useState('');
  const [subjectFilterClass, setSubjectFilterClass] = useState('all');

  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editSubjectNameBn, setEditSubjectNameBn] = useState('');
  const [editSubjectNameEn, setEditSubjectNameEn] = useState('');
  const [editSubjectCode, setEditSubjectCode] = useState('');
  const [pendingDeleteSubject, setPendingDeleteSubject] = useState<{
    id: string;
    name: string;
    code?: string;
    className: string;
  } | null>(null);

  const filteredSubjects = subjects.filter(
    (s) => subjectFilterClass === 'all' || s.class_id === subjectFilterClass || s.class_id === 'all'
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">সকল বিষয় (Subjects)</h4>
          <select
            value={subjectFilterClass}
            onChange={(e) => setSubjectFilterClass(e.target.value)}
            className="px-2 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            <option value="all">সব ক্লাস</option>
            {departments.map((dept) => (
              <optgroup key={dept.id} label={dept.name_bn}>
                {classes
                  .filter((c) => c.department === dept.id)
                  .map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name_bn}
                    </option>
                  ))}
              </optgroup>
            ))}
            <optgroup label="অন্যান্য (বিভাগ বিহীন)">
              {classes
                .filter((c) => !c.department)
                .map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name_bn}
                  </option>
                ))}
            </optgroup>
          </select>
        </div>
        <button
          onClick={() => setShowSubjectForm(!showSubjectForm)}
          className="px-3 py-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-lg text-xs font-medium border border-emerald-200 transition-colors whitespace-nowrap"
        >
          {showSubjectForm ? '- বাতিল করুন' : '+ নতুন বিষয় যোগ করুন'}
        </button>
      </div>

      {showSubjectForm && (
        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-1">ক্লাস নির্বাচন</label>
              <select
                value={subjectFormClass}
                onChange={(e) => setSubjectFormClass(e.target.value)}
                className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
              >
                <option value="all">সাধারণ (সব ক্লাস)</option>
                {departments.map((dept) => (
                  <optgroup key={dept.id} label={dept.name_bn}>
                    {classes
                      .filter((c) => c.department === dept.id)
                      .map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name_bn}
                        </option>
                      ))}
                  </optgroup>
                ))}
                <optgroup label="অন্যান্য (বিভাগ বিহীন)">
                  {classes
                    .filter((c) => !c.department)
                    .map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name_bn}
                      </option>
                    ))}
                </optgroup>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-1">কোড (ঐচ্ছিক)</label>
              <input
                type="text"
                placeholder="e.g. 101"
                value={subjectFormCode}
                onChange={(e) => setSubjectFormCode(e.target.value)}
                className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-1">নাম (বাংলা)</label>
              <input
                type="text"
                placeholder="উদাঃ বাংলা ১ম"
                value={subjectFormNameBn}
                onChange={(e) => setSubjectFormNameBn(e.target.value)}
                className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-1">নাম (ইংরেজি)</label>
              <input
                type="text"
                placeholder="e.g. Bangla 1st"
                value={subjectFormNameEn}
                onChange={(e) => setSubjectFormNameEn(e.target.value)}
                className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              onClick={() => {
                if (!subjectFormNameBn.trim()) {
                  showToast('বাংলা নাম দেওয়া আবশ্যক।', 'error');
                  return;
                }
                addSubject({
                  code: subjectFormCode.trim(),
                  name_bn: subjectFormNameBn.trim(),
                  name_en: subjectFormNameEn.trim(),
                  class_id: subjectFormClass,
                  total_marks: 100,
                  pass_marks: 33,
                });
                setSubjectFormCode('');
                setSubjectFormNameBn('');
                setSubjectFormNameEn('');
                setShowSubjectForm(false);
              }}
              className="px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors"
            >
              যুক্ত করুন
            </button>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-xs">
        <div className="max-h-[300px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-[11px] uppercase tracking-wider font-semibold sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3">ক্লাস</th>
                <th className="px-4 py-3">কোড</th>
                <th className="px-4 py-3">বিষয় (বাংলা)</th>
                <th className="px-4 py-3">বিষয় (ইংরেজি)</th>
                <th className="px-4 py-3 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filteredSubjects.map((subject) => (
                <tr key={subject.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors text-sm">
                  <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400 font-medium text-[11px]">
                    {subject.class_id === 'all' ? 'সব ক্লাস' : classes.find((c) => c.id === subject.class_id)?.name_bn || 'অজানা'}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400 font-medium">
                    {editingSubjectId === subject.id ? (
                      <input
                        type="text"
                        value={editSubjectCode}
                        onChange={(e) => setEditSubjectCode(e.target.value)}
                        className="px-2 py-1 text-xs border rounded-lg bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 w-24 font-mono"
                        placeholder="কোড"
                      />
                    ) : (
                      subject.code || '-'
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200 font-semibold">
                    {editingSubjectId === subject.id ? (
                      <input
                        type="text"
                        value={editSubjectNameBn}
                        onChange={(e) => setEditSubjectNameBn(e.target.value)}
                        className="px-2 py-1 text-xs border rounded-lg bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 w-full"
                        placeholder="বাংলা নাম"
                      />
                    ) : (
                      subject.name_bn
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                    {editingSubjectId === subject.id ? (
                      <input
                        type="text"
                        value={editSubjectNameEn}
                        onChange={(e) => setEditSubjectNameEn(e.target.value)}
                        className="px-2 py-1 text-xs border rounded-lg bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 w-full"
                        placeholder="English Name"
                      />
                    ) : (
                      subject.name_en || '-'
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right space-x-2">
                    {editingSubjectId === subject.id ? (
                      <>
                        <button
                          onClick={() => {
                            if (!editSubjectNameBn.trim()) {
                              showToast('বিষয়ের বাংলা নাম আবশ্যক।', 'error');
                              return;
                            }
                            updateSubject(subject.id, {
                              code: editSubjectCode.trim(),
                              name_bn: editSubjectNameBn.trim(),
                              name_en: editSubjectNameEn.trim(),
                            });
                            setEditingSubjectId(null);
                          }}
                          className="text-emerald-600 hover:text-emerald-700 text-xs font-bold cursor-pointer"
                        >
                          সংরক্ষণ
                        </button>
                        <span className="text-slate-300 dark:text-slate-600">|</span>
                        <button
                          onClick={() => setEditingSubjectId(null)}
                          className="text-slate-500 hover:text-slate-700 text-xs font-medium cursor-pointer"
                        >
                          বাতিল
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => {
                            setEditingSubjectId(subject.id);
                            setEditSubjectCode(subject.code || '');
                            setEditSubjectNameBn(subject.name_bn || '');
                            setEditSubjectNameEn(subject.name_en || '');
                          }}
                          className="text-emerald-600 hover:text-emerald-700 text-xs font-medium cursor-pointer"
                        >
                          এডিট
                        </button>
                        <span className="text-slate-300 dark:text-slate-600">|</span>
                        <button
                          onClick={() => {
                            const className =
                              subject.class_id === 'all'
                                ? 'সব ক্লাস'
                                : classes.find((c) => c.id === subject.class_id)?.name_bn || 'অজানা শ্রেণি';
                            setPendingDeleteSubject({
                              id: subject.id,
                              name: subject.name_bn || subject.name_en || 'বিষয়',
                              code: subject.code,
                              className,
                            });
                          }}
                          className="text-red-500 hover:text-red-600 text-xs font-medium cursor-pointer"
                        >
                          ডিলিট
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {filteredSubjects.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-400 text-xs">
                    কোনো বিষয় পাওয়া যায়নি।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Subject Delete Confirmation Modal */}
      {pendingDeleteSubject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setPendingDeleteSubject(null)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  বিষয় মুছে ফেলার নিশ্চিতকরণ
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setPendingDeleteSubject(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 text-xs text-slate-600 dark:text-slate-300 space-y-2">
              <p>
                আপনি কি নিশ্চিতভাবে{' '}
                <strong className="text-slate-900 dark:text-white">
                  “{pendingDeleteSubject.name}”
                  {pendingDeleteSubject.code ? ` (${pendingDeleteSubject.code})` : ''}
                </strong>{' '}
                বিষয়টি মুছে ফেলতে চান?
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                সংশ্লিষ্ট শ্রেণি: <strong>{pendingDeleteSubject.className}</strong>। মুছে ফেললে নতুন পরীক্ষার নম্বর ও রুটিনে বিষয়টি আর দেখাবে না।
              </p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteSubject(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteSubject(pendingDeleteSubject.id);
                  setPendingDeleteSubject(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>মুছে ফেলুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
