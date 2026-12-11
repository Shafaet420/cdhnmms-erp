import React from 'react';
import { Plus } from 'lucide-react';
import { QuestionItem } from './aiQuestionHelpers';

interface AddQuestionModalProps {
  isOpen: boolean;
  isMadrasa: boolean;
  newQuestionForm: Partial<QuestionItem>;
  setNewQuestionForm: React.Dispatch<React.SetStateAction<Partial<QuestionItem>>>;
  onClose: () => void;
  onSave: () => void;
}

export const AddQuestionModal: React.FC<AddQuestionModalProps> = ({
  isOpen,
  isMadrasa,
  newQuestionForm,
  setNewQuestionForm,
  onClose,
  onSave,
}) => {
  if (!isOpen) return null;

  const mcqOptions = newQuestionForm.options || [
    { key: 'ক', text: '', isCorrect: true },
    { key: 'খ', text: '', isCorrect: false },
    { key: 'গ', text: '', isCorrect: false },
    { key: 'ঘ', text: '', isCorrect: false },
  ];

  const handleOptionTextChange = (idx: number, text: string) => {
    const updated = mcqOptions.map((opt, i) => (i === idx ? { ...opt, text } : opt));
    setNewQuestionForm({ ...newQuestionForm, options: updated });
  };

  const handleCorrectOptionChange = (idx: number) => {
    const updated = mcqOptions.map((opt, i) => ({ ...opt, isCorrect: i === idx }));
    setNewQuestionForm({ ...newQuestionForm, options: updated });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-slate-700">
          <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Plus className="w-5 h-5 text-purple-600" />
            নতুন প্রশ্ন প্রশ্নব্যাংকে যুক্ত করুন
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer">
            ✕
          </button>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold block mb-1">প্রশ্নের ধরণ</label>
              <select
                value={newQuestionForm.type || 'CQ'}
                onChange={(e) => {
                  const nextType = e.target.value as QuestionItem['type'];
                  const defaultMarks = nextType === 'MCQ' ? 1 : nextType === 'Short' ? 2 : 10;
                  setNewQuestionForm({
                    ...newQuestionForm,
                    type: nextType,
                    marks: defaultMarks,
                    options: nextType === 'MCQ' ? mcqOptions : newQuestionForm.options,
                  });
                }}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="CQ">সৃজনশীল (CQ)</option>
                <option value="MCQ">বহুনির্বাচনী (MCQ)</option>
                <option value="Short">সংক্ষিপ্ত প্রশ্ন</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">কঠিন্য মাত্রা</label>
              <select
                value={newQuestionForm.difficulty || 'মাঝারি'}
                onChange={(e) => setNewQuestionForm({ ...newQuestionForm, difficulty: e.target.value as any })}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="সহজ">সহজ</option>
                <option value="মাঝারি">মাঝারি</option>
                <option value="কঠিন">কঠিন</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">মান (নম্বর)</label>
              <input
                type="number"
                min={1}
                max={100}
                value={newQuestionForm.marks ?? 10}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setNewQuestionForm({
                    ...newQuestionForm,
                    marks: Number.isFinite(val) ? Math.max(1, Math.min(100, val)) : 1,
                  });
                }}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono font-bold text-center"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">অধ্যায় / শিরোনাম</label>
            <input
              type="text"
              placeholder={isMadrasa ? '১ম অধ্যায়: মাখরাজ ও তাজবীদ' : '১ম অধ্যায়: ভাষা ও ব্যাকরণ'}
              value={newQuestionForm.chapter || ''}
              onChange={(e) => setNewQuestionForm({ ...newQuestionForm, chapter: e.target.value })}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          {newQuestionForm.type === 'CQ' && (
            <div>
              <label className="text-xs font-semibold block mb-1">উদ্দীপক (যদি থাকে)</label>
              <textarea
                rows={2}
                placeholder="উদ্দীপকের বিবরণ লিখুন..."
                value={newQuestionForm.stimulus || ''}
                onChange={(e) => setNewQuestionForm({ ...newQuestionForm, stimulus: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-semibold block mb-1">মূল প্রশ্ন বিবরণ *</label>
            <textarea
              rows={2}
              placeholder="প্রশ্নের মূল বক্তব্য লিখুন..."
              value={newQuestionForm.question_text || ''}
              onChange={(e) => setNewQuestionForm({ ...newQuestionForm, question_text: e.target.value })}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          {newQuestionForm.type === 'MCQ' && (
            <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  বহুনির্বাচনী অপশনসমূহ (সঠিক উত্তরে টিক দিন)
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {mcqOptions.map((opt, idx) => (
                  <div key={opt.key} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCorrectOptionChange(idx)}
                      className={`w-7 h-7 rounded-lg text-xs font-black shrink-0 border transition-colors cursor-pointer ${
                        opt.isCorrect
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600'
                      }`}
                      title="সঠিক উত্তর হিসেবে চিহ্নিত করুন"
                    >
                      {opt.key}
                    </button>
                    <input
                      type="text"
                      placeholder={`অপশন ${opt.key} লিখুন...`}
                      value={opt.text}
                      onChange={(e) => handleOptionTextChange(idx, e.target.value)}
                      className="flex-1 text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {newQuestionForm.type !== 'MCQ' && (
            <div>
              <label className="text-xs font-semibold block mb-1">মডেল উত্তর / সংকেত (ঐচ্ছিক)</label>
              <input
                type="text"
                placeholder="সংক্ষিপ্ত মডেল উত্তর বা মূল্যায়ন নির্দেশিকা..."
                value={newQuestionForm.model_answer || ''}
                onChange={(e) => setNewQuestionForm({ ...newQuestionForm, model_answer: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
          >
            বাতিল
          </button>
          <button
            type="button"
            onClick={onSave}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-purple-600 hover:bg-purple-700 text-white cursor-pointer"
          >
            সংরক্ষণ করুন
          </button>
        </div>
      </div>
    </div>
  );
};
