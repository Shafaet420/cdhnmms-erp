import { Exam } from '../../../types';

export function buildSemesterModeExams(
  mode: '2-semester' | '3-semester' | '4-semester',
  yr: string,
  currentInstId: string
): Exam[] {
  const idPrefix = currentInstId === 'inst-001' ? 'ex' : `ex-${currentInstId}`;

  if (mode === '2-semester') {
    return [
      {
        id: `${idPrefix}-sem1-${yr}`,
        institution_id: currentInstId,
        title: `অর্ধ-বার্ষিক পরীক্ষা ${yr} (Half-Yearly Examination)`,
        title_bn: `অর্ধ-বার্ষিক পরীক্ষা ${yr}`,
        academic_session: yr,
        exam_type: 'Term-1',
        start_date: `${yr}-06-10`,
        end_date: `${yr}-06-25`,
        status: 'Published',
        approved_by_principal: true,
      },
      {
        id: `${idPrefix}-sem2-${yr}`,
        institution_id: currentInstId,
        title: `বার্ষিক পরীক্ষা ${yr} (Annual Examination)`,
        title_bn: `বার্ষিক পরীক্ষা ${yr}`,
        academic_session: yr,
        exam_type: 'Annual',
        start_date: `${yr}-11-15`,
        end_date: `${yr}-11-30`,
        status: 'Upcoming',
        approved_by_principal: false,
      },
    ];
  }

  if (mode === '3-semester') {
    return [
      {
        id: `${idPrefix}-sem1-${yr}`,
        institution_id: currentInstId,
        title: `প্রথম সাময়িক পরীক্ষা ${yr} (1st Terminal Exam)`,
        title_bn: `প্রথম সাময়িক পরীক্ষা ${yr}`,
        academic_session: yr,
        exam_type: 'Term-1',
        start_date: `${yr}-04-10`,
        end_date: `${yr}-04-22`,
        status: 'Published',
        approved_by_principal: true,
      },
      {
        id: `${idPrefix}-sem2-${yr}`,
        institution_id: currentInstId,
        title: `দ্বিতীয় সাময়িক পরীক্ষা ${yr} (2nd Terminal Exam)`,
        title_bn: `দ্বিতীয় সাময়িক পরীক্ষা ${yr}`,
        academic_session: yr,
        exam_type: 'Term-2',
        start_date: `${yr}-08-10`,
        end_date: `${yr}-08-22`,
        status: 'Ongoing',
        approved_by_principal: false,
      },
      {
        id: `${idPrefix}-sem3-${yr}`,
        institution_id: currentInstId,
        title: `বার্ষিক পরীক্ষা ${yr} (Annual Examination)`,
        title_bn: `বার্ষিক পরীক্ষা ${yr}`,
        academic_session: yr,
        exam_type: 'Annual',
        start_date: `${yr}-11-15`,
        end_date: `${yr}-11-28`,
        status: 'Upcoming',
        approved_by_principal: false,
      },
    ];
  }

  return [
    {
      id: `${idPrefix}-sem1-${yr}`,
      institution_id: currentInstId,
      title: `১ম সেমিস্টার পরীক্ষা ${yr} (1st Semester Exam)`,
      title_bn: `১ম সেমিস্টার পরীক্ষা ${yr}`,
      academic_session: yr,
      exam_type: 'Term-1',
      start_date: `${yr}-03-10`,
      end_date: `${yr}-03-20`,
      status: 'Published',
      approved_by_principal: true,
    },
    {
      id: `${idPrefix}-sem2-${yr}`,
      institution_id: currentInstId,
      title: `২য় সেমিস্টার পরীক্ষা ${yr} (2nd Semester Exam)`,
      title_bn: `২য় সেমিস্টার পরীক্ষা ${yr}`,
      academic_session: yr,
      exam_type: 'Term-2',
      start_date: `${yr}-06-15`,
      end_date: `${yr}-06-28`,
      status: 'Published',
      approved_by_principal: true,
    },
    {
      id: `${idPrefix}-sem3-${yr}`,
      institution_id: currentInstId,
      title: `৩য় সেমিস্টার পরীক্ষা ${yr} (3rd Semester Exam)`,
      title_bn: `৩য় সেমিস্টার পরীক্ষা ${yr}`,
      academic_session: yr,
      exam_type: 'Term-3',
      start_date: `${yr}-09-10`,
      end_date: `${yr}-09-22`,
      status: 'Ongoing',
      approved_by_principal: false,
    },
    {
      id: `${idPrefix}-sem4-${yr}`,
      institution_id: currentInstId,
      title: `৪র্থ সেমিস্টার পরীক্ষা ${yr} (4th Semester Exam)`,
      title_bn: `৪র্থ সেমিস্টার পরীক্ষা ${yr}`,
      academic_session: yr,
      exam_type: 'Annual',
      start_date: `${yr}-11-20`,
      end_date: `${yr}-12-05`,
      status: 'Upcoming',
      approved_by_principal: false,
    },
  ];
}
