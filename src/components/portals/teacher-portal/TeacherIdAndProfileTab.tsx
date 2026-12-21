import React, { useState } from 'react';
import { Teacher } from '../../../types';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import { ProfilePhotoUploader } from '../../common/ProfilePhotoUploader';
import { ShieldCheck, User, Clock, Award, MapPin, Eye, EyeOff, Loader2 } from 'lucide-react';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { useSubmitLock } from '../../common/SubmitActionControls';
import {
  formatSafeDateGb,
  getTeacherStatusBadge,
  maskNidNumber,
} from './teacherPortalHelpers';

interface TeacherIdAndProfileTabProps {
  teacher: Teacher;
  mode: 'id_card' | 'profile';
  onUpdatePhoto?: (nextUrl: string) => Promise<boolean> | boolean | void;
  showToast?: (msg: string, type?: any) => void;
}

export const TeacherIdAndProfileTab: React.FC<TeacherIdAndProfileTabProps> = ({
  teacher,
  mode,
  onUpdatePhoto,
  showToast,
}) => {
  const [showNid, setShowNid] = useState(false);
  const { isSubmitting: isSavingPhoto, runWithLock: runPhotoSaveLock } = useSubmitLock();

  const statusMeta = getTeacherStatusBadge(teacher?.status);
  const safePhotoUrl = isSafeClientUrl(teacher?.photo_url, false)
    ? teacher.photo_url
    : undefined;

  if (mode === 'id_card') {
    return (
      <div className="animate-in zoom-in-95 duration-300 space-y-4">
        <div
          className={`border rounded-2xl p-4 flex items-center justify-between gap-3 ${statusMeta.bannerClasses}`}
        >
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 shrink-0" />
            <div>
              <span className="text-xs font-bold">
                শিক্ষক স্ট্যাটাস: {statusMeta.label} ({teacher.designation || 'শিক্ষক'})
              </span>
              <p className="text-[11px] opacity-85">
                {statusMeta.isActive
                  ? 'কিউআর কোড ভেরিফায়েড অফিসিয়াল শিক্ষক পরিচয়পত্র প্রিন্ট ও ডাউনলোডের জন্য প্রস্তুত।'
                  : 'এই শিক্ষক প্রোফাইলটি বর্তমানে সক্রিয় নয়। তথ্য হালনাগাদের জন্য অফিসে যোগাযোগ করুন।'}
              </p>
            </div>
          </div>
          <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${statusMeta.pillClasses}`}>
            {statusMeta.badgeText}
          </span>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-x-auto">
          <DocumentRenderer
            documentType="Teacher ID Card"
            data={{
              ...teacher,
              name_bn: teacher.name_bn,
              name_en: teacher.name_en,
              teacher_id: teacher.teacher_id,
              designation: teacher.designation,
              department: teacher.department,
              blood_group: teacher.blood_group || 'নির্ধারিত নয়',
              gender: teacher.gender || 'Male',
              joining_date: teacher.joining_date,
              mobile: teacher.mobile,
              photo_url: safePhotoUrl,
              qr_token: `VERIFY-TCH-${teacher.teacher_id || teacher.id}`,
            }}
            hidePrintButton={false}
          />
        </div>
      </div>
    );
  }

  const genderLabel =
    teacher.gender === 'Male'
      ? 'পুরুষ'
      : teacher.gender === 'Female'
      ? 'মহিলা'
      : teacher.gender || 'নির্ধারিত নয়';

  const hasNid = Boolean(String(teacher.nid || '').trim());

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-6 animate-in slide-in-from-bottom-2">
      <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-700">
        <div className="p-2 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 rounded-lg">
          <User size={20} />
        </div>
        <h3 className="font-bold text-lg text-slate-800 dark:text-slate-200">ব্যক্তিগত ও পেশাগত তথ্য</h3>
      </div>

      {onUpdatePhoto && (
        <div className="space-y-2">
          <ProfilePhotoUploader
            photoUrl={teacher.photo_url || ''}
            gender={teacher.gender}
            name={teacher.name_bn}
            onChange={(nextUrl) => {
              void runPhotoSaveLock(() => onUpdatePhoto(nextUrl));
            }}
            showToast={showToast || (() => {})}
          />
          {isSavingPhoto && (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>প্রোফাইল ছবি সংরক্ষণ হচ্ছে...</span>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">যোগদানের তারিখ</p>
            <p className="font-medium text-slate-900 dark:text-white flex items-center gap-2">
              <Clock size={16} className="text-slate-400" />
              {formatSafeDateGb(teacher.joining_date)}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">অভিজ্ঞতা</p>
            <p className="font-medium text-slate-900 dark:text-white flex items-center gap-2">
              <Award size={16} className="text-slate-400" />
              {teacher.experience_years !== undefined && teacher.experience_years !== null
                ? `${teacher.experience_years} বছর`
                : 'নির্ধারিত নয়'}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">সিস্টেম রোল</p>
            <p className="font-medium text-slate-900 dark:text-white inline-flex items-center gap-2">
              <span className="px-2 py-1 bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400 rounded text-xs font-bold">
                {(teacher.role || 'teacher').toUpperCase().replace(/_/g, ' ')}
              </span>
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">ঠিকানা</p>
            <p className="font-medium text-slate-900 dark:text-white flex items-start gap-2">
              <MapPin size={16} className="text-slate-400 shrink-0 mt-0.5" />
              {teacher.address || 'নির্ধারিত নয়'}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">রক্তের গ্রুপ ও লিঙ্গ</p>
            <p className="font-medium text-slate-900 dark:text-white">
              {teacher.blood_group || 'নির্ধারিত নয়'} • {genderLabel}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">এনআইডি নম্বর (সুরক্ষিত)</p>
            <div className="flex items-center gap-2">
              <p className="font-medium font-mono text-slate-900 dark:text-white">
                {showNid && hasNid ? teacher.nid : maskNidNumber(teacher.nid)}
              </p>
              {hasNid && (
                <button
                  type="button"
                  onClick={() => setShowNid((prev) => !prev)}
                  className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  title={showNid ? 'এনআইডি লুকান' : 'এনআইডি দেখুন'}
                >
                  {showNid ? <EyeOff size={12} /> : <Eye size={12} />}
                  <span>{showNid ? 'লুকান' : 'দেখুন'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
