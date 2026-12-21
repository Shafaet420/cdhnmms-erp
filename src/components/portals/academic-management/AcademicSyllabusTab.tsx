import React from 'react';
import { Plus, Sparkles, Trash2, X } from 'lucide-react';
import { SyllabusItem } from './academicManagementHelpers';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface AcademicSyllabusTabProps {
  currentInstId: string;
  sessionLabel: string;
  classes: any[];
  subjects: any[];
  teachers: any[];
  selectedClassId: string;
  setSelectedClassId: (id: string) => void;
  syllabusList: SyllabusItem[];
  setSyllabusList: React.Dispatch<React.SetStateAction<SyllabusItem[]>>;
  showAddSyllabusModal: boolean;
  setShowAddSyllabusModal: (open: boolean) => void;
  newSyllabusChapter: string;
  setNewSyllabusChapter: (val: string) => void;
  newSyllabusTopics: string;
  setNewSyllabusTopics: (val: string) => void;
  newSyllabusTargetDate: string;
  setNewSyllabusTargetDate: (val: string) => void;
  newSyllabusSubjectId: string;
  setNewSyllabusSubjectId: (val: string) => void;
  newSyllabusTeacherName: string;
  setNewSyllabusTeacherName: (val: string) => void;
  showToast: (msg: string, type?: any) => void;
}

export const AcademicSyllabusTab: React.FC<AcademicSyllabusTabProps> = ({
  currentInstId,
  sessionLabel,
  classes,
  subjects,
  teachers,
  selectedClassId,
  setSelectedClassId,
  syllabusList,
  setSyllabusList,
  showAddSyllabusModal,
  setShowAddSyllabusModal,
  newSyllabusChapter,
  setNewSyllabusChapter,
  newSyllabusTopics,
  setNewSyllabusTopics,
  newSyllabusTargetDate,
  setNewSyllabusTargetDate,
  newSyllabusSubjectId,
  setNewSyllabusSubjectId,
  newSyllabusTeacherName,
  setNewSyllabusTeacherName,
  showToast,
}) => {
  const { isSubmitting, runWithLock } = useSubmitLock();

  const filteredSyllabus = syllabusList.filter((item) => {
    const matchClass = selectedClassId === 'all' || item.class_id === selectedClassId;
    return matchClass;
  });

  const completedCount = filteredSyllabus.filter((s) => s.status === 'Completed').length;
  const totalCount = filteredSyllabus.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const handleToggleStatus = (id: string, newStatus: 'Completed' | 'In Progress' | 'Upcoming') => {
    setSyllabusList((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: newStatus } : s))
    );
    showToast(
      `পাঠের স্থিতি আপডেট করা হয়েছে: ${
        newStatus === 'Completed' ? 'সম্পন্ন' : newStatus === 'In Progress' ? 'চলমান' : 'আসন্ন'
      }`,
      'success'
    );
  };

  const handleDeleteSyllabus = (id: string) => {
    setSyllabusList((prev) => prev.filter((s) => s.id !== id));
    showToast('সিলেবাস অধ্যায় মুছে ফেলা হয়েছে।', 'info');
  };

  const handleOpenAddModal = () => {
    const targetClsId = selectedClassId === 'all' ? classes[0]?.id || '' : selectedClassId;
    const matchingSubjects = subjects.filter(
      (s) => s.class_id === targetClsId || s.class_id === 'all'
    );
    if (matchingSubjects.length > 0 && !matchingSubjects.some((s) => s.id === newSyllabusSubjectId)) {
      setNewSyllabusSubjectId(matchingSubjects[0].id);
    }
    if (!newSyllabusTeacherName && teachers[0]?.name_bn) {
      setNewSyllabusTeacherName(teachers[0].name_bn);
    }
    setShowAddSyllabusModal(true);
  };

  const handleAddSyllabus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSyllabusChapter.trim()) {
      showToast('অধ্যায়ের নাম পূরণ করুন।', 'error');
      return;
    }

    await runWithLock(() => {
      const targetClsId = selectedClassId === 'all' ? classes[0]?.id || '' : selectedClassId;
      const matchingSubjects = subjects.filter(
        (s) => s.class_id === targetClsId || s.class_id === 'all'
      );
      const resolvedSubId =
        newSyllabusSubjectId && subjects.some((s) => s.id === newSyllabusSubjectId)
          ? newSyllabusSubjectId
          : matchingSubjects[0]?.id || subjects[0]?.id || 'sub-01';

      const newItem: SyllabusItem = {
        id: `syl-${Date.now()}`,
        institution_id: currentInstId,
        class_id: targetClsId,
        subject_id: resolvedSubId,
        chapter_title: newSyllabusChapter.trim(),
        topics: newSyllabusTopics.trim() || 'সাধারণ পাঠ ও বাড়ির কাজ',
        target_date: newSyllabusTargetDate || new Date().toISOString().split('T')[0],
        status: 'Upcoming',
        teacher_name: newSyllabusTeacherName || teachers[0]?.name_bn || 'দায়িত্বপ্রাপ্ত শিক্ষক',
        notes: 'নতুন যুক্ত সিলেবাস পাঠ',
      };

      setSyllabusList((prev) => [...prev, newItem]);
      setNewSyllabusChapter('');
      setNewSyllabusTopics('');
      setNewSyllabusTargetDate('');
      setShowAddSyllabusModal(false);
      showToast('নতুন সিলেবাস অধ্যায় সফলভাবে যুক্ত হয়েছে।', 'success');
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Stats & Progress Bar */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-600" />
              <span>সিলেবাস অগ্রগতি ও ট্র্যাকিং মেট্রিক্স</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              টার্ম পরীক্ষার পূর্বে পাঠ্যসূচির সম্পূর্ণতা পর্যবেক্ষণ ও শিক্ষক সমন্বয়
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenAddModal}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন অধ্যায় / পাঠ যোগ করুন</span>
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2 pt-2">
          <div className="flex justify-between items-center text-xs font-bold">
            <span className="text-slate-700 dark:text-slate-300">
              সামগ্রিক সিলেবাস সম্পন্নতা ({completedCount} / {totalCount} টি পাঠ সম্পন্ন)
            </span>
            <span className="text-emerald-700 dark:text-emerald-400 font-mono text-sm">
              {progressPercent}%
            </span>
          </div>
          <div className="w-full h-3 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-600 rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-500">শ্রেণি ফিল্টার:</span>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="p-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
          >
            <option value="all">সকল শ্রেণি</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name_bn}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          প্রদর্শিত হচ্ছে: {filteredSyllabus.length} টি পাঠ পরিকল্পনা
        </div>
      </div>

      {/* Syllabus Chapters List */}
      {filteredSyllabus.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 p-10 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            এই শ্রেণির জন্য এখনো কোনো সিলেবাস অধ্যায় যুক্ত হয়নি
          </p>
          <p className="text-xs text-slate-400">
            নতুন অধ্যায় যুক্ত করুন অথবা &ldquo;সকল শ্রেণি&rdquo; নির্বাচন করুন।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredSyllabus.map((item) => {
            const itemClass = classes.find((c) => c.id === item.class_id);
            const itemSub = subjects.find((s) => s.id === item.subject_id);

            return (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3 relative hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                        {itemClass?.name_bn || classes[0]?.name_bn || 'প্রযোজ্য শ্রেণি'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                        {itemSub?.name_bn || subjects[0]?.name_bn || 'পাঠ্য বিষয়'}
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                      {item.chapter_title}
                    </h4>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                      item.status === 'Completed'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : item.status === 'In Progress'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {item.status === 'Completed'
                      ? 'সম্পন্ন'
                      : item.status === 'In Progress'
                      ? 'চলমান'
                      : 'আসন্ন'}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300">{item.topics}</p>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 flex flex-wrap items-center justify-between text-[11px] text-slate-500 gap-2">
                  <div>
                    শিক্ষক: <span className="font-bold text-slate-700 dark:text-slate-300">{item.teacher_name}</span>
                  </div>
                  <div>
                    টার্গেট: <span className="font-mono font-bold text-emerald-600">{item.target_date}</span>
                  </div>
                </div>

                {/* Status Toggle & Delete Controls */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-slate-400">স্থিতি পরিবর্তন:</span>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(item.id, 'Completed')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        item.status === 'Completed'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 hover:bg-emerald-50 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      সম্পন্ন
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(item.id, 'In Progress')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        item.status === 'In Progress'
                          ? 'bg-amber-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 hover:bg-amber-50 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      চলমান
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(item.id, 'Upcoming')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        item.status === 'Upcoming'
                          ? 'bg-slate-800 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      আসন্ন
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteSyllabus(item.id)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    title="অধ্যায় মুছে ফেলুন"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Syllabus Modal */}
      {showAddSyllabusModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-600" />
                <span>নতুন অধ্যায় / পাঠ পরিকল্পনা যুক্ত করুন</span>
              </h3>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowAddSyllabusModal(false)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form noValidate onSubmit={handleAddSyllabus} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">পাঠ্য বিষয় *</label>
                  <select
                    value={newSyllabusSubjectId}
                    onChange={(e) => setNewSyllabusSubjectId(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold"
                  >
                    {(selectedClassId === 'all'
                      ? subjects
                      : subjects.filter((s) => s.class_id === selectedClassId || s.class_id === 'all')
                    ).map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name_bn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">দায়িত্বপ্রাপ্ত শিক্ষক</label>
                  <select
                    value={newSyllabusTeacherName}
                    onChange={(e) => setNewSyllabusTeacherName(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold"
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.name_bn}>
                        {t.name_bn}
                      </option>
                    ))}
                    {teachers.length === 0 && (
                      <option value="দায়িত্বপ্রাপ্ত শিক্ষক">দায়িত্বপ্রাপ্ত শিক্ষক</option>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">অধ্যায়ের নাম ও শিরোনাম *</label>
                <input
                  type="text"
                  required
                  placeholder="যেমন: ৩য় অধ্যায়: সূরার অর্থ ও মুখস্থকরণ"
                  value={newSyllabusChapter}
                  onChange={(e) => setNewSyllabusChapter(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">বিস্তারিত টপিক / পাঠের বিষয়বস্তু</label>
                <textarea
                  rows={3}
                  placeholder="শিক্ষার্থীদের যে বিষয়গুলো শেখানো হবে..."
                  value={newSyllabusTopics}
                  onChange={(e) => setNewSyllabusTopics(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">টার্গেট সমাপ্তির তারিখ</label>
                <input
                  type="date"
                  value={newSyllabusTargetDate}
                  onChange={(e) => setNewSyllabusTargetDate(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setShowAddSyllabusModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 disabled:opacity-50"
                >
                  বাতিল
                </button>
                <ActionSubmitButton
                  isSubmitting={isSubmitting}
                  label="সংরক্ষণ করুন"
                  loadingLabel="সংরক্ষণ হচ্ছে..."
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
                />
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
