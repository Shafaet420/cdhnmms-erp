import React from 'react';
import { BookOpen, RefreshCw, Settings, Sparkles } from 'lucide-react';

interface QuestionGeneratorConfigPanelProps {
  classes: any[];
  subjects: any[];
  isMadrasa: boolean;
  selectedClassId: string;
  setSelectedClassId: (id: string) => void;
  selectedSubjectId: string;
  setSelectedSubjectId: (id: string) => void;
  examName: string;
  setExamName: (val: string) => void;
  subjectCode: string;
  setSubjectCode: (val: string) => void;
  examDuration: string;
  setExamDuration: (val: string) => void;
  fullMarks: number;
  setFullMarks: (val: number) => void;
  syllabusTopic: string;
  setSyllabusTopic: (val: string) => void;
  generationMode: 'gemini' | 'bank';
  setGenerationMode: (mode: 'gemini' | 'bank') => void;
  saveGeneratedToBank: boolean;
  setSaveGeneratedToBank: (val: boolean) => void;
  bankQuestionCount: number;
  paperFormat: 'mixed' | 'cq_only' | 'mcq_only' | 'madrasah_special';
  setPaperFormat: (fmt: 'mixed' | 'cq_only' | 'mcq_only' | 'madrasah_special') => void;
  cqCount: number;
  cqTotalGiven: number;
  mcqCount: number;
  shortCount: number;
  difficultyRatio: 'standard' | 'easy' | 'hard';
  setDifficultyRatio: (mode: 'standard' | 'easy' | 'hard') => void;
  isGenerating: boolean;
  onGeneratePaper: () => void;
}

export const QuestionGeneratorConfigPanel: React.FC<QuestionGeneratorConfigPanelProps> = ({
  classes,
  subjects,
  isMadrasa,
  selectedClassId,
  setSelectedClassId,
  selectedSubjectId,
  setSelectedSubjectId,
  examName,
  setExamName,
  subjectCode,
  setSubjectCode,
  examDuration,
  setExamDuration,
  fullMarks,
  setFullMarks,
  syllabusTopic,
  setSyllabusTopic,
  generationMode,
  setGenerationMode,
  saveGeneratedToBank,
  setSaveGeneratedToBank,
  bankQuestionCount,
  paperFormat,
  setPaperFormat,
  cqCount,
  cqTotalGiven,
  mcqCount,
  shortCount,
  difficultyRatio,
  setDifficultyRatio,
  isGenerating,
  onGeneratePaper,
}) => {
  return (
    <div className="lg:col-span-4 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-5">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
        <h2 className="font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <Settings className="w-4 h-4 text-purple-600" />
          পরীক্ষা ও প্রশ্ন কনফিগারেশন
        </h2>
        <span className="text-[11px] font-semibold bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300 px-2.5 py-0.5 rounded-full">
          {generationMode === 'gemini' ? 'Gemini AI' : 'প্রশ্নব্যাংক'}
        </span>
      </div>

      {/* Generation Source Selector */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">
          প্রশ্ন তৈরির উৎস নির্বাচন করুন
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setGenerationMode('gemini')}
            className={`p-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              generationMode === 'gemini'
                ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Gemini AI</span>
          </button>
          <button
            type="button"
            onClick={() => setGenerationMode('bank')}
            className={`p-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              generationMode === 'bank'
                ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>প্রশ্নব্যাংক ({bankQuestionCount})</span>
          </button>
        </div>
      </div>

      {/* Class and Subject */}
      <div className="space-y-3">
        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
            শ্রেণি নির্বাচন করুন
          </label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="w-full text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 focus:ring-2 focus:ring-purple-500 focus:outline-none"
          >
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name_bn} ({cls.sections?.[0] || 'সাধারণ'})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
            পাঠ্য বিষয়
          </label>
          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="w-full text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 focus:ring-2 focus:ring-purple-500 focus:outline-none"
          >
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name_bn} {sub.code ? `(${sub.code})` : ''}
              </option>
            ))}
          </select>
        </div>

        {generationMode === 'gemini' && (
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
              অধ্যায় / সিলেবাস নির্দেশনা (ঐচ্ছিক)
            </label>
            <input
              type="text"
              value={syllabusTopic}
              onChange={(e) => setSyllabusTopic(e.target.value)}
              className="w-full text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:outline-none"
              placeholder={isMadrasa ? 'যেমন: সূরা আল-ফাতিহা, তাজবীদের মাখরাজ ও সিফাত' : 'যেমন: অধ্যায় ১–৩, ব্যাকরণ ও নির্মিতি'}
            />
          </div>
        )}
      </div>

      {/* Exam Details */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
            পরীক্ষার নাম
          </label>
          <input
            type="text"
            value={examName}
            onChange={(e) => setExamName(e.target.value)}
            className="w-full text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:outline-none"
            placeholder="যেমন: ১ম সাময়িক পরীক্ষা"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
            বিষয় কোড
          </label>
          <input
            type="text"
            value={subjectCode}
            onChange={(e) => setSubjectCode(e.target.value)}
            className="w-full text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:outline-none"
            placeholder="১০১"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
            সময়সীমা
          </label>
          <input
            type="text"
            value={examDuration}
            onChange={(e) => setExamDuration(e.target.value)}
            className="w-full text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:outline-none"
            placeholder="২ ঘণ্টা ৩০ মিনিট"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
            পূর্ণমান (Marks)
          </label>
          <input
            type="number"
            min={10}
            max={200}
            value={fullMarks}
            onChange={(e) => {
              const val = Number(e.target.value);
              setFullMarks(Number.isFinite(val) ? Math.max(10, Math.min(200, val)) : 100);
            }}
            className="w-full text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Question Breakdown */}
      <div className="bg-purple-50/60 dark:bg-purple-950/30 p-3.5 rounded-xl border border-purple-200/60 dark:border-purple-800/40 space-y-3">
        <h3 className="text-xs font-bold text-purple-900 dark:text-purple-300 flex items-center justify-between">
          <span>প্রশ্ন বিন্যাস ও বিভাগ কাঠামো</span>
          <span className="text-[10px] text-purple-600 dark:text-purple-400">কাস্টমাইজড</span>
        </h3>

        <div>
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
            প্রশ্নপত্রের ফরম্যাট (Paper Format)
          </label>
          <select
            value={paperFormat}
            onChange={(e) => setPaperFormat(e.target.value as any)}
            className="w-full text-xs font-semibold bg-white dark:bg-slate-800 border border-purple-200 dark:border-slate-700 rounded-lg px-2.5 py-2 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-purple-500 focus:outline-none"
          >
            <option value="mixed">মিশ্র (সৃজনশীল + MCQ + সংক্ষিপ্ত)</option>
            <option value="cq_only">শুধু সৃজনশীল (CQ Only)</option>
            <option value="mcq_only">শুধু বহুনির্বাচনী (MCQ Only)</option>
            <option value="madrasah_special">{isMadrasa ? 'মাদ্রাসা বিশেষ (কুরআন/তাহফিজ/সংক্ষিপ্ত)' : 'বিশেষ সমন্বিত ফরম্যাট'}</option>
          </select>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className={`bg-white dark:bg-slate-800 p-2 rounded-lg border border-purple-100 dark:border-slate-700 ${paperFormat === 'mcq_only' ? 'opacity-40' : ''}`}>
            <div className="text-[10px] text-slate-500">সৃজনশীল (CQ)</div>
            <div className="text-xs font-black text-purple-700 dark:text-purple-400 mt-0.5">
              {paperFormat === 'mcq_only' ? '০ টি' : generationMode === 'gemini' ? `${Math.min(cqCount, 4)} টি` : `${cqCount} / ${cqTotalGiven} টি`}
            </div>
          </div>
          <div className={`bg-white dark:bg-slate-800 p-2 rounded-lg border border-purple-100 dark:border-slate-700 ${paperFormat === 'cq_only' ? 'opacity-40' : ''}`}>
            <div className="text-[10px] text-slate-500">বহুনির্বাচনী</div>
            <div className="text-xs font-black text-purple-700 dark:text-purple-400 mt-0.5">
              {paperFormat === 'cq_only' ? '০ টি' : generationMode === 'gemini' ? `${Math.min(mcqCount, 10)} টি` : `${mcqCount} টি`}
            </div>
          </div>
          <div className={`bg-white dark:bg-slate-800 p-2 rounded-lg border border-purple-100 dark:border-slate-700 ${paperFormat === 'cq_only' || paperFormat === 'mcq_only' ? 'opacity-40' : ''}`}>
            <div className="text-[10px] text-slate-500">{isMadrasa ? 'সংক্ষিপ্ত/তাহফিজ' : 'সংক্ষিপ্ত প্রশ্ন'}</div>
            <div className="text-xs font-black text-purple-700 dark:text-purple-400 mt-0.5">
              {paperFormat === 'cq_only' || paperFormat === 'mcq_only' ? '০ টি' : generationMode === 'gemini' ? `${Math.min(shortCount, 4)} টি` : `${shortCount} টি`}
            </div>
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
            কঠিন্যের ভারসাম্য (Difficulty Balance)
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {(['standard', 'easy', 'hard'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDifficultyRatio(mode)}
                className={`text-[10px] py-1.5 px-2 rounded-lg font-bold border transition-all cursor-pointer ${
                  difficultyRatio === mode
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {mode === 'standard' ? 'সুষম (৪০/৪০/২০)' : mode === 'easy' ? 'সহজ (৬০/৩০/১০)' : 'মেধাভিত্তিক'}
              </button>
            ))}
          </div>
        </div>

        {generationMode === 'gemini' && (
          <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={saveGeneratedToBank}
              onChange={(e) => setSaveGeneratedToBank(e.target.checked)}
              className="rounded border-purple-300 text-purple-600 focus:ring-purple-500"
            />
            <span>তৈরি করা প্রশ্নগুলো প্রতিষ্ঠানের প্রশ্নব্যাংকেও সংরক্ষণ করুন</span>
          </label>
        )}
      </div>

      {/* Generate Action Button */}
      <button
        type="button"
        onClick={onGeneratePaper}
        disabled={isGenerating}
        className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-sm font-bold shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
      >
        {isGenerating ? (
          <>
            <RefreshCw className="w-4 h-4 animate-spin" />
            {generationMode === 'gemini' ? 'Gemini AI প্রশ্নপত্র তৈরি করছে...' : 'প্রশ্নব্যাংক থেকে সংকলন হচ্ছে...'}
          </>
        ) : (
          <>
            {generationMode === 'gemini' ? <Sparkles className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
            {generationMode === 'gemini' ? 'Gemini AI দিয়ে প্রশ্নপত্র তৈরি করুন' : 'প্রতিষ্ঠানের প্রশ্নব্যাংক থেকে তৈরি করুন'}
          </>
        )}
      </button>
    </div>
  );
};
