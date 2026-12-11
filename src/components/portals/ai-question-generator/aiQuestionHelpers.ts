import { Institution } from '../../../types';
import { getInitialQuestionBank } from './aiQuestionSeedBank';

export interface QuestionItem {
  id: string;
  institution_id?: string;
  class_id: string;
  subject_id: string;
  chapter: string;
  type: 'CQ' | 'MCQ' | 'Short' | 'Tahfiz' | 'Descriptive';
  difficulty: 'সহজ' | 'মাঝারি' | 'কঠিন';
  bloom: 'জ্ঞানমূলক' | 'অনুধাবনমূলক' | 'প্রয়োগমূলক' | 'উচ্চতর দক্ষতা';
  marks: number;
  question_text: string;
  stimulus?: string; // উদ্দীপক
  sub_questions?: { label: string; text: string; marks: number }[]; // ক, খ, গ, ঘ
  options?: { key: string; text: string; isCorrect?: boolean }[]; // MCQ options
  model_answer?: string;
}

export interface GeneratedPaper {
  id: string;
  institution_id?: string;
  title: string;
  class_name: string;
  subject_name: string;
  subject_code: string;
  exam_name: string;
  duration: string;
  full_marks: number;
  general_instructions: string[];
  cq_questions: QuestionItem[];
  mcq_questions: QuestionItem[];
  short_questions: QuestionItem[];
  answer_rubric?: string;
  created_at: string;
}

export { getInitialQuestionBank };

export function buildDefaultPaper(params: {
  bank: QuestionItem[];
  institution: Institution;
  sessionLabel: string;
  isMadrasa: boolean;
  firstClassName?: string;
  firstSubjectName?: string;
  firstSubjectCode?: string;
}): GeneratedPaper {
  const { bank, institution, sessionLabel, isMadrasa, firstClassName, firstSubjectName, firstSubjectCode } = params;
  return {
    id: `paper-demo-${institution.id || '01'}`,
    institution_id: institution.id || 'inst-001',
    title: `১ম সাময়িক পরীক্ষা প্রশ্নপত্র ${sessionLabel}`,
    class_name: firstClassName || '১ম শ্রেণি',
    subject_name: firstSubjectName || (isMadrasa ? 'কুরআনুল কারীম ও তাজবীদ' : 'বাংলা সাহিত্য ও ব্যাকরণ'),
    subject_code: firstSubjectCode || '১০১',
    exam_name: `১ম সাময়িক পরীক্ষা ${sessionLabel}`,
    duration: '২ ঘণ্টা ৩০ মিনিট',
    full_marks: 100,
    general_instructions: [
      'প্রশ্নপত্রের ডানপাশের সংখ্যা প্রশ্নের পূর্ণমান জ্ঞাপক।',
      'ক বিভাগ (সৃজনশীল) থেকে যেকোনো ৪টি এবং খ বিভাগ (সংক্ষিপ্ত) থেকে যেকোনো ৪টি প্রশ্নের উত্তর দাও।',
      'গ বিভাগ (বহুনির্বাচনী)-এর সকল প্রশ্নের উত্তর দেওয়া আবশ্যক।',
      'স্পষ্ট ও পরিচ্ছন্ন হস্তাক্ষরে উত্তরপত্র প্রস্তুত করতে হবে।',
    ],
    cq_questions: [bank[0], bank[1], bank[5]].filter(Boolean),
    mcq_questions: [bank[2], bank[3], bank[4]].filter(Boolean),
    short_questions: [bank[6], bank[7], bank[8]].filter(Boolean),
    answer_rubric: `১ম সাময়িক পরীক্ষা ${sessionLabel} - পূর্ণাঙ্গ উত্তরমালা ও মার্কিং গাইডলাইন প্রস্তুত রয়েছে।`,
    created_at: `${sessionLabel}-০৩-১০`,
  };
}

export function buildGeneratedPaper(params: {
  questionBank: QuestionItem[];
  selectedClassId: string;
  selectedSubjectId: string;
  selectedClassName?: string;
  selectedSubjectName?: string;
  selectedSubjectCode?: string;
  fallbackSubjectName?: string;
  institutionId: string;
  isMadrasa: boolean;
  examName: string;
  examDuration: string;
  fullMarks: number;
  subjectCode: string;
  paperFormat: 'mixed' | 'cq_only' | 'mcq_only' | 'madrasah_special';
  difficultyRatio?: 'standard' | 'easy' | 'hard';
  cqCount: number;
  cqTotalGiven: number;
  mcqCount: number;
  shortCount: number;
}): GeneratedPaper {
  const {
    questionBank,
    selectedClassId,
    selectedSubjectId,
    selectedClassName,
    selectedSubjectName,
    selectedSubjectCode,
    fallbackSubjectName,
    institutionId,
    isMadrasa,
    examName,
    examDuration,
    fullMarks,
    subjectCode,
    paperFormat,
    difficultyRatio = 'standard',
    cqCount,
    cqTotalGiven,
    mcqCount,
    shortCount,
  } = params;

  const difficultyWeight: Record<string, number> =
    difficultyRatio === 'easy'
      ? { 'সহজ': 0, 'মাঝারি': 1, 'কঠিন': 2 }
      : difficultyRatio === 'hard'
      ? { 'কঠিন': 0, 'মাঝারি': 1, 'সহজ': 2 }
      : { 'মাঝারি': 0, 'সহজ': 1, 'কঠিন': 2 };

  const sortByDifficulty = (list: QuestionItem[]) =>
    [...list].sort((a, b) => (difficultyWeight[a.difficulty] ?? 1) - (difficultyWeight[b.difficulty] ?? 1));

  const isShortType = (q: QuestionItem) =>
    q.type === 'Short' || q.type === 'Tahfiz' || q.type === 'Descriptive';

  const relevantCq = questionBank.filter(
    (q) => q.type === 'CQ' && (q.class_id === selectedClassId || q.subject_id === selectedSubjectId)
  );
  const relevantMcq = questionBank.filter(
    (q) => q.type === 'MCQ' && (q.class_id === selectedClassId || q.subject_id === selectedSubjectId)
  );
  const relevantShort = questionBank.filter(
    (q) => isShortType(q) && (q.class_id === selectedClassId || q.subject_id === selectedSubjectId)
  );

  const baseCqs = sortByDifficulty(relevantCq.length > 0 ? relevantCq : questionBank.filter((q) => q.type === 'CQ'));
  const baseMcqs = sortByDifficulty(relevantMcq.length > 0 ? relevantMcq : questionBank.filter((q) => q.type === 'MCQ'));
  const baseShorts = sortByDifficulty(
    relevantShort.length > 0 ? relevantShort : questionBank.filter((q) => isShortType(q))
  );

  const includeCq = paperFormat !== 'mcq_only';
  const includeMcq = paperFormat !== 'cq_only';
  const includeShort = paperFormat === 'mixed' || paperFormat === 'madrasah_special';

  const finalCqs = includeCq ? baseCqs.slice(0, Math.max(1, cqTotalGiven || cqCount)) : [];
  const finalMcqs = includeMcq ? baseMcqs.slice(0, Math.max(1, mcqCount)) : [];
  const finalShorts = includeShort ? baseShorts.slice(0, Math.max(1, shortCount)) : [];

  const requiredCqAnswers = Math.min(finalCqs.length, cqCount);
  const instructions: string[] = ['প্রশ্নপত্রের ডানপাশের সংখ্যা প্রশ্নের পূর্ণমান জ্ঞাপক।'];
  if (finalCqs.length > 0) {
    instructions.push(`ক বিভাগ (সৃজনশীল) থেকে যেকোনো ${requiredCqAnswers}টি প্রশ্নের উত্তর প্রদান করো।`);
  }
  if (finalMcqs.length > 0 || finalShorts.length > 0) {
    instructions.push('সকল বহুনির্বাচনী ও সংক্ষিপ্ত প্রশ্নের উত্তর নির্ভুলভাবে দাও।');
  }
  instructions.push('পরিষ্কার-পরিচ্ছন্ন হাতের লেখা ও সুনির্দিষ্ট উত্তরের জন্য অতিরিক্ত নম্বর বিবেচনায় আসবে।');

  return {
    id: `paper-${Date.now()}`,
    institution_id: institutionId || 'inst-001',
    title: `${examName} - ${selectedSubjectName || 'বিষয়'} প্রশ্নপত্র`,
    class_name: selectedClassName || 'নির্বাচিত শ্রেণি',
    subject_name: selectedSubjectName || fallbackSubjectName || (isMadrasa ? 'কুরআনুল কারীম ও তাজবীদ' : 'পাঠ্য বিষয়'),
    subject_code: subjectCode || selectedSubjectCode || '১০১',
    exam_name: examName,
    duration: examDuration,
    full_marks: fullMarks,
    general_instructions: instructions,
    cq_questions: finalCqs,
    mcq_questions: finalMcqs,
    short_questions: finalShorts,
    answer_rubric: `এআই নির্মিত মডেল উত্তর ও মূল্যায়ন মানদণ্ড: ${selectedSubjectName || ''} (${examName})`,
    created_at: new Date().toISOString().split('T')[0],
  };
}
