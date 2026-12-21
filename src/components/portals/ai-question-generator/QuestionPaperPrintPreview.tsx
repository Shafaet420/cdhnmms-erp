import React from 'react';
import { Award, FileText, Printer } from 'lucide-react';
import { Institution } from '../../../types';
import { printElement } from '../../../utils/printUtils';
import { GeneratedPaper } from './aiQuestionHelpers';

interface QuestionPaperPrintPreviewProps {
  printRef: React.RefObject<HTMLDivElement | null>;
  institution: Institution;
  isMadrasa: boolean;
  currentPaper: GeneratedPaper | null;
  cqCount: number;
  showAnswerKey: boolean;
  setShowAnswerKey: (val: boolean) => void;
}

export const QuestionPaperPrintPreview: React.FC<QuestionPaperPrintPreviewProps> = ({
  printRef,
  institution,
  isMadrasa,
  currentPaper,
  cqCount,
  showAnswerKey,
  setShowAnswerKey,
}) => {
  return (
    <div className="lg:col-span-8 space-y-4">
      {/* Action Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-purple-600" />
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            বোর্ড স্ট্যান্ডার্ড প্রশ্নপত্র প্রিন্ট প্রিভিউ
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!currentPaper}
            onClick={() => setShowAnswerKey(!showAnswerKey)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
              showAnswerKey
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            {showAnswerKey ? 'উত্তরমালা আড়াল করুন' : 'মডেল উত্তরমালা ও রুব্রিক'}
          </button>

          <button
            type="button"
            disabled={!currentPaper}
            onClick={() => {
              if (printRef.current && currentPaper) {
                printElement(printRef.current, `${currentPaper.title || 'Question-Paper'}`);
              }
            }}
            className="px-4 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Printer className="w-3.5 h-3.5" />
            প্রিন্ট / PDF ডাউনলোড
          </button>
        </div>
      </div>

      {/* Authentic Printable Question Paper Layout */}
      {!currentPaper ? (
        <div className="bg-white dark:bg-slate-800 p-12 rounded-2xl border border-slate-200 dark:border-slate-700 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <h4 className="font-bold text-slate-900 dark:text-white text-sm">
            এখনো কোনো প্রশ্নপত্র তৈরি বা নির্বাচন করা হয়নি
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            বাম পাশের কনফিগারেশন থেকে শ্রেণি, বিষয় ও ফরম্যাট নির্বাচন করে সরাসরি <strong>Gemini AI</strong> দিয়ে নতুন প্রশ্নপত্র তৈরি করুন অথবা আপনার প্রতিষ্ঠানের <strong>প্রশ্নব্যাংক</strong> থেকে প্রশ্নপত্র সংকলন করুন।
          </p>
        </div>
      ) : (
        <div
          ref={printRef}
          className="bg-white text-slate-900 p-8 sm:p-12 rounded-2xl border border-slate-300 shadow-md font-sans text-sm print:m-0 print:p-6 print:border-none print:shadow-none print:w-full"
          style={{ fontFamily: "'Kalpurush', 'Hind Siliguri', 'SolaimanLipi', sans-serif" }}
        >
          {/* Institution Header */}
          <div className="text-center pb-4 mb-4 border-b-2 border-slate-900 space-y-1">
            <h1 className="text-xl sm:text-2xl font-black tracking-wide text-slate-900">
              {institution.name_bn || 'আদর্শ শিক্ষাপ্রতিষ্ঠান'}
            </h1>
            <p className="text-xs text-slate-600 font-medium">
              {institution.address_bn || institution.address || 'বাংলাদেশ'}
            </p>
            <div className="inline-block border-2 border-slate-900 px-4 py-0.5 rounded-md my-1">
              <span className="text-sm font-bold text-slate-900">{currentPaper.exam_name}</span>
            </div>
            <div className="flex justify-between items-center text-xs font-bold pt-2 px-2">
              <div>শ্রেণি: {currentPaper.class_name}</div>
              <div>
                বিষয়: {currentPaper.subject_name} (কোড: {currentPaper.subject_code})
              </div>
              <div>পূর্ণমান: {currentPaper.full_marks}</div>
              <div>সময়: {currentPaper.duration}</div>
            </div>
          </div>

          {/* General Instructions */}
          <div className="text-xs italic bg-slate-50 p-2.5 rounded border border-slate-200 mb-6 text-slate-700 leading-relaxed">
            <div className="font-bold not-italic underline mb-1">সাধারণ নির্দেশাবলি:</div>
            <ul className="list-disc list-inside space-y-0.5">
              {currentPaper.general_instructions.map((inst, i) => (
                <li key={i}>{inst}</li>
              ))}
            </ul>
          </div>

          {/* Section A: Creative Questions (CQ) */}
          {currentPaper.cq_questions.length > 0 && (
            <div className="mb-8">
              <div className="text-center font-bold text-sm bg-slate-200 py-1 mb-4 rounded border border-slate-300">
                ক বিভাগ: সৃজনশীল প্রশ্ন (মান: {Math.min(currentPaper.cq_questions.length, cqCount) * 10})
              </div>
              <p className="text-xs font-semibold mb-4 text-slate-700">
                [যেকোনো {Math.min(currentPaper.cq_questions.length, cqCount)}টি প্রশ্নের উত্তর দাও। প্রতিটি প্রশ্নের মান ১০]
              </p>

              <div className="space-y-6">
                {currentPaper.cq_questions.map((cq, idx) => (
                  <div key={cq.id || idx} className="space-y-2 border-b border-slate-200 pb-4">
                    <div className="flex justify-between items-start">
                      <span className="font-bold text-sm">প্রশ্ন নং {idx + 1}</span>
                      <span className="text-xs font-bold text-slate-500">[{cq.marks}]</span>
                    </div>

                    {cq.stimulus && (
                      <div className="p-3 bg-slate-50 border-l-4 border-slate-800 text-xs leading-relaxed text-slate-800 rounded-r">
                        <strong>উদ্দীপক:</strong> {cq.stimulus}
                      </div>
                    )}

                    <div className="space-y-1.5 pl-4 pt-1">
                      {cq.sub_questions &&
                        cq.sub_questions.map((sub) => (
                          <div key={sub.label} className="flex justify-between text-xs items-baseline">
                            <div>
                              <span className="font-bold mr-1.5">({sub.label})</span>
                              <span>{sub.text}</span>
                            </div>
                            <span className="font-bold ml-2 text-slate-600">{sub.marks}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section B: Multiple Choice (MCQ) */}
          {currentPaper.mcq_questions.length > 0 && (
            <div className="mb-8">
              <div className="text-center font-bold text-sm bg-slate-200 py-1 mb-4 rounded border border-slate-300">
                খ বিভাগ: বহুনির্বাচনী প্রশ্ন (মান: {currentPaper.mcq_questions.length})
              </div>
              <p className="text-xs font-semibold mb-4 text-slate-700">
                [সকল প্রশ্নের উত্তর দেওয়া আবশ্যক। সঠিক উত্তরের পাশের বৃত্ত ভরাট করো / খাতায় লেখো]
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {currentPaper.mcq_questions.map((mcq, idx) => (
                  <div key={mcq.id || idx} className="text-xs space-y-1.5 p-2 rounded border border-slate-100">
                    <div className="font-bold">
                      {idx + 1}. {mcq.question_text}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 pl-2 text-slate-700">
                      {mcq.options?.map((opt) => (
                        <div key={opt.key}>
                          <span className="font-bold mr-1">({opt.key})</span>
                          <span>{opt.text}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section C: Short / Tahfiz Questions */}
          {currentPaper.short_questions.length > 0 && (
            <div className="mb-6">
              <div className="text-center font-bold text-sm bg-slate-200 py-1 mb-4 rounded border border-slate-300">
                {isMadrasa
                  ? `গ বিভাগ: সংক্ষিপ্ত / তাহফিজ ও দ্বীনিয়াত প্রশ্ন (মান: ${currentPaper.short_questions.length * 2})`
                  : `গ বিভাগ: সংক্ষিপ্ত প্রশ্ন (মান: ${currentPaper.short_questions.length * 2})`}
              </div>

              <div className="space-y-3">
                {currentPaper.short_questions.map((sh, idx) => (
                  <div
                    key={sh.id || idx}
                    className="text-xs flex justify-between items-baseline border-b border-slate-100 pb-2"
                  >
                    <div>
                      <span className="font-bold mr-1">{idx + 1}.</span>
                      <span>{sh.question_text}</span>
                    </div>
                    <span className="font-bold text-slate-600">[{sh.marks}]</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer Signature */}
          <div className="mt-12 pt-6 border-t border-slate-400 flex justify-between items-end text-xs font-bold">
            <div className="text-center">
              <div className="w-32 border-b border-slate-800 pb-1 mb-1"></div>
              <span>বিষয় শিক্ষক</span>
            </div>
            <div className="text-center">
              <div className="w-32 border-b border-slate-800 pb-1 mb-1"></div>
              <span>পরীক্ষা নিয়ন্ত্রক</span>
            </div>
            <div className="text-center">
              <div className="w-32 border-b border-slate-800 pb-1 mb-1"></div>
              <span>{isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক'}</span>
            </div>
          </div>

          {/* Answer Key / Rubric Drawer (if active) */}
          {showAnswerKey && (
            <div className="mt-10 p-5 bg-emerald-50 border-2 border-emerald-400 rounded-xl print:hidden">
              <div className="flex items-center gap-2 mb-3 text-emerald-800 font-bold">
                <Award className="w-5 h-5 text-emerald-600" />
                <span>এআই মডেল উত্তরমালা ও মূল্যায়ন নির্দেশিকা (Answer Rubric)</span>
              </div>

              <div className="space-y-3 text-xs text-slate-800">
                <div>
                  <strong>সৃজনশীল প্রশ্নের উত্তরমালা সারসংক্ষেপ:</strong>
                  <p className="mt-1 text-slate-600">
                    ক অংশের জন্য ১ নম্বর (সঠিক সংজ্ঞা), খ অংশের জন্য ২ নম্বর (ব্যাখ্যা ও প্রকারভেদ), গ অংশের জন্য ৩ নম্বর (উদ্দীপকের সাথে সমন্বয়), ঘ অংশের জন্য ৪ নম্বর (বিশ্লেষণ ও সিদ্ধান্ত)।
                  </p>
                </div>

                <div className="pt-2 border-t border-emerald-200">
                  <strong>বহুনির্বাচনী সঠিক উত্তর:</strong>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 font-mono">
                    {currentPaper.mcq_questions.map((m, i) => {
                      const correct = m.options?.find((o) => o.isCorrect)?.key || 'ক';
                      return (
                        <div key={i} className="bg-white p-1.5 rounded border border-emerald-200 text-center font-bold">
                          {i + 1} ➔ ({correct})
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
