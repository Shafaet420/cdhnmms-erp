import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { safeStorage, fetchWithAuthRetry } from '../../utils/safeStorage';
import { Sparkles, BookOpen, FileText, Lock } from 'lucide-react';
import { getExamPermissions } from '../../utils/examRoleGuards';
import { isMadrasaCategory } from '../../utils/institutionCategory';
import {
  QuestionItem,
  GeneratedPaper,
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

  const isMadrasa = isMadrasaCategory(institution?.category);

  // Generator Config State
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id || '');

  const classSubjects = useMemo(() => {
    const filtered = subjects.filter(
      (s) => !s.class_id || s.class_id === 'all' || s.class_id === selectedClassId
    );
    return filtered.length > 0 ? filtered : subjects;
  }, [subjects, selectedClassId]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(classSubjects[0]?.id || '');

  useEffect(() => {
    if (classes.length > 0 && !classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(classes[0].id);
    }
  }, [classes, selectedClassId]);

  useEffect(() => {
    if (classSubjects.length > 0 && !classSubjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(classSubjects[0].id);
    }
  }, [classSubjects, selectedSubjectId]);

  const sessionLabel = institution.current_session || new Date().getFullYear().toString();
  const [examName, setExamName] = useState<string>(`১ম সাময়িক পরীক্ষা ${sessionLabel}`);
  const [examDuration, setExamDuration] = useState<string>('২ ঘণ্টা ৩০ মিনিট');
  const [fullMarks, setFullMarks] = useState<number>(100);
  const [subjectCode, setSubjectCode] = useState<string>(() => subjects[0]?.code || '১০১');
  const [syllabusTopic, setSyllabusTopic] = useState<string>('');
  const [generationMode, setGenerationMode] = useState<'gemini' | 'bank'>('gemini');
  const [saveGeneratedToBank, setSaveGeneratedToBank] = useState<boolean>(true);

  useEffect(() => {
    const sub = subjects.find((s) => s.id === selectedSubjectId);
    if (sub?.code) {
      setSubjectCode(sub.code);
    }
  }, [selectedSubjectId, subjects]);

  const [paperFormat, setPaperFormat] = useState<'mixed' | 'cq_only' | 'mcq_only' | 'madrasah_special'>('mixed');
  const [cqCount] = useState<number>(4);
  const [cqTotalGiven] = useState<number>(7);
  const [mcqCount] = useState<number>(10);
  const [shortCount] = useState<number>(4);
  const [difficultyRatio, setDifficultyRatio] = useState<'standard' | 'easy' | 'hard'>('standard');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [showAnswerKey, setShowAnswerKey] = useState<boolean>(false);

  // Question Bank Filter State
  const [bankSearch, setBankSearch] = useState<string>('');
  const [bankTypeFilter, setBankTypeFilter] = useState<string>('all');
  const [bankDiffFilter, setBankDiffFilter] = useState<string>('all');
  const [showAddQuestionModal, setShowAddQuestionModal] = useState<boolean>(false);

  const currentInstIdForBank = institution.id || 'inst-001';

  // Institution-owned persisted question bank (no forced global demo seed items)
  const [customQuestions, setCustomQuestions] = useState<QuestionItem[]>(() =>
    safeStorage.getJSON<QuestionItem[]>(`cdhnms_custom_qbank_${currentInstIdForBank}`, [])
  );

  const questionBank = useMemo<QuestionItem[]>(() => customQuestions, [customQuestions]);

  const loadTenantSavedPapersLocal = (instId: string): GeneratedPaper[] => {
    const tenantScoped = safeStorage.getJSON<GeneratedPaper[] | null>(`cdhnms_saved_papers_${instId}`, null);
    if (Array.isArray(tenantScoped)) {
      return tenantScoped.filter((p) => p && !String(p.id || '').startsWith('paper-demo-'));
    }
    return [];
  };

  const [savedPapers, setSavedPapers] = useState<GeneratedPaper[]>(() =>
    loadTenantSavedPapersLocal(currentInstIdForBank)
  );

  const [currentPaper, setCurrentPaper] = useState<GeneratedPaper | null>(() => {
    const initial = loadTenantSavedPapersLocal(currentInstIdForBank);
    return initial[0] || null;
  });

  // Sync question bank & saved papers with server on tenant switch
  useEffect(() => {
    const localCustom = safeStorage.getJSON<QuestionItem[]>(`cdhnms_custom_qbank_${currentInstIdForBank}`, []);
    const localPapers = loadTenantSavedPapersLocal(currentInstIdForBank);
    setCustomQuestions(localCustom);
    setSavedPapers(localPapers);
    setCurrentPaper(localPapers[0] || null);

    if (!canManageQuestionBank) return;
    let cancelled = false;
    fetchWithAuthRetry('/api/exams/question-bank', { method: 'GET' }, currentInstIdForBank)
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const body = await res.json().catch(() => null);
        if (!body?.success || !body.data || cancelled) return;
        const srvCustom = Array.isArray(body.data.customQuestionBank) ? body.data.customQuestionBank : null;
        const srvPapers = Array.isArray(body.data.savedQuestionPapers)
          ? body.data.savedQuestionPapers.filter((p: any) => p && !String(p.id || '').startsWith('paper-demo-'))
          : [];
        if (srvCustom !== null) {
          setCustomQuestions(srvCustom);
          safeStorage.setItem(`cdhnms_custom_qbank_${currentInstIdForBank}`, JSON.stringify(srvCustom));
        }
        if (Array.isArray(body.data.savedQuestionPapers)) {
          setSavedPapers(srvPapers);
          setCurrentPaper((prev) =>
            prev && srvPapers.some((p: any) => p.id === prev.id) ? prev : srvPapers[0] || null
          );
          safeStorage.setItem(`cdhnms_saved_papers_${currentInstIdForBank}`, JSON.stringify(srvPapers));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentInstIdForBank, canManageQuestionBank]);

  const persistQuestionBankToServer = async (
    payload: { customQuestionBank?: QuestionItem[]; savedQuestionPapers?: GeneratedPaper[] },
    rollback?: () => void
  ): Promise<boolean> => {
    if (!institution?.id) {
      rollback?.();
      showToast('প্রতিষ্ঠানের তথ্য লোড হয়নি। অনুগ্রহ করে পেজ রিলোড করুন।', 'error');
      return false;
    }
    try {
      const res = await fetchWithAuthRetry(
        '/api/exams/question-bank',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        institution.id
      );
      const body = await res.json().catch(() => null);
      if (!res.ok || body?.success === false) {
        rollback?.();
        showToast(body?.error || 'সার্ভারে প্রশ্নব্যাংক সংরক্ষণ করা যায়নি।', 'error');
        return false;
      }
      return true;
    } catch {
      rollback?.();
      showToast('সার্ভারের সাথে সংযোগ ব্যর্থ হওয়ায় পরিবর্তনটি সংরক্ষিত হয়নি।', 'error');
      return false;
    }
  };

  const currentInstId = institution?.id || '';

  // Tenant-isolated saved papers
  const tenantSavedPapers = useMemo(() => {
    if (!currentInstId) return [];
    return savedPapers.filter((p) => !p.institution_id || p.institution_id === currentInstId);
  }, [savedPapers, currentInstId]);

  const handleDeleteCustomQuestion = async (questionId: string) => {
    if (!canManageQuestionBank) return;
    const prevCustom = customQuestions;
    const nextCustom = prevCustom.filter((q) => q.id !== questionId);
    setCustomQuestions(nextCustom);
    safeStorage.setItem(`cdhnms_custom_qbank_${currentInstIdForBank}`, JSON.stringify(nextCustom));
    const ok = await persistQuestionBankToServer({ customQuestionBank: nextCustom }, () => {
      setCustomQuestions(prevCustom);
      safeStorage.setItem(`cdhnms_custom_qbank_${currentInstIdForBank}`, JSON.stringify(prevCustom));
    });
    if (ok) {
      showToast('প্রশ্নটি প্রশ্নব্যাংক থেকে মুছে ফেলা হয়েছে।', 'info');
    }
  };

  const handleDeleteSavedPaper = async (paperId: string) => {
    if (!canManageQuestionBank) return;
    const prevPapers = savedPapers;
    const prevCurrent = currentPaper;
    const nextPapers = prevPapers.filter((p) => p.id !== paperId);
    setSavedPapers(nextPapers);
    if (currentPaper?.id === paperId) {
      setCurrentPaper(nextPapers[0] || null);
    }
    safeStorage.setItem(`cdhnms_saved_papers_${currentInstIdForBank}`, JSON.stringify(nextPapers));
    const ok = await persistQuestionBankToServer({ savedQuestionPapers: nextPapers }, () => {
      setSavedPapers(prevPapers);
      setCurrentPaper(prevCurrent);
      safeStorage.setItem(`cdhnms_saved_papers_${currentInstIdForBank}`, JSON.stringify(prevPapers));
    });
    if (ok) {
      showToast('সংরক্ষিত প্রশ্নপত্রটি তালিকা থেকে মুছে ফেলা হয়েছে।', 'info');
    }
  };

  // Handle Real Gemini AI or Institution Question Bank Paper Generation
  const handleGeneratePaper = async () => {
    if (!canManageQuestionBank || isGenerating) return;
    const trimmedExamName = examName.trim();
    if (!trimmedExamName) {
      showToast('অনুগ্রহ করে পরীক্ষার নাম লিখুন।', 'warning');
      return;
    }

    const selectedClass = classes.find((c) => c.id === selectedClassId);
    const selectedSub = subjects.find((s) => s.id === selectedSubjectId);

    if (generationMode === 'bank') {
      if (questionBank.length === 0) {
        showToast(
          'প্রতিষ্ঠানের প্রশ্নব্যাংকে এখনো কোনো প্রশ্ন নেই। নতুন প্রশ্ন যোগ করুন অথবা Gemini AI মোড ব্যবহার করুন।',
          'warning'
        );
        return;
      }

      const newPaper = buildGeneratedPaper({
        questionBank,
        selectedClassId,
        selectedSubjectId,
        selectedClassName: selectedClass?.name_bn,
        selectedSubjectName: selectedSub?.name_bn,
        selectedSubjectCode: selectedSub?.code,
        fallbackSubjectName: subjects[0]?.name_bn,
        institutionId: currentInstIdForBank,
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

      const totalPicked =
        newPaper.cq_questions.length + newPaper.mcq_questions.length + newPaper.short_questions.length;
      if (totalPicked === 0) {
        showToast(
          'নির্বাচিত ফরম্যাটের সাথে মানানসই কোনো প্রশ্ন ব্যাংকে পাওয়া যায়নি। নতুন প্রশ্ন যোগ করুন অথবা Gemini AI ব্যবহার করুন।',
          'warning'
        );
        return;
      }

      const prevPapers = savedPapers;
      const prevCurrent = currentPaper;
      const nextPapers = [newPaper, ...prevPapers];
      setCurrentPaper(newPaper);
      setSavedPapers(nextPapers);
      safeStorage.setItem(`cdhnms_saved_papers_${currentInstIdForBank}`, JSON.stringify(nextPapers));
      const savedOk = await persistQuestionBankToServer({ savedQuestionPapers: nextPapers }, () => {
        setSavedPapers(prevPapers);
        setCurrentPaper(prevCurrent);
        safeStorage.setItem(`cdhnms_saved_papers_${currentInstIdForBank}`, JSON.stringify(prevPapers));
      });
      if (savedOk) {
        showToast('প্রতিষ্ঠানের প্রশ্নব্যাংক থেকে প্রশ্নপত্র সংকলন ও সংরক্ষণ সম্পন্ন হয়েছে।', 'success');
      }
      return;
    }

    // Real Server-Side Gemini AI Generation
    setIsGenerating(true);
    try {
      const sampleRefs = questionBank
        .filter((q) => !selectedSubjectId || q.subject_id === selectedSubjectId)
        .slice(0, 6)
        .map((q) => q.question_text);

      const res = await fetchWithAuthRetry(
        '/api/exams/ai-generate-paper',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            examName: trimmedExamName,
            classId: selectedClassId,
            subjectId: selectedSubjectId,
            className: selectedClass?.name_bn || 'নির্বাচিত শ্রেণি',
            subjectName: selectedSub?.name_bn || subjects[0]?.name_bn || 'পাঠ্য বিষয়',
            subjectCode: subjectCode.trim() || selectedSub?.code || '১০১',
            examDuration: examDuration.trim() || '২ ঘণ্টা ৩০ মিনিট',
            fullMarks: Math.max(10, Math.min(200, Number(fullMarks) || 100)),
            syllabusTopic: syllabusTopic.trim(),
            paperFormat,
            difficultyRatio,
            cqCount,
            mcqCount,
            shortCount,
            isMadrasa,
            sampleQuestions: sampleRefs,
          }),
        },
        currentInstIdForBank
      );

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json?.data?.paper) {
        showToast(
          json?.error || 'Gemini AI দিয়ে প্রশ্নপত্র তৈরি করা যায়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন।',
          'error'
        );
        return;
      }

      const generatedPaper: GeneratedPaper = json.data.paper;
      const generatedQuestions: QuestionItem[] = Array.isArray(json.data.generatedQuestions)
        ? json.data.generatedQuestions
        : [];

      setCurrentPaper(generatedPaper);

      const prevPapers = savedPapers;
      const nextPapers = [generatedPaper, ...prevPapers];
      setSavedPapers(nextPapers);
      safeStorage.setItem(`cdhnms_saved_papers_${currentInstIdForBank}`, JSON.stringify(nextPapers));

      const payloadToSync: { customQuestionBank?: QuestionItem[]; savedQuestionPapers: GeneratedPaper[] } = {
        savedQuestionPapers: nextPapers,
      };
      const prevCustom = customQuestions;
      if (saveGeneratedToBank && generatedQuestions.length > 0) {
        const nextCustom = [...generatedQuestions, ...prevCustom].slice(0, 2000);
        setCustomQuestions(nextCustom);
        safeStorage.setItem(`cdhnms_custom_qbank_${currentInstIdForBank}`, JSON.stringify(nextCustom));
        payloadToSync.customQuestionBank = nextCustom;
      }

      const prevCurrent = currentPaper;
      const savedOk = await persistQuestionBankToServer(payloadToSync, () => {
        setSavedPapers(prevPapers);
        setCurrentPaper(prevCurrent);
        safeStorage.setItem(`cdhnms_saved_papers_${currentInstIdForBank}`, JSON.stringify(prevPapers));
        if (payloadToSync.customQuestionBank) {
          setCustomQuestions(prevCustom);
          safeStorage.setItem(`cdhnms_custom_qbank_${currentInstIdForBank}`, JSON.stringify(prevCustom));
        }
      });
      if (savedOk) {
        showToast('Gemini AI প্রশ্নপত্র সফলভাবে তৈরি ও সার্ভারে সংরক্ষণ করা হয়েছে!', 'success');
      }
    } catch {
      showToast('সার্ভারের সাথে সংযোগে সমস্যা হয়েছে। ইন্টারনেট যাচাই করে পুনরায় চেষ্টা করুন।', 'error');
    } finally {
      setIsGenerating(false);
    }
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

  const handleSaveNewQuestion = async () => {
    if (!canManageQuestionBank) return;
    if (!institution?.id) {
      showToast('প্রতিষ্ঠানের তথ্য লোড হয়নি। অনুগ্রহ করে পেজ রিলোড করুন।', 'error');
      return;
    }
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
      institution_id: institution.id,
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
    const savedOk = await persistQuestionBankToServer({ customQuestionBank: nextCustom }, () => {
      setCustomQuestions(prevCustom);
      safeStorage.setItem(`cdhnms_custom_qbank_${currentInstIdForBank}`, JSON.stringify(prevCustom));
    });
    if (savedOk) {
      setNewQuestionForm(createEmptyQuestionForm());
      setShowAddQuestionModal(false);
      showToast('নতুন প্রশ্ন সফলভাবে প্রশ্নব্যাংকে ও সার্ভারে যুক্ত হয়েছে', 'success');
    }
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
              <span>Gemini AI ও প্রতিষ্ঠানের প্রশ্নব্যাংক {sessionLabel}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              AI প্রশ্নপত্র জেনারেটর ও স্মার্ট প্রশ্নব্যাংক
            </h1>
            <p className="text-sm text-purple-200 mt-1 max-w-2xl">
              {isMadrasa
                ? 'সৃজনশীল (CQ), বহুনির্বাচনী (MCQ), তাহফিজ ও সংক্ষিপ্ত পরীক্ষার পূর্ণাঙ্গ প্রশ্নপত্র Gemini AI অথবা প্রতিষ্ঠানের নিজস্ব প্রশ্নব্যাংক থেকে তৈরি করুন।'
                : 'সৃজনশীল (CQ), বহুনির্বাচনী (MCQ) ও সংক্ষিপ্ত পরীক্ষার পূর্ণাঙ্গ প্রশ্নপত্র Gemini AI অথবা প্রতিষ্ঠানের নিজস্ব প্রশ্নব্যাংক থেকে তৈরি করুন।'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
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
              type="button"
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
              type="button"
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
            subjects={classSubjects}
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
            syllabusTopic={syllabusTopic}
            setSyllabusTopic={setSyllabusTopic}
            generationMode={generationMode}
            setGenerationMode={setGenerationMode}
            saveGeneratedToBank={saveGeneratedToBank}
            setSaveGeneratedToBank={setSaveGeneratedToBank}
            bankQuestionCount={questionBank.length}
            paperFormat={paperFormat}
            setPaperFormat={setPaperFormat}
            cqCount={cqCount}
            cqTotalGiven={cqTotalGiven}
            mcqCount={mcqCount}
            shortCount={shortCount}
            difficultyRatio={difficultyRatio}
            setDifficultyRatio={setDifficultyRatio}
            isGenerating={isGenerating}
            onGeneratePaper={() => void handleGeneratePaper()}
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
