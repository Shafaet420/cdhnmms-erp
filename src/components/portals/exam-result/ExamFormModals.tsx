import React, { useEffect, useState } from 'react';
import { Edit2, Plus, X } from 'lucide-react';

interface ExamFormModalsProps {
  institution: any;
  showAddExamModal: boolean;
  setShowAddExamModal: (show: boolean) => void;
  showEditExamModal: boolean;
  setShowEditExamModal: (show: boolean) => void;
  editingExam: any;
  setEditingExam: (exam: any) => void;
  addExam: (payload: any) => Promise<any> | any;
  updateExam: (id: string, payload: any) => Promise<boolean> | void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const ExamFormModals: React.FC<ExamFormModalsProps> = ({
  institution,
  showAddExamModal,
  setShowAddExamModal,
  showEditExamModal,
  setShowEditExamModal,
  editingExam,
  setEditingExam,
  addExam,
  updateExam,
  showToast,
}) => {
  // Add custom exam local state
  const [newExamTitleBn, setNewExamTitleBn] = useState('');
  const [newExamTitleEn, setNewExamTitleEn] = useState('');
  const [newExamType, setNewExamType] = useState('Term-1');
  const [newExamSession, setNewExamSession] = useState(
    institution?.current_session || new Date().getFullYear().toString()
  );
  const [newExamStartDate, setNewExamStartDate] = useState('');
  const [newExamEndDate, setNewExamEndDate] = useState('');
  const [isSubmittingExam, setIsSubmittingExam] = useState(false);

  useEffect(() => {
    if (showAddExamModal) {
      setNewExamSession(institution?.current_session || new Date().getFullYear().toString());
    }
  }, [showAddExamModal, institution?.current_session]);

  // Edit existing exam local state
  const [editExamTitleBn, setEditExamTitleBn] = useState('');
  const [editExamTitleEn, setEditExamTitleEn] = useState('');
  const [editExamType, setEditExamType] = useState('Term-1');
  const [editExamSession, setEditExamSession] = useState(
    institution?.current_session || new Date().getFullYear().toString()
  );
  const [editExamStartDate, setEditExamStartDate] = useState('');
  const [editExamEndDate, setEditExamEndDate] = useState('');

  useEffect(() => {
    if (editingExam) {
      setEditExamTitleBn(editingExam.title_bn || editingExam.title || '');
      setEditExamTitleEn(editingExam.title || '');
      setEditExamType(editingExam.exam_type || 'Term-1');
      setEditExamSession(editingExam.academic_session || institution?.current_session || new Date().getFullYear().toString());
      setEditExamStartDate(editingExam.start_date || '');
      setEditExamEndDate(editingExam.end_date || '');
    }
  }, [editingExam, institution?.current_session]);

  const handleSaveEditExam = async () => {
    if (!editingExam || isSubmittingExam) return;
    if (!editExamTitleBn.trim()) {
      showToast('পরীক্ষার বাংলা নাম প্রদান করুন।', 'error');
      return;
    }
    if (editExamStartDate && editExamEndDate && editExamEndDate < editExamStartDate) {
      showToast('সমাপ্তির তারিখ শুরুর তারিখের আগে হতে পারবে না।', 'warning');
      return;
    }
    setIsSubmittingExam(true);
    try {
      const ok = await updateExam(editingExam.id, {
        title_bn: editExamTitleBn.trim(),
        title: editExamTitleEn.trim() || editExamTitleBn.trim(),
        exam_type: editExamType as any,
        academic_session: editExamSession.trim() || institution?.current_session || new Date().getFullYear().toString(),
        start_date: editExamStartDate,
        end_date: editExamEndDate,
      });
      if (ok !== false) {
        setShowEditExamModal(false);
        setEditingExam(null);
      }
    } finally {
      setIsSubmittingExam(false);
    }
  };

  return (
    <>
      {/* Add Custom Exam Modal */}
      {showAddExamModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 dark:border-slate-800">
              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-purple-600" />
                নতুন পরীক্ষা যোগ করুন
              </h3>
              <button
                type="button"
                onClick={() => setShowAddExamModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  পরীক্ষার নাম (বাংলা) *
                </label>
                <input
                  type="text"
                  placeholder="উদাঃ অর্ধবার্ষিক পরীক্ষা ২০২৬"
                  value={newExamTitleBn}
                  onChange={(e) => setNewExamTitleBn(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  পরীক্ষার নাম (ইংরেজি)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Half-Yearly Examination 2026"
                  value={newExamTitleEn}
                  onChange={(e) => setNewExamTitleEn(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">টার্ম / ধরণ</label>
                  <select
                    value={newExamType}
                    onChange={(e) => setNewExamType(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  >
                    <option value="Term-1">Term-1 (১ম টার্ম / অর্ধবার্ষিক)</option>
                    <option value="Term-2">Term-2 (২য় টার্ম)</option>
                    <option value="Term-3">Term-3 (৩য় টার্ম)</option>
                    <option value="Term-4">Term-4 (৪র্থ টার্ম)</option>
                    <option value="Annual">Annual (বার্ষিক পরীক্ষা)</option>
                    <option value="Monthly">Monthly Test</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    শিক্ষাবর্ষ / সেশন
                  </label>
                  <input
                    type="text"
                    value={newExamSession}
                    onChange={(e) => setNewExamSession(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">শুরুর তারিখ</label>
                  <input
                    type="date"
                    value={newExamStartDate}
                    onChange={(e) => setNewExamStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">সমাপ্তির তারিখ</label>
                  <input
                    type="date"
                    value={newExamEndDate}
                    onChange={(e) => setNewExamEndDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowAddExamModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={isSubmittingExam}
                onClick={async () => {
                  if (isSubmittingExam) return;
                  if (!newExamTitleBn.trim()) {
                    showToast('পরীক্ষার বাংলা নাম প্রদান করুন।', 'error');
                    return;
                  }
                  if (newExamStartDate && newExamEndDate && newExamEndDate < newExamStartDate) {
                    showToast('সমাপ্তির তারিখ শুরুর তারিখের আগে হতে পারবে না।', 'warning');
                    return;
                  }
                  const instId = institution?.id;
                  if (!instId) {
                    showToast('প্রতিষ্ঠানের তথ্য লোড হয়নি। অনুগ্রহ করে পেজ রিলোড করুন।', 'error');
                    return;
                  }
                  const sess = newExamSession.trim() || institution?.current_session || new Date().getFullYear().toString();
                  setIsSubmittingExam(true);
                  try {
                    const created = await addExam({
                      institution_id: instId,
                      title: newExamTitleEn.trim() || newExamTitleBn.trim(),
                      title_bn: newExamTitleBn.trim(),
                      academic_session: sess,
                      exam_type: newExamType as any,
                      start_date: newExamStartDate || '',
                      end_date: newExamEndDate || '',
                      status: 'Upcoming',
                      approved_by_principal: false,
                    });
                    if (created) {
                      setNewExamTitleBn('');
                      setNewExamTitleEn('');
                      setNewExamStartDate('');
                      setNewExamEndDate('');
                      setShowAddExamModal(false);
                    }
                  } finally {
                    setIsSubmittingExam(false);
                  }
                }}
                className="px-4 py-2 text-xs font-bold bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white rounded-xl shadow-xs"
              >
                {isSubmittingExam ? 'সংরক্ষণ হচ্ছে...' : 'পরীক্ষা সংরক্ষণ করুন'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Existing Exam Modal */}
      {showEditExamModal && editingExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 dark:border-slate-800">
              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-purple-600" />
                পরীক্ষার তথ্য ও সময়সূচি সম্পাদনা
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowEditExamModal(false);
                  setEditingExam(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  পরীক্ষার নাম (বাংলা) *
                </label>
                <input
                  type="text"
                  value={editExamTitleBn}
                  onChange={(e) => setEditExamTitleBn(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  পরীক্ষার নাম (ইংরেজি)
                </label>
                <input
                  type="text"
                  value={editExamTitleEn}
                  onChange={(e) => setEditExamTitleEn(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">টার্ম / ধরণ</label>
                  <select
                    value={editExamType}
                    onChange={(e) => setEditExamType(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  >
                    <option value="Term-1">Term-1 (১ম টার্ম / অর্ধবার্ষিক)</option>
                    <option value="Term-2">Term-2 (২য় টার্ম)</option>
                    <option value="Term-3">Term-3 (৩য় টার্ম)</option>
                    <option value="Term-4">Term-4 (৪র্থ টার্ম)</option>
                    <option value="Annual">Annual (বার্ষিক পরীক্ষা)</option>
                    <option value="Monthly">Monthly Test</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    শিক্ষাবর্ষ / সেশন
                  </label>
                  <input
                    type="text"
                    value={editExamSession}
                    onChange={(e) => setEditExamSession(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">শুরুর তারিখ</label>
                  <input
                    type="date"
                    value={editExamStartDate}
                    onChange={(e) => setEditExamStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">সমাপ্তির তারিখ</label>
                  <input
                    type="date"
                    value={editExamEndDate}
                    onChange={(e) => setEditExamEndDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setShowEditExamModal(false);
                  setEditingExam(null);
                }}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={isSubmittingExam}
                onClick={handleSaveEditExam}
                className="px-4 py-2 text-xs font-bold bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white rounded-xl shadow-xs"
              >
                {isSubmittingExam ? 'সংরক্ষণ হচ্ছে...' : 'হালনাগাদ সংরক্ষণ করুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
