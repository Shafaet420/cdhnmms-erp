import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { safeStorage, fetchWithAuthRetry } from '../../utils/safeStorage';
import { Sparkles, BookOpen, FileText, Lock } from 'lucide-react';
import { getExamPermissions } from '../../utils/examRoleGuards';
import {
  QuestionItem,
  GeneratedPaper,
  getInitialQuestionBank,
  buildDefaultPaper,
  buildGeneratedPaper,
} from './ai-question-generator/aiQuestionHelpers';
import { QuestionGeneratorConfigPanel } from './ai-question-generator/QuestionGeneratorConfigPanel';
import { QuestionPaperPrintPreview } from './ai-question-generator/QuestionPaperPrintPreview';
import { QuestionBankTab, SavedPapersTab } from './ai-question-generator/QuestionBankAndSavedTabs';
import { AddQuestionModal } from './ai-question-generator/AddQuestionModal';

export const AIQuestionGeneratorPortal: React.FC = () => {
  const { institution, showToast, currentUserRole, currentUserRoles } = useERP();
  const { classes = [], subjects = [] } = useAcademic();
  const { canManageQuestionBank } = getExamPermissions(currentUserRole, currentUserRoles);

  const [activeTab, setActiveTab] = useState<'generator' | 'bank' | 'saved_papers'>('generator');
  const printRef = useRef<HTMLDivElement>(null);

  const isMadrasa =
    !institution?.category ||
    [
      'Qaumi_Madrasa',
      'Alia_Madrasa',
      'Noorani_Hafizia',
      'madrasa_nurani',
      'madrasa_qawmi',
      'madrasa_hifz',
      'islamic_academy',
    ].includes(institution.category);

  // Generator Config State
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id || '');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(subjects[0]?.id || 'sub-01');

  useEffect(() => {
    if (classes.length > 0 && !classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(classes[0].id);
    }
  }, [classes, selectedClassId]);

  useEffect(() => {
    if (subjects.length > 0 && !subjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  const sessionLabel = institution.current_session || new Date().getFullYear().toString();
  const [examName, setExamName] = useState<string>(`১ম সাময়িক পরীক্ষা ${sessionLabel}`);
  const [examDuration, setExamDuration] = useState<string>('২ ঘণ্টা ৩০ মিনিট');
  const [fullMarks, setFullMarks] = useState<number>(100);
  const [subjectCode, setSubjectCode] = useState<string>(() => subjects[0]?.code || '১০১');

  useEffect(() => {
    const sub = subjects.find((s) => s.id === selectedSubjectId);
    if (sub?.code) {
      setSubjectCode(sub.code);
    }
  }, [selectedSubjectId, subjects]);

  const [paperFormat, setPaperFormat] = useState<'mixed' | 'cq_only' | 'mcq_only' | 'madrasah_special'>('mixed');
  const [cqCount] = useState<number>(7);
  const [cqTotalGiven] = useState<number>(11);
  const [mcqCount] = useState<number>(30);
  const [shortCount] = useState<number>(10);
  const [difficultyRatio, setDifficultyRatio] = useState<'standard' | 'easy' | 'hard'>('standard');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [showAnswerKey, setShowAnswerKey] = useState<boolean>(false);
  const genTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (genTimerRef.current) {
        clearTimeout(genTimerRef.current);
      }
    };
  }, []);

  // Question Bank Filter State
  const [bankSearch, setBankSearch] = useState<string>('');
  const [bankTypeFilter, setBankTypeFilter] = useState<string>('all');
  const [bankDiffFilter, setBankDiffFilter] = useState<string>('all');
  const [showAddQuestionModal, setShowAddQuestionModal] = useState<boolean>(false);

  const defaultClsId = classes[0]?.id || 'cls-01';
  const defaultSubId = subjects[0]?.id || 'sub-01';
  const secondSubId = subjects[1]?.id || defaultSubId;
  const thirdSubId = subjects[2]?.id || defaultSubId;
  const currentInstIdForBank = institution.id || 'inst-001';

  const makeDefaultPaper = (bank: QuestionItem[]) =>
    buildDefaultPaper({
      bank,
      institution,
      sessionLabel,
      isMadrasa,
      firstClassName: classes[0]?.name_bn,
      firstSubjectName: subjects[0]?.name_bn,
      firstSubjectCode: subjects[0]?.code,
    });

  // Initial Question Bank Data (Authentic Bangladeshi School & Madrasah curriculum + tenant-scoped custom questions)
  const [customQuestions, setCustomQuestions] = useState<QuestionItem[]>(() =>
    safeStorage.getJSON<QuestionItem[]>(`cdhnms_custom_qbank_${currentInstIdForBank}`, [])
  );

  const questionBank = useMemo<QuestionItem[]>(() => {
    const base = getInitialQuestionBank(isMadrasa, defaultClsId, defaultSubId, secondSubId, thirdSubId);
    return [...customQuestions, ...base];
  }, [customQuestions, isMadrasa, defaultClsId, defaultSubId, secondSubId, thirdSubId]);

  // Generated Paper State
  const [currentPaper, setCurrentPaper] = useState<GeneratedPaper | null>(() =>
    makeDefaultPaper(getInitialQuestionBank(isMadrasa, defaultClsId, defaultSubId, secondSubId, thirdSubId))
  );

  const loadTenantSavedPapersLocal = (instId: string, fallbackPaper: GeneratedPaper | null): GeneratedPaper[] => {
    const tenantScoped = safeStorage.getJSON<GeneratedPaper[] | null>(`cdhnms_saved_papers_${instId}`, null);
    if (Array.isArray(tenantScoped)) return tenantScoped.filter(Boolean);
    // One-time migration from legacy key filtered strictly to current tenant
    const legacy = safeStorage.getJSON<GeneratedPaper[]>('cdhnms_saved_papers', []);
    if (Array.isArray(legacy) && legacy.length > 0) {
      const own = legacy.filter((p) =>
        p && (p.institution_id ? p.institution_id === instId : instId === 'inst-001')
      );
      if (own.length > 0) return own;
    }
    return fallbackPaper ? [fallbackPaper] : [];
  };

  const [savedPapers, setSavedPapers] = useState<GeneratedPaper[]>(() =>
    loadTenantSavedPapersLocal(currentInstIdForBank, currentPaper)
  );

  // Sync question bank & saved papers with server on tenant switch
  useEffect(() => {
    const localCustom = safeStorage.getJSON<QuestionItem[]>(`cdhnms_custom_qbank_${currentInstIdForBank}`, []);
    const base = getInitialQuestionBank(isMadrasa, defaultClsId, defaultSubId, secondSubId, thirdSubId);
    const defaultPaper = makeDefaultPaper([...localCustom, ...base]);
    setCustomQuestions(localCustom);
    setCurrentPaper(defaultPaper);
    setSavedPapers(loadTenantSavedPapersLocal(currentInstIdForBank, defaultPaper));

    if (!canManageQuestionBank) return;
    let cancelled = false;
    fetchWithAuthRetry('/api/exams/question-bank', { method: 'GET' }, currentInstIdForBank)
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const body = await res.json().catch(() => null);
        if (!body?.success || !body.data || cancelled) return;
        const srvCustom = Array.isArray(body.data.customQuestionBank) ? body.data.customQuestionBank : null;
        const srvPapers = Array.isArray(body.data.savedQuestionPapers) ? body.data.savedQuestionPapers : [];
        if (srvCustom !== null) {
          setCustomQuestions(srvCustom);
          safeStorage.setItem(`cdhnms_custom_qbank_${currentInstIdForBank}`, JSON.stringify(srvCustom));
        }
        if (srvPapers.length > 0) {
          setSavedPapers(srvPapers);
          safeStorage.setItem(`cdhnms_saved_papers_${currentInstIdForBank}`, JSON.stringify(srvPapers));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentInstIdForBank, isMadrasa, defaultClsId, defaultSubId, canManageQuestionBank]);

  const persistQuestionBankToServer = (
    payload: { customQuestionBank?: QuestionItem[]; savedQuestionPapers?: GeneratedPaper[] },
    rollback?: () => void
  ) => {
    fetchWithAuthRetry(
      '/api/exams/question-bank',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      currentInstIdForBank
    )
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok || body?.success === false) {
          rollback?.();
          showToast(body?.error || 'সার্ভারে প্রশ্নব্যাংক সংরক্ষণ করা যায়নি।', 'error');
        }
      })
      .catch(() => {});
  };

  const currentInstId = institution.id || 'inst-001';

  // Tenant-isolated saved papers
  const tenantSavedPapers = useMemo(() => {
    return savedPapers.filter((p) =>
      p.institution_id ? p.institution_id === currentInstId : currentInstId === 'inst-001'
    );
  }, [savedPapers, currentInstId]);

  const handleDeleteCustomQuestion = (questionId: string) => {
    if (!canManageQuestionBank) return;
    const prevCustom = customQuestions;
    const nextCustom = prevCustom.filter((q) => q.id !== questionId);
    setCustomQuestions(nextCustom);
    safeStorage.setItem(`cdhnms_custom_qbank_${currentInstIdForBank}`, JSON.stringify(nextCustom));
    persistQuestionBankToServer({ customQuestionBank: nextCustom }, () => {
      setCustomQuestions(prevCustom);
      safeStorage.setItem(`cdhnms_custom_qbank_${currentInstIdForBank}`, JSON.stringify(prevCustom));
    });
    showToast('কাস্টম প্রশ্নটি প্রশ্নব্যাংক থেকে মুছে ফেলা হয়েছে।', 'info');
  };

  const handleDeleteSavedPaper = (paperId: string) => {
    if (!canManageQuestionBank) return;
    const prevPapers = savedPapers;
    const nextPapers = prevPapers.filter((p) => p.id !== paperId);
    setSavedPapers(nextPapers);
    safeStorage.setItem(`cdhnms_saved_papers_${currentInstIdForBank}`, JSON.stringify(nextPapers));
    persistQuestionBankToServer({ savedQuestionPapers: nextPapers }, () => {
      setSavedPapers(prevPapers);
      safeStorage.setItem(`cdhnms_saved_papers_${currentInstIdForBank}`, JSON.stringify(prevPapers));
    });
    showToast('সংরক্ষিত প্রশ্নপত্রটি তালিকা থেকে মুছে ফেলা হয়েছে।', 'info');
  };

  // Handle AI Paper Generation
  const handleGeneratePaper = () => {
    if (!canManageQuestionBank) return;
    const trimmedExamName = examName.trim();
    if (!trimmedExamName) {
      showToast('অনুগ্রহ করে পরীক্ষার নাম লিখুন।', 'warning');
      return;
    }

    if (genTimerRef.current) {
      clearTimeout(genTimerRef.current);
    }

    setIsGenerating(true);
    const selectedClass = classes.find((c) => c.id === selectedClassId);
    const selectedSub = subjects.find((s) => s.id === selectedSubjectId);

    genTimerRef.current = setTimeout(() => {
      const newPaper = buildGeneratedPaper({
        questionBank,
        selectedClassId,
        selectedSubjectId,
        selectedClassName: selectedClass?.name_bn,
        selectedSubjectName: selectedSub?.name_bn,
        selectedSubjectCode: selectedSub?.code,
        fallbackSubjectName: subjects[0]?.name_bn,
        institutionId: institution.id || 'inst-001',
        isMadrasa,
        examName: trimmedExamName,
        examDuration: examDuration.trim() || '২ ঘণ্টা ৩০ মিনিট',
        fullMarks: Math.max(10, Math.min(200, Number(fullMarks) || 100)),
        subjectCode: subjectCode.trim() || selectedSub?.code || '১০১',
        paperFormat,
        difficultyRatio,
        cqCount,
        cqTotalGiven,
        mcqCount,
        shortCount,
      });

      setCurrentPaper(newPaper);
      setSavedPapers((prev) => {
        const next = [newPaper, ...prev];
        safeStorage.setItem(`cdhnms_saved_papers_${currentInstIdForBank}`, JSON.stringify(next));
        persistQuestionBankToServer({ savedQuestionPapers: next }, () => {
          setSavedPapers(prev);
          safeStorage.setItem(`cdhnms_saved_papers_${currentInstIdForBank}`, JSON.stringify(prev));
        });
        return next;
      });
      setIsGenerating(false);
      genTimerRef.current = null;
      showToast('এআই প্রশ্নপত্র সফলভাবে জেনারেট ও সার্ভারে সংরক্ষণ করা হয়েছে!', 'success');
    }, 800);
  };

  const createEmptyQuestionForm = (): Partial<QuestionItem> => ({
    type: 'CQ',
    difficulty: 'মাঝারি',
    bloom: 'প্রয়োগমূলক',
    marks: 10,
    chapter: '১ম অধ্যায়',
    stimulus: '',
    question_text: '',
    model_answer: '',
    options: [
      { key: 'ক', text: '', isCorrect: true },
      { key: 'খ', text: '', isCorrect: false },
      { key: 'গ', text: '', isCorrect: false },
      { key: 'ঘ', text: '', isCorrect: false },
    ],
  });

  // Add Question Modal state
  const [newQuestionForm, setNewQuestionForm] = useState<Partial<QuestionItem>>(createEmptyQuestionForm);

  const handleSaveNewQuestion = () => {
    if (!canManageQuestionBank) return;
    const trimmedText = (newQuestionForm.question_text || '').trim();
    if (!trimmedText) {
      showToast('অনুগ্রহ করে প্রশ্নের বিবরণ লিখুন', 'warning');
      return;
    }

    const qType = (newQuestionForm.type as QuestionItem['type']) || 'CQ';
    let builtOptions: QuestionItem['options'] = undefined;
    if (qType === 'MCQ') {
      const rawOpts = newQuestionForm.options || createEmptyQuestionForm().options!;
      const filledOpts = rawOpts.map((o) => ({ ...o, text: (o.text || '').trim() }));
      if (filledOpts.some((o) => !o.text)) {
        showToast('বহুনির্বাচনী (MCQ) প্রশ্নের চারটি অপশনই (ক, খ, গ, ঘ) পূরণ করুন।', 'warning');
        return;
      }
      const hasCorrect = filledOpts.some((o) => o.isCorrect);
      builtOptions = hasCorrect ? filledOpts : filledOpts.map((o, i) => ({ ...o, isCorrect: i === 0 }));
    }

    const parsedMarks = Number(newQuestionForm.marks);
    const defaultMarks = qType === 'MCQ' ? 1 : qType === 'Short' ? 2 : 10;
    const safeMarks = Number.isFinite(parsedMarks) && parsedMarks > 0 ? Math.min(100, parsedMarks) : defaultMarks;

    const newQ: QuestionItem = {
      id: `qb-${Date.now()}`,
      institution_id: institution.id || 'inst-001',
      class_id: selectedClassId,
      subject_id: selectedSubjectId,
      chapter: (newQuestionForm.chapter || '').trim() || '১ম অধ্যায়',
      type: qType,
      difficulty: (newQuestionForm.difficulty as QuestionItem['difficulty']) || 'মাঝারি',
      bloom: (newQuestionForm.bloom as QuestionItem['bloom']) || 'প্রয়োগমূলক',
      marks: safeMarks,
      stimulus: (newQuestionForm.stimulus || '').trim() || undefined,
      question_text: trimmedText,
      model_answer: (newQuestionForm.model_answer || '').trim() || undefined,
      options: builtOptions,
      sub_questions:
        qType === 'CQ'
          ? [
              { label: 'ক', text: 'জ্ঞানমূলক অংশ লিখুন', marks: 1 },
              { label: 'খ', text: 'অনুধাবনমূলক অংশ লিখুন', marks: 2 },
              { label: 'গ', text: 'প্রয়োগমূলক উদ্দীপকভিত্তিক অংশ', marks: 3 },
              { label: 'ঘ', text: 'উচ্চতর দক্ষতা বিশ্লেষণ অংশ', marks: 4 },
            ]
          : undefined,
    };
    const prevCustom = customQuestions;
    const nextCustom = [newQ, ...prevCustom];
    setCustomQuestions(nextCustom);
    safeStorage.setItem(`cdhnms_custom_qbank_${currentInstIdForBank}`, JSON.stringify(nextCustom));
    persistQuestionBankToServer({ customQuestionBank: nextCustom }, () => {
      setCustomQuestions(prevCustom);
      safeStorage.setItem(`cdhnms_custom_qbank_${currentInstIdForBank}`, JSON.stringify(prevCustom));
    });
    setNewQuestionForm(createEmptyQuestionForm());
    setShowAddQuestionModal(false);
    showToast('নতুন প্রশ্ন সফলভাবে প্রশ্নব্যাংকে ও সার্ভারে যুক্ত হয়েছে', 'success');
  };

  if (!canManageQuestionBank) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-amber-200 dark:border-amber-800 p-10 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          প্রশ্নব্যাংক ও প্রশ্নপত্র জেনারেটর সংরক্ষিত
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          শুধুমাত্র অনুমোদিত শিক্ষক, পরীক্ষা নিয়ন্ত্রক এবং প্রশাসনিক কর্তৃপক্ষ প্রশ্নব্যাংক ও প্রশ্নপত্র তৈরি বা দেখতে পারবেন।
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white p-6 rounded-2xl shadow-lg border border-purple-500/30 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-96 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-purple-500/20 via-transparent to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-purple-300 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span>
                {isMadrasa
                  ? 'NCTB ও বাংলাদেশ মাদরাসা শিক্ষাবোর্ড স্ট্যান্ডার্ড'
                  : 'NCTB ও জাতীয় শিক্ষাক্রম বোর্ড স্ট্যান্ডার্ড'}
              </span>
              <span aria-hidden="true">·</span>
              <span>স্বয়ংক্রিয় প্রশ্ন প্রণয়ন {sessionLabel}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              AI প্রশ্নপত্র জেনারেটর ও স্মার্ট প্রশ্নব্যাংক
            </h1>
            <p className="text-sm text-purple-200 mt-1 max-w-2xl">
              {isMadrasa
                ? 'সৃজনশীল (CQ), বহুনির্বাচনী (MCQ), তাহফিজ ও সংক্ষিপ্ত পরীক্ষার পূর্ণাঙ্গ প্রশ্নপত্র নিমেষেই তৈরি করুন এবং বোর্ড স্ট্যান্ডার্ড প্রিন্ট ও উত্তরমালা সংগ্রহ করুন।'
                : 'সৃজনশীল (CQ), বহুনির্বাচনী (MCQ) ও সংক্ষিপ্ত পরীক্ষার পূর্ণাঙ্গ প্রশ্নপত্র নিমেষেই তৈরি করুন এবং বোর্ড স্ট্যান্ডার্ড প্রিন্ট ও উত্তরমালা সংগ্রহ করুন।'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setActiveTab('generator')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'generator'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30 border border-purple-400'
                  : 'bg-white/10 hover:bg-white/20 text-purple-200 border border-white/10'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              প্রশ্নপত্র তৈরি ইঞ্জিন
            </button>
            <button
              onClick={() => setActiveTab('bank')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'bank'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30 border border-purple-400'
                  : 'bg-white/10 hover:bg-white/20 text-purple-200 border border-white/10'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              প্রশ্নব্যাংক ({questionBank.length})
            </button>
            <button
              onClick={() => setActiveTab('saved_papers')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'saved_papers'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30 border border-purple-400'
                  : 'bg-white/10 hover:bg-white/20 text-purple-200 border border-white/10'
              }`}
            >
              <FileText className="w-4 h-4" />
              সংরক্ষিত প্রশ্নপত্র ({tenantSavedPapers.length})
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: AI GENERATOR */}
      {activeTab === 'generator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <QuestionGeneratorConfigPanel
            classes={classes}
            subjects={subjects}
            isMadrasa={isMadrasa}
            selectedClassId={selectedClassId}
            setSelectedClassId={setSelectedClassId}
            selectedSubjectId={selectedSubjectId}
            setSelectedSubjectId={setSelectedSubjectId}
            examName={examName}
            setExamName={setExamName}
            subjectCode={subjectCode}
            setSubjectCode={setSubjectCode}
            examDuration={examDuration}
            setExamDuration={setExamDuration}
            fullMarks={fullMarks}
            setFullMarks={setFullMarks}
            paperFormat={paperFormat}
            setPaperFormat={setPaperFormat}
            cqCount={cqCount}
            cqTotalGiven={cqTotalGiven}
            mcqCount={mcqCount}
            shortCount={shortCount}
            difficultyRatio={difficultyRatio}
            setDifficultyRatio={setDifficultyRatio}
            isGenerating={isGenerating}
            onGeneratePaper={handleGeneratePaper}
          />
          <QuestionPaperPrintPreview
            printRef={printRef}
            institution={institution}
            isMadrasa={isMadrasa}
            currentPaper={currentPaper}
            cqCount={cqCount}
            showAnswerKey={showAnswerKey}
            setShowAnswerKey={setShowAnswerKey}
          />
        </div>
      )}

      {/* TAB 2: QUESTION BANK REPOSITORY */}
      {activeTab === 'bank' && (
        <QuestionBankTab
          institutionId={institution.id || 'inst-001'}
          questionBank={questionBank}
          bankSearch={bankSearch}
          setBankSearch={setBankSearch}
          bankTypeFilter={bankTypeFilter}
          setBankTypeFilter={setBankTypeFilter}
          bankDiffFilter={bankDiffFilter}
          setBankDiffFilter={setBankDiffFilter}
          onOpenAddModal={() => setShowAddQuestionModal(true)}
          onDeleteQuestion={handleDeleteCustomQuestion}
        />
      )}

      {/* TAB 3: SAVED PAPERS */}
      {activeTab === 'saved_papers' && (
        <SavedPapersTab
          tenantSavedPapers={tenantSavedPapers}
          onLoadPaper={(paper) => {
            setCurrentPaper(paper);
            setActiveTab('generator');
            showToast('প্রশ্নপত্র প্রিভিউতে লোড করা হয়েছে', 'info');
          }}
          onDeletePaper={handleDeleteSavedPaper}
        />
      )}

      {/* Add Question Modal */}
      <AddQuestionModal
        isOpen={showAddQuestionModal}
        isMadrasa={isMadrasa}
        newQuestionForm={newQuestionForm}
        setNewQuestionForm={setNewQuestionForm}
        onClose={() => setShowAddQuestionModal(false)}
        onSave={handleSaveNewQuestion}
      />
    </div>
  );
};
