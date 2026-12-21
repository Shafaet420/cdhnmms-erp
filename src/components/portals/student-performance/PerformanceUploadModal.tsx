import React from 'react';
import { CheckCircle2, Globe, Lock, X } from 'lucide-react';
import { Student, StudentPerformance } from '../../../types';
import { PerformanceStudentSelectorStep } from './upload-modal/PerformanceStudentSelectorStep';
import { PerformanceMediaUploadStep } from './upload-modal/PerformanceMediaUploadStep';
import { PerformanceDetailsStep } from './upload-modal/PerformanceDetailsStep';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface PerformanceUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingItem: StudentPerformance | null;
  isMadrasa: boolean;
  classes: any[];
  studentsForModal: Student[];
  formClassId: string;
  setFormClassId: (val: string) => void;
  formStudentIds: string[];
  onToggleStudentSelection: (studentId: string) => void;
  studentSearchInForm: string;
  setStudentSearchInForm: (val: string) => void;
  formTitle: string;
  setFormTitle: (val: string) => void;
  formCategory: StudentPerformance['category'];
  setFormCategory: (val: StudentPerformance['category']) => void;
  formMediaType: 'photo' | 'video';
  setFormMediaType: (val: 'photo' | 'video') => void;
  formMediaUrl: string;
  setFormMediaUrl: (val: string) => void;
  formThumbnailUrl: string;
  setFormThumbnailUrl: (val: string) => void;
  formDate: string;
  setFormDate: (val: string) => void;
  formBadge: StudentPerformance['appreciation_badge'];
  setFormBadge: (val: StudentPerformance['appreciation_badge']) => void;
  formScore: string;
  setFormScore: (val: string) => void;
  formRemarks: string;
  setFormRemarks: (val: string) => void;
  formTeacherName: string;
  setFormTeacherName: (val: string) => void;
  formIsPublic: boolean;
  setFormIsPublic: (val: boolean) => void;
  canApprovePublic?: boolean;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onVideoFileUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isUploadingVideo?: boolean;
  uploadedVideoInfo?: string;
  onVideoUrlInput: (url: string) => void;
  onSavePerformance: (e: React.FormEvent) => void | Promise<void>;
}

export const PerformanceUploadModal: React.FC<PerformanceUploadModalProps> = ({
  isOpen,
  onClose,
  editingItem,
  isMadrasa,
  classes,
  studentsForModal,
  formClassId,
  setFormClassId,
  formStudentIds,
  onToggleStudentSelection,
  studentSearchInForm,
  setStudentSearchInForm,
  formTitle,
  setFormTitle,
  formCategory,
  setFormCategory,
  formMediaType,
  setFormMediaType,
  formMediaUrl,
  setFormMediaUrl,
  formThumbnailUrl,
  setFormThumbnailUrl,
  formDate,
  setFormDate,
  formBadge,
  setFormBadge,
  formScore,
  setFormScore,
  formRemarks,
  setFormRemarks,
  formTeacherName,
  setFormTeacherName,
  formIsPublic,
  setFormIsPublic,
  canApprovePublic = false,
  onFileUpload,
  onVideoFileUpload,
  isUploadingVideo = false,
  uploadedVideoInfo = '',
  onVideoUrlInput,
  onSavePerformance,
}) => {
  const { isSubmitting, runWithLock } = useSubmitLock();

  if (!isOpen) return null;

  const isBusy = isSubmitting || isUploadingVideo;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploadingVideo) return;
    await runWithLock(() => onSavePerformance(e));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 w-full max-w-3xl shadow-2xl border border-slate-200 dark:border-slate-800 space-y-6 my-8 max-h-[90vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
              {editingItem ? 'তথ্য সম্পাদনা' : 'নতুন পারফরম্যান্স সংযোজন'}
            </span>
            <h3 className="text-xl font-black text-slate-900 dark:text-white mt-1">
              {editingItem ? 'শিক্ষার্থীর পারফরম্যান্স তথ্য হালনাগাদ' : 'শিক্ষার্থীর ছবি বা ভিডিও পারফরম্যান্স আপলোড করুন'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              নির্দিষ্ট শিক্ষার্থী(রা) নির্বাচন করে তাদের অর্জনের ছবি বা ভিডিও লিঙ্ক সংরক্ষণ করুন।
            </p>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-full bg-slate-100 dark:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-6 text-xs">
          <PerformanceStudentSelectorStep
            classes={classes}
            studentsForModal={studentsForModal}
            formClassId={formClassId}
            setFormClassId={setFormClassId}
            formStudentIds={formStudentIds}
            onToggleStudentSelection={onToggleStudentSelection}
            studentSearchInForm={studentSearchInForm}
            setStudentSearchInForm={setStudentSearchInForm}
          />

          <PerformanceMediaUploadStep
            formMediaType={formMediaType}
            setFormMediaType={setFormMediaType}
            formMediaUrl={formMediaUrl}
            setFormMediaUrl={setFormMediaUrl}
            formThumbnailUrl={formThumbnailUrl}
            setFormThumbnailUrl={setFormThumbnailUrl}
            onFileUpload={onFileUpload}
            onVideoFileUpload={onVideoFileUpload}
            isUploadingVideo={isUploadingVideo}
            uploadedVideoInfo={uploadedVideoInfo}
            onVideoUrlInput={onVideoUrlInput}
          />

          <PerformanceDetailsStep
            isMadrasa={isMadrasa}
            formTitle={formTitle}
            setFormTitle={setFormTitle}
            formCategory={formCategory}
            setFormCategory={setFormCategory}
            formBadge={formBadge}
            setFormBadge={setFormBadge}
            formDate={formDate}
            setFormDate={setFormDate}
            formScore={formScore}
            setFormScore={setFormScore}
            formTeacherName={formTeacherName}
            setFormTeacherName={setFormTeacherName}
            formRemarks={formRemarks}
            setFormRemarks={setFormRemarks}
          />

          {/* Public Website & Guardian Portal Approval Toggle (Admins Only) */}
          {canApprovePublic ? (
            <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 cursor-pointer">
              <input
                type="checkbox"
                checked={formIsPublic}
                onChange={(e) => setFormIsPublic(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
              />
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white text-xs">
                  {formIsPublic ? (
                    <Globe className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-amber-600" />
                  )}
                  <span>পাবলিক ওয়েবসাইট ও অভিভাবক পোর্টালে অনুমোদন করে প্রদর্শন করুন</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {formIsPublic
                    ? 'অনুমোদিত (পাবলিক): সংরক্ষণ করার সাথে সাথে অভিভাবক পোর্টাল ও পাবলিক ওয়েবসাইটে লাইভ দেখাবে।'
                    : 'খসড়া / পেন্ডিং (অভ্যন্তরীণ): শুধুমাত্র শিক্ষক ও অ্যাডমিন প্যানেলে সংরক্ষিত থাকবে।'}
                </p>
              </div>
            </label>
          ) : (
            <div className="flex items-start gap-3 p-3.5 rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30">
              <Lock className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                পারফরম্যান্সটি পেন্ডিং অবস্থায় সংরক্ষিত হবে। প্রতিষ্ঠান প্রশাসক অনুমোদন দিলে পাবলিক ওয়েবসাইটে প্রদর্শিত হবে।
              </p>
            </div>
          )}

          {/* Form Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              disabled={isBusy}
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isBusy}
              label={editingItem ? 'হালনাগাদ সংরক্ষণ করুন' : 'পারফরম্যান্স পাবলিশ করুন'}
              loadingLabel={isUploadingVideo ? 'ভিডিও আপলোড হচ্ছে...' : 'সংরক্ষণ হচ্ছে...'}
              icon={<CheckCircle2 className="w-4 h-4" />}
              className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-black rounded-xl shadow-md cursor-pointer"
            />
          </div>
        </form>
      </div>
    </div>
  );
};
