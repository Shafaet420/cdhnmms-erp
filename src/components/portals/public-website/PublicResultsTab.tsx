import React, { useState, useEffect, useMemo } from 'react';
import { AlertCircle, Award, CheckCircle2, Search } from 'lucide-react';
import { PublicResultMarksheet } from './PublicResultMarksheet';

interface PublicResultsTabProps {
  institution: any;
  isMadrasa: boolean;
  students: any[];
  classes: any[];
  instClasses: any[];
  instDepartments: any[];
  subjects: any[];
  exams: any[];
  examMarks: any[];
  resultSummaries: any[];
  activeTeachers: any[];
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const PublicResultsTab: React.FC<PublicResultsTabProps> = ({
  institution,
  isMadrasa,
  students,
  classes,
  instClasses,
  instDepartments,
  subjects,
  exams,
  examMarks,
  resultSummaries,
  activeTeachers,
  showToast,
}) => {
  const [resultSearchQuery, setResultSearchQuery] = useState<string>('');
  const [resultSelectedExamId, setResultSelectedExamId] = useState<string>('');
  const [resultSelectedClassId, setResultSelectedClassId] = useState<string>('all');
  const [searchedStudent, setSearchedStudent] = useState<any>(null);
  const [remoteResultData, setRemoteResultData] = useState<{
    exam: any;
    marks: any[];
    resultSummary: any;
  } | null>(null);
  const [publicExams, setPublicExams] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [hasSearchedResult, setHasSearchedResult] = useState<boolean>(false);
  const [searchErrorMessage, setSearchErrorMessage] = useState<string>('');

  const currentInstId = institution?.id || 'inst-001';

  useEffect(() => {
    setSearchedStudent(null);
    setRemoteResultData(null);
    setHasSearchedResult(false);
    setSearchErrorMessage('');
    setResultSelectedExamId('');
    setResultSelectedClassId('all');

    let cancelled = false;
    fetch('/api/public/exams', {
      headers: { 'x-institution-id': currentInstId },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.success && Array.isArray(json.data)) {
          setPublicExams(json.data);
        }
      })
      .catch(() => {
        // Ignore offline error; fallback to local published exams
      });
    return () => {
      cancelled = true;
    };
  }, [currentInstId]);

  const availablePublishedExams = useMemo(() => {
    if (publicExams.length > 0) return publicExams;
    return (exams || []).filter(
      (ex) =>
        (ex.institution_id || 'inst-001') === currentInstId &&
        (ex.status === 'Published' || Boolean(ex.approved_by_principal))
    );
  }, [publicExams, exams, currentInstId]);

  const executeResultSearch = async () => {
    const q = resultSearchQuery.trim();
    if (!q) {
      showToast('অনুগ্রহ করে রোল নম্বর, শিক্ষার্থী আইডি বা ভর্তি নম্বর দিন।', 'warning');
      return;
    }
    if (isSearching) return;

    setIsSearching(true);
    setSearchErrorMessage('');
    try {
      const res = await fetch('/api/public/results/lookup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-institution-id': currentInstId,
        },
        body: JSON.stringify({
          query: q,
          exam_id: resultSelectedExamId || undefined,
          class_id: resultSelectedClassId,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        if (json.found && json.student) {
          setSearchedStudent(json.student);
          setRemoteResultData({
            exam: json.exam || null,
            marks: Array.isArray(json.marks) ? json.marks : [],
            resultSummary: json.resultSummary || null,
          });
        } else {
          setSearchedStudent(null);
          setRemoteResultData(null);
          if (json.ambiguous && json.error) {
            setSearchErrorMessage(json.error);
            showToast(json.error, 'warning');
          }
        }
        setHasSearchedResult(true);
        return;
      }
      if (res.status === 429) {
        showToast(json?.message || 'অতিরিক্ত অনুসন্ধান পাঠানো হয়েছে। কিছুক্ষণ পর চেষ্টা করুন।', 'warning');
        return;
      }
    } catch {
      // Offline fallback: strict exact roll/ID/admission_no match with Bengali digit normalization & collision detection
      const normalizeLookup = (val: unknown) =>
        String(val || '')
          .trim()
          .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
          .toLowerCase();
      const qNorm = normalizeLookup(q);
      const qNumeric = /^\d+$/.test(qNorm) ? String(parseInt(qNorm, 10)) : null;

      const matches = (students || []).filter((s) => {
        if ((s.institution_id || 'inst-001') !== currentInstId) return false;
        const matchClass = resultSelectedClassId === 'all' || s.class_id === resultSelectedClassId;
        if (!matchClass) return false;
        const rNorm = normalizeLookup(s.roll_no);
        const rNumeric = /^\d+$/.test(rNorm) ? String(parseInt(rNorm, 10)) : null;
        const matchRoll = Boolean(rNorm && (rNorm === qNorm || (qNumeric && rNumeric === qNumeric)));
        const matchId = normalizeLookup(s.student_id) === qNorm;
        const matchAdm = normalizeLookup(s.admission_no) === qNorm;
        return matchRoll || matchId || matchAdm;
      });

      const exactIdMatch = matches.find(
        (s) => normalizeLookup(s.student_id) === qNorm || normalizeLookup(s.admission_no) === qNorm
      );

      if (exactIdMatch) {
        setSearchedStudent(exactIdMatch);
      } else if (matches.length > 1) {
        const msg = 'একাধিক শ্রেণিতে এই রোল নম্বর পাওয়া গেছে। সঠিক ফলাফল দেখতে অনুগ্রহ করে শ্রেণি নির্বাচন করুন অথবা শিক্ষার্থী আইডি দিন।';
        setSearchedStudent(null);
        setSearchErrorMessage(msg);
        showToast(msg, 'warning');
      } else {
        setSearchedStudent(matches[0] || null);
      }
      setRemoteResultData(null);
      setHasSearchedResult(true);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 py-8 space-y-8 animate-in fade-in duration-300 font-bangla">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-5">
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
            <Award className="w-4 h-4 text-emerald-600" />
            অনলাইন পরীক্ষা ফলাফল ও মার্কশিট অনুসন্ধান
          </span>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            ডিজিটাল ফলাফল ও নম্বরপত্র যাচাই পোর্টাল
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {institution.name_bn}-এর প্রকাশিত সকল সাময়িক, অর্ধ-বার্ষিক ও বার্ষিক পরীক্ষার ফলাফল সঠিক রোল নম্বর বা স্টুডেন্ট আইডি দিয়ে সরাসরি জানুন।
          </p>
        </div>

        {/* Result Search Form */}
        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                প্রকাশিত পরীক্ষার নাম
              </label>
              <select
                value={resultSelectedExamId}
                onChange={(e) => setResultSelectedExamId(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">সর্বশেষ প্রকাশিত পরীক্ষা</option>
                {availablePublishedExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title_bn || ex.title} {ex.academic_session ? `(${ex.academic_session})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                শ্রেণি / বিভাগ
              </label>
              <select
                value={resultSelectedClassId}
                onChange={(e) => setResultSelectedClassId(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">সকল শ্রেণি</option>
                {instClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name_bn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                রোল / শিক্ষার্থী আইডি / ভর্তি নং *
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={64}
                  placeholder="রোল নম্বর বা শিক্ষার্থী আইডি দিন"
                  value={resultSearchQuery}
                  onChange={(e) => setResultSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      executeResultSearch();
                    }
                  }}
                  className="flex-1 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  disabled={isSearching}
                  onClick={executeResultSearch}
                  className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-70 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition-all shrink-0 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{isSearching ? 'খোঁজা হচ্ছে...' : 'ফলাফল দেখুন'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Result Found: Official Marksheet Card */}
        {hasSearchedResult && searchedStudent && (
          <PublicResultMarksheet
            institution={institution}
            isMadrasa={isMadrasa}
            searchedStudent={searchedStudent}
            resultSelectedExamId={remoteResultData?.exam?.id || resultSelectedExamId}
            students={remoteResultData ? [searchedStudent] : students}
            classes={classes}
            instClasses={instClasses}
            instDepartments={instDepartments}
            subjects={subjects}
            exams={remoteResultData ? (remoteResultData.exam ? [remoteResultData.exam] : []) : availablePublishedExams}
            examMarks={remoteResultData ? remoteResultData.marks : examMarks}
            resultSummaries={
              remoteResultData
                ? remoteResultData.resultSummary
                  ? [remoteResultData.resultSummary]
                  : []
                : resultSummaries
            }
            activeTeachers={activeTeachers}
            onResetSearch={() => {
              setHasSearchedResult(false);
              setSearchedStudent(null);
              setRemoteResultData(null);
              setResultSearchQuery('');
            }}
          />
        )}

        {/* Result Not Found State */}
        {hasSearchedResult && !searchedStudent && (
          <div className="p-12 text-center text-slate-400 space-y-3 bg-slate-50 dark:bg-slate-800/40 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700">
            <AlertCircle className="w-12 h-12 mx-auto text-amber-500" />
            <h4 className="font-bold text-base text-slate-800 dark:text-slate-200">
              {searchErrorMessage ? 'সঠিক শ্রেণি নির্বাচন প্রয়োজন' : 'কোনো শিক্ষার্থীর ফলাফল খুঁজে পাওয়া যায়নি'}
            </h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {searchErrorMessage ||
                `আপনার দেওয়া রোল নম্বর, শিক্ষার্থী আইডি বা শ্রেণি সঠিক আছে কিনা পুনরায় যাচাই করুন। কোনো সমস্যার জন্য ${isMadrasa ? 'মাদ্রাসা' : 'প্রতিষ্ঠান'} অফিসে যোগাযোগ করুন।`}
            </p>
            <button
              type="button"
              onClick={() => {
                setHasSearchedResult(false);
                setSearchErrorMessage('');
                setResultSearchQuery('');
              }}
              className="px-4 py-2 bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs"
            >
              পুনরায় অনুসন্ধান করুন
            </button>
          </div>
        )}

        {/* Informational Guidelines when no search is active */}
        {!hasSearchedResult && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            <div className="p-5 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40 space-y-3">
              <h4 className="font-bold text-sm text-emerald-900 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>ফলাফল অনুসন্ধানের নিয়মাবলী</span>
              </h4>
              <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-disc pl-4 leading-relaxed">
                <li>প্রথমে পরীক্ষার নাম (যেমন: ১ম সাময়িক বা অর্ধ-বার্ষিক পরীক্ষা) নির্বাচন করুন।</li>
                <li>শ্রেণি নির্বাচন করুন এবং শিক্ষার্থীর সঠিক রোল নম্বর বা আইডি প্রদান করুন।</li>
                <li>ফলাফল প্রকাশের পর ডিজিটাল মার্কশিট প্রিন্ট করে সংরক্ষণ করতে পারবেন।</li>
                <li>যেকোনো ফলাফল পুনঃমূল্যায়ন বা ত্রুটি সংশোধনের জন্য ৫ কার্যদিবসের মধ্যে আবেদন করতে হবে।</li>
              </ul>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-3">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-500" />
                <span>প্রাতিষ্ঠানিক গ্রেডিং স্কেল</span>
              </h4>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex justify-between">
                  <span>৮০ - ১০০%</span>
                  <span className="font-bold text-emerald-600">A+ (৫.০০)</span>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex justify-between">
                  <span>৭০ - ৭৯%</span>
                  <span className="font-bold text-teal-600">A (৪.০০)</span>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex justify-between">
                  <span>৬০ - ৬৯%</span>
                  <span className="font-bold text-blue-600">A- (৩.৫০)</span>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex justify-between">
                  <span>৫০ - ৫৯%</span>
                  <span className="font-bold text-amber-600">B (৩.০০)</span>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex justify-between">
                  <span>৪০ - ৪৯%</span>
                  <span className="font-bold text-orange-600">C (২.০০)</span>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex justify-between">
                  <span>৩৩ - ৩৯%</span>
                  <span className="font-bold text-yellow-600">D (১.০০)</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
