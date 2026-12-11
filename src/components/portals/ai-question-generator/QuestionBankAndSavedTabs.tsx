import React from 'react';
import { BookOpen, FileText, Plus, Search, Trash2 } from 'lucide-react';
import { GeneratedPaper, QuestionItem } from './aiQuestionHelpers';

interface QuestionBankTabProps {
  institutionId: string;
  questionBank: QuestionItem[];
  bankSearch: string;
  setBankSearch: (val: string) => void;
  bankTypeFilter: string;
  setBankTypeFilter: (val: string) => void;
  bankDiffFilter: string;
  setBankDiffFilter: (val: string) => void;
  onOpenAddModal: () => void;
  onDeleteQuestion?: (questionId: string) => void;
}

export const QuestionBankTab: React.FC<QuestionBankTabProps> = ({
  institutionId,
  questionBank,
  bankSearch,
  setBankSearch,
  bankTypeFilter,
  setBankTypeFilter,
  bankDiffFilter,
  setBankDiffFilter,
  onOpenAddModal,
  onDeleteQuestion,
}) => {
  const filteredQuestions = questionBank.filter((q) => {
    const instId = institutionId || 'inst-001';
    const matchTenant = !q.institution_id || q.institution_id === 'all' || q.institution_id === instId;
    if (!matchTenant) return false;
    if (bankTypeFilter !== 'all' && q.type !== bankTypeFilter) return false;
    if (bankDiffFilter !== 'all' && q.difficulty !== bankDiffFilter) return false;
    if (
      bankSearch &&
      !q.question_text.toLowerCase().includes(bankSearch.toLowerCase()) &&
      !q.chapter.toLowerCase().includes(bankSearch.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="প্রশ্ন বা অধ্যায় খুঁজুন..."
              value={bankSearch}
              onChange={(e) => setBankSearch(e.target.value)}
              className="w-full text-xs pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <select
            value={bankTypeFilter}
            onChange={(e) => setBankTypeFilter(e.target.value)}
            className="text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2"
          >
            <option value="all">সব ধরনের প্রশ্ন</option>
            <option value="CQ">সৃজনশীল (CQ)</option>
            <option value="MCQ">বহুনির্বাচনী (MCQ)</option>
            <option value="Short">সংক্ষিপ্ত প্রশ্ন</option>
          </select>

          <select
            value={bankDiffFilter}
            onChange={(e) => setBankDiffFilter(e.target.value)}
            className="text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2"
          >
            <option value="all">সব কঠিন্য মাত্রা</option>
            <option value="সহজ">সহজ</option>
            <option value="মাঝারি">মাঝারি</option>
            <option value="কঠিন">কঠিন</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenAddModal}
          className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm w-full sm:w-auto justify-center"
        >
          <Plus className="w-4 h-4" />
          নতুন প্রশ্ন যুক্ত করুন
        </button>
      </div>

      {/* Question List */}
      {filteredQuestions.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-10 text-center space-y-2">
          <BookOpen className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">
            ফিল্টার অনুযায়ী কোনো প্রশ্ন পাওয়া যায়নি
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            অন্য কীওয়ার্ড বা ফিল্টার চেষ্টা করুন অথবা নতুন প্রশ্ন যুক্ত করুন।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredQuestions.map((q) => (
            <div
              key={q.id}
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3 relative hover:border-purple-300 transition-all"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                      q.type === 'CQ'
                        ? 'bg-purple-100 text-purple-800'
                        : q.type === 'MCQ'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {q.type}
                  </span>
                  <span className="text-xs font-bold text-slate-500 truncate">{q.chapter}</span>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 shrink-0">
                  <span>{q.difficulty}</span>
                  <span>•</span>
                  <span>{q.marks} নম্বর</span>
                  {onDeleteQuestion && q.id.startsWith('qb-') && (
                    <button
                      type="button"
                      onClick={() => onDeleteQuestion(q.id)}
                      className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                      title="কাস্টম প্রশ্ন মুছে ফেলুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {q.stimulus && (
                <div className="text-xs bg-slate-50 dark:bg-slate-900 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-300 line-clamp-3">
                  <span className="font-bold text-slate-900 dark:text-white">উদ্দীপক:</span> {q.stimulus}
                </div>
              )}

              <div className="text-xs font-semibold text-slate-900 dark:text-white">{q.question_text}</div>

              {q.sub_questions && (
                <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400 pl-3 border-l-2 border-purple-200">
                  {q.sub_questions.map((sub) => (
                    <div key={sub.label} className="flex justify-between">
                      <span>
                        ({sub.label}) {sub.text}
                      </span>
                      <span className="font-bold">[{sub.marks}]</span>
                    </div>
                  ))}
                </div>
              )}

              {q.options && (
                <div className="grid grid-cols-2 gap-1 text-xs text-slate-600 dark:text-slate-400 pl-2">
                  {q.options.map((opt) => (
                    <div key={opt.key} className={opt.isCorrect ? 'text-emerald-600 font-bold' : ''}>
                      ({opt.key}) {opt.text} {opt.isCorrect && '✓'}
                    </div>
                  ))}
                </div>
              )}

              {q.model_answer && (
                <div className="text-[11px] text-slate-500 bg-slate-50 dark:bg-slate-900/50 p-2 rounded">
                  <strong>মডেল উত্তর:</strong> {q.model_answer}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface SavedPapersTabProps {
  tenantSavedPapers: GeneratedPaper[];
  onLoadPaper: (paper: GeneratedPaper) => void;
  onDeletePaper?: (paperId: string) => void;
}

export const SavedPapersTab: React.FC<SavedPapersTabProps> = ({
  tenantSavedPapers,
  onLoadPaper,
  onDeletePaper,
}) => {
  if (tenantSavedPapers.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-10 text-center space-y-2">
        <FileText className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">
          এখনো কোনো প্রশ্নপত্র সংরক্ষিত নেই
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          প্রশ্নপত্র তৈরি ইঞ্জিন থেকে নতুন প্রশ্নপত্র জেনারেট করলে তা স্বয়ংক্রিয়ভাবে এখানে সংরক্ষিত হবে।
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {tenantSavedPapers.map((paper) => (
          <div
            key={paper.id}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700">
                {paper.class_name}
              </span>
              <span className="text-xs text-slate-400">{paper.created_at}</span>
            </div>

            <h3 className="font-bold text-sm text-slate-900 dark:text-white line-clamp-2">{paper.title}</h3>

            <div className="text-xs text-slate-500 space-y-1">
              <div>
                পূর্ণমান: {paper.full_marks} নম্বর • সময়: {paper.duration}
              </div>
              <div>
                সৃজনশীল: {paper.cq_questions.length}টি • বহুনির্বাচনী: {paper.mcq_questions.length}টি
              </div>
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onLoadPaper(paper)}
                className="flex-1 py-1.5 px-3 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold transition-all text-center cursor-pointer"
              >
                প্রিভিউ ও প্রিন্ট
              </button>
              {onDeletePaper && (
                <button
                  type="button"
                  onClick={() => onDeletePaper(paper.id)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  title="সংরক্ষিত প্রশ্নপত্র মুছে ফেলুন"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
