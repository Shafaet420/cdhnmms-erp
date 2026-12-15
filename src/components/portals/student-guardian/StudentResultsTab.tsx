import React, { useState } from 'react';
import { AlertTriangle, Award, CreditCard, Lock, Printer, ShieldCheck, X } from 'lucide-react';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import { printElement } from '../../../utils/printUtils';
import { doesMarkMatchStudent } from '../../../utils/examGradingEngine';
import { buildStudentMarksheetSummary } from './studentGuardianHelpers';

interface StudentResultsTabProps {
  student: any;
  fatherName: string;
  motherName: string;
  guardianMobile: string;
  className: string;
  exams: any[];
  marksheets: any[];
  subjects: any[];
  resultSummaries: any[];
  selectedExamId: string;
  setSelectedExamId: (id: string) => void;
  getExamRemark: (examId: string, studentId: string, studentNum?: string) => string;
  totalDueAmount?: number;
  isFeeCleared?: boolean;
  isMadrasa?: boolean;
  onGoToFees?: () => void;
}

export const StudentResultsTab: React.FC<StudentResultsTabProps> = ({
  student,
  fatherName,
  motherName,
  guardianMobile,
  className,
  exams,
  marksheets,
  subjects,
  resultSummaries,
  selectedExamId,
  setSelectedExamId,
  getExamRemark,
  totalDueAmount = 0,
  isFeeCleared = true,
  isMadrasa = false,
  onGoToFees,
}) => {
  const [showDuePrintConfirm, setShowDuePrintConfirm] = useState(false);

  const selectedExam = exams.find((e) => e.id === selectedExamId);
  const isSelectedExamPublished = Boolean(
    selectedExam && (selectedExam.status === 'Published' || selectedExam.approved_by_principal)
  );
  const selectedStdMarks = selectedExamId
    ? marksheets.filter((m) => doesMarkMatchStudent(m, student) && m.exam_id === selectedExamId)
    : [];
  const canPrintResult = Boolean(isSelectedExamPublished && selectedStdMarks.length > 0);
  const hasDueFees = !isFeeCleared && Number(totalDueAmount || 0) > 0;

  const executeMarksheetPrint = () => {
    printElement(
      (document.querySelector('#student-portal-marksheet-view .print-area') as HTMLElement) ||
        document.getElementById('student-portal-marksheet-view'),
      `Marksheet - ${student.name_bn}`
    );
  };

  const handlePrintClick = () => {
    if (!canPrintResult) return;
    if (hasDueFees) {
      setShowDuePrintConfirm(true);
      return;
    }
    executeMarksheetPrint();
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-2">
      <div
        className={`${
          isSelectedExamPublished
            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/50'
            : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/50'
        } border rounded-2xl p-3.5 flex items-center justify-between gap-3`}
      >
        <div className="flex items-center gap-2.5">
          <ShieldCheck
            className={`w-5 h-5 shrink-0 ${
              isSelectedExamPublished
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          />
          <div>
            <span
              className={`text-xs font-bold ${
                isSelectedExamPublished
                  ? 'text-emerald-900 dark:text-emerald-300'
                  : 'text-amber-900 dark:text-amber-300'
              }`}
            >
              একাডেমিক ফলাফল ও অফিসিয়াল ট্রান্সক্রিপ্ট (Official Marksheet)
            </span>
            <p
              className={`text-[11px] ${
                isSelectedExamPublished
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {isSelectedExamPublished
                ? 'পরীক্ষা কমিটি ও অধ্যক্ষের অনুমোদনক্রমে অফিসিয়াল মার্কশীট প্রস্তুত ও প্রিন্টযোগ্য।'
                : 'নির্বাচিত পরীক্ষার ফলাফল এখনো পরীক্ষা কমিটি ও অধ্যক্ষের চূড়ান্ত অনুমোদনের অপেক্ষায় রয়েছে।'}
            </p>
          </div>
        </div>
        <span
          className={`px-2.5 py-1 text-white rounded-lg text-[11px] font-bold shrink-0 ${
            isSelectedExamPublished ? 'bg-emerald-600' : 'bg-amber-600'
          }`}
        >
          {isSelectedExamPublished ? 'অনুমোদিত ও প্রকাশিত' : 'প্রক্রিয়াধীন'}
        </span>
      </div>

      {hasDueFees && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                বকেয়া ফি সতর্কতা: মোট ৳{Number(totalDueAmount).toLocaleString('bn-BD')} বকেয়া রয়েছে
              </p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300/90 mt-0.5">
                আপনি প্রকাশিত ফলাফল দেখতে পারবেন; তবে অফিসিয়াল সত্যায়িত ট্রান্সক্রিপ্ট ও প্রিন্টের আগে বকেয়া টিউশন ফি পরিশোধ করার জন্য অনুরোধ করা হচ্ছে।
              </p>
            </div>
          </div>
          {onGoToFees && (
            <button
              type="button"
              onClick={onGoToFees}
              className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <CreditCard size={14} />
              <span>ফি পরিশোধ করুন</span>
            </button>
          )}
        </div>
      )}

      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Award className="text-emerald-600" size={24} />
          <h3 className="font-bold text-lg">পরীক্ষার ফলাফল নির্বাচন</h3>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="bg-slate-100 dark:bg-slate-900 border-0 rounded-xl px-4 py-2 font-bold text-slate-800 dark:text-white outline-none cursor-pointer"
          >
            {exams.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title_bn || e.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!canPrintResult}
            onClick={handlePrintClick}
            className={`px-3.5 py-2 ${
              hasDueFees
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
            } disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer`}
            title={
              !canPrintResult
                ? 'ফলাফল প্রকাশিত হলে প্রিন্ট করা যাবে'
                : hasDueFees
                ? 'বকেয়া ফি সতর্কতাসহ মার্কশিট প্রিন্ট / ডাউনলোড'
                : 'মার্কশিট প্রিন্ট / ডাউনলোড'
            }
          >
            <Printer size={14} />
            <span>প্রিন্ট / PDF</span>
          </button>
        </div>
      </div>

      <div
        id="student-portal-marksheet-view"
        className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm overflow-x-auto border border-slate-200 dark:border-slate-700"
      >
        {(() => {
          if (selectedExam && !isSelectedExamPublished) {
            return (
              <div className="p-12 text-center space-y-3">
                <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300 flex items-center justify-center mx-auto">
                  <Lock size={28} />
                </div>
                <h4 className="font-bold text-base text-slate-800 dark:text-white">ফলাফল প্রক্রিয়াকরণাধীন</h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {selectedExam.title_bn || selectedExam.title}-এর ফলাফল এখনো চূড়ান্ত অনুমোদন ও প্রকাশ করা হয়নি। ফলাফল প্রকাশ সম্পন্ন হলে এখানে স্বয়ংক্রিয়ভাবে মার্কশিট প্রদর্শিত হবে।
                </p>
              </div>
            );
          }

          if (selectedStdMarks.length === 0) {
            return <div className="p-10 text-center text-slate-500">এই পরীক্ষার কোনো ফলাফল এখনো প্রকাশিত বা এন্ট্রি করা হয়নি।</div>;
          }

          const summary = buildStudentMarksheetSummary({
            student,
            stdMarks: selectedStdMarks,
            subjects,
            resultSummaries,
            selectedExamId,
            isMadrasa,
          });
          const teacherRemarks = getExamRemark(selectedExamId, student.id, student.student_id);

          return (
            <DocumentRenderer
              documentType="Marksheet"
              data={{
                student_name: student.name_bn,
                student_id: student.student_id,
                roll_no: student.roll_no,
                class_name: className,
                father_name: fatherName,
                mother_name: motherName,
                guardian_mobile: guardianMobile,
                exam_name: selectedExam?.title_bn || selectedExam?.title || 'একাডেমিক ট্রান্সক্রিপ্ট',
                exam_title: selectedExam?.title_bn || selectedExam?.title || 'একাডেমিক ট্রান্সক্রিপ্ট',
                subjects: summary.subjectsData,
                total_marks: `${summary.totalObtained} / ${summary.totalFull}`,
                final_grade: summary.finalGrade,
                final_gpa: summary.finalGpa,
                position: summary.meritPositionLabel,
                teacher_remarks: teacherRemarks,
                is_draft_exam: false,
              }}
            />
          );
        })()}
      </div>

      {showDuePrintConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-amber-200 dark:border-amber-800 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-base">
                    বকেয়া ফি সতর্কতা
                  </h4>
                  <p className="text-xs text-amber-700 dark:text-amber-400 font-semibold">
                    মোট বকেয়া: ৳{Number(totalDueAmount).toLocaleString('bn-BD')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDuePrintConfirm(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              এই শিক্ষার্থীর নামে প্রতিষ্ঠানে ৳{Number(totalDueAmount).toLocaleString('bn-BD')} টিউশন ফি বকেয়া রয়েছে। অফিশিয়াল মার্কশিট প্রিন্ট বা ডাউনলোডের আগে বকেয়া পরিশোধ করা উত্তম। আপনি কি বকেয়া পরিশোধে যেতে চান, নাকি সতর্কতা বুঝে প্রিন্ট করতে চান?
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-end gap-2 pt-2">
              {onGoToFees && (
                <button
                  type="button"
                  onClick={() => {
                    setShowDuePrintConfirm(false);
                    onGoToFees();
                  }}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CreditCard size={14} />
                  <span>ফি পরিশোধে যান</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowDuePrintConfirm(false);
                  executeMarksheetPrint();
                }}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer size={14} />
                <span>সতর্কতা বুঝে প্রিন্ট করুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
