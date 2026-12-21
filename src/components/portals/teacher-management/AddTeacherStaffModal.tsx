import React, { useState, useEffect } from 'react';
import { Institution, AcademicClass, AcademicSubject } from '../../../types';
import { Save, Users, X, Sparkles } from 'lucide-react';
import {
  normalizeBdMobile,
  isValidBdMobile,
  isValidNid,
  normalizeDigitsOnly,
} from '../../../utils/numberValidation';
import { ProfilePhotoUploader } from '../../common/ProfilePhotoUploader';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface AddTeacherStaffModalProps {
  modalType: 'teacher' | 'staff';
  onChangeModalType: (type: 'teacher' | 'staff') => void;
  isMadrasa: boolean;
  institution: Institution;
  activeInstitutionId: string;
  classes: AcademicClass[];
  subjects: AcademicSubject[];
  canEditSensitiveHr?: boolean;
  onAddTeacher: (data: any) => Promise<any> | any;
  onAddStaff: (data: any) => Promise<any> | any;
  showToast: (msg: string, type?: any) => void;
  onClose: () => void;
}

export const AddTeacherStaffModal: React.FC<AddTeacherStaffModalProps> = ({
  modalType,
  onChangeModalType,
  isMadrasa,
  institution,
  activeInstitutionId,
  classes,
  subjects,
  canEditSensitiveHr = true,
  onAddTeacher,
  onAddStaff,
  showToast,
  onClose,
}) => {
  const [formData, setFormData] = useState({
    name_bn: '',
    name_en: '',
    designation: isMadrasa ? 'সহকারী শিক্ষক / উস্তাদ' : 'সহকারী শিক্ষক / প্রভাষক',
    department: isMadrasa ? 'হিফজ ও দ্বীনিয়াত' : 'সাধারণ শিক্ষা বিভাগ',
    qualification: isMadrasa ? 'দাওরায়ে হাদিস / কামিল' : 'স্নাতকোত্তর (মাস্টার্স) / বি.এড',
    experience_years: 2,
    joining_date: new Date().toISOString().split('T')[0],
    salary_amount: 22000,
    mobile: '',
    email: '',
    gender: 'Male' as 'Male' | 'Female',
    blood_group: 'A+',
    nid: '',
    photo_url: '',
    address: institution.address_bn || institution.address || 'বাংলাদেশ',
    assigned_classes: classes[0]?.id ? [classes[0].id] : [],
    assigned_subjects: subjects[0]?.name_bn ? [subjects[0].name_bn] : ['সাধারণ বিষয়'],
  });

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      designation:
        modalType === 'staff'
          ? 'অফিস সহকারী'
          : isMadrasa
          ? 'সহকারী শিক্ষক / উস্তাদ'
          : 'সহকারী শিক্ষক / প্রভাষক',
      department:
        modalType === 'staff'
          ? 'সাধারণ প্রশাসন'
          : isMadrasa
          ? 'হিফজ ও দ্বীনিয়াত'
          : 'সাধারণ শিক্ষা বিভাগ',
      qualification: isMadrasa ? 'দাওরায়ে হাদিস / কামিল' : 'স্নাতকোত্তর (মাস্টার্স) / বি.এড',
      salary_amount: modalType === 'staff' ? 16000 : 22000,
      address: institution.address_bn || institution.address || 'বাংলাদেশ',
      assigned_classes: classes[0]?.id ? [classes[0].id] : [],
      assigned_subjects: subjects[0]?.name_bn ? [subjects[0].name_bn] : ['সাধারণ বিষয়'],
    }));
  }, [institution.id, institution.address_bn, institution.address, isMadrasa, modalType]);

  const { isSubmitting, runWithLock } = useSubmitLock();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const trimmedNameBn = formData.name_bn.trim();
    const trimmedDesignation = formData.designation.trim();
    if (!trimmedNameBn || !formData.mobile.trim()) {
      showToast('অনুগ্রহ করে নাম ও মোবাইল নম্বর দিন।', 'warning');
      return;
    }

    const normalizedMobile = normalizeBdMobile(formData.mobile);
    if (!isValidBdMobile(normalizedMobile)) {
      showToast('অনুগ্রহ করে সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)', 'warning');
      return;
    }

    const trimmedEmail = formData.email.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      showToast('অনুগ্রহ করে সঠিক ইমেইল ঠিকানা দিন অথবা ঘরটি খালি রাখুন।', 'warning');
      return;
    }

    const cleanedNid = normalizeDigitsOnly(formData.nid);
    if (canEditSensitiveHr && cleanedNid && !isValidNid(cleanedNid)) {
      showToast('জাতীয় পরিচয়পত্র (NID) ১০, ১৩ অথবা ১৭ ডিজিটের হতে হবে।', 'warning');
      return;
    }

    const salaryNum = Number(formData.salary_amount);
    if (!Number.isFinite(salaryNum) || salaryNum < 0) {
      showToast('মাসিক বেতন ঋণাত্মক হতে পারবে না।', 'warning');
      return;
    }

    const rawDomain = (institution.domain || '')
      .replace(/^https?:\/\//i, '')
      .split('/')[0]
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9.-]/g, '');
    const codeSlug = (institution.code || 'edu')
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '') || 'edu';
    const emailDomain = rawDomain && rawDomain.includes('.') ? rawDomain : `${codeSlug}.edu.bd`;
    const buildFallbackEmail = (fallbackPrefix: string) => {
      const asciiLocal = (formData.name_en || '')
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '')
        .replace(/^\.+|\.+$/g, '')
        .slice(0, 40);
      return `${asciiLocal || fallbackPrefix}@${emailDomain}`;
    };

    await runWithLock(async () => {
      let created: any = null;
      if (modalType === 'teacher') {
        created = await onAddTeacher({
          institution_id: activeInstitutionId || institution.id || 'inst-001',
          name_bn: trimmedNameBn,
          name_en: (formData.name_en || trimmedNameBn).trim(),
          designation: trimmedDesignation || (isMadrasa ? 'সহকারী শিক্ষক / উস্তাদ' : 'সহকারী শিক্ষক'),
          department: formData.department.trim() || (isMadrasa ? 'হিফজ ও দ্বীনিয়াত' : 'সাধারণ শিক্ষা বিভাগ'),
          qualification: formData.qualification.trim(),
          experience_years: Math.max(0, Number(formData.experience_years) || 0),
          joining_date: formData.joining_date,
          ...(canEditSensitiveHr ? { salary_amount: salaryNum, nid: cleanedNid } : {}),
          mobile: normalizedMobile,
          email: trimmedEmail || buildFallbackEmail('teacher'),
          gender: formData.gender,
          blood_group: formData.blood_group,
          address: formData.address.trim(),
          assigned_classes: formData.assigned_classes,
          assigned_subjects: formData.assigned_subjects,
          status: 'active',
          photo_url: formData.photo_url.trim(),
        });
      } else {
        created = await onAddStaff({
          institution_id: activeInstitutionId || institution.id || 'inst-001',
          name_bn: trimmedNameBn,
          name_en: (formData.name_en || trimmedNameBn).trim(),
          designation: trimmedDesignation || 'অফিস সহকারী',
          department: formData.department.trim() || 'সাধারণ প্রশাসন',
          ...(canEditSensitiveHr ? { salary_amount: salaryNum, nid: cleanedNid } : {}),
          mobile: normalizedMobile,
          email: trimmedEmail || buildFallbackEmail('staff'),
          gender: formData.gender,
          blood_group: formData.blood_group,
          address: formData.address.trim(),
          photo_url: formData.photo_url.trim(),
          status: 'active',
          joining_date: formData.joining_date,
        });
      }

      if (created !== null && created !== false) {
        onClose();
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in overflow-y-auto">
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8">
        <div className="p-4 bg-emerald-700 text-white flex items-center justify-between">
          <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
            <Users className="w-5 h-5" />
            <span>{modalType === 'teacher' ? (isMadrasa ? 'নতুন শিক্ষক / উস্তাদ যোগ' : 'নতুন শিক্ষক যোগ') : 'নতুন কর্মকর্তা / স্টাফ যোগ'}</span>
          </h3>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1 rounded-lg text-emerald-100 hover:bg-white/10 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs max-h-[78vh] overflow-y-auto">
          {/* Type Switcher */}
          <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-2">
            <button
              type="button"
              onClick={() => onChangeModalType('teacher')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                modalType === 'teacher'
                  ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {isMadrasa ? 'শিক্ষক / উস্তাদ' : 'শিক্ষক'}
            </button>
            <button
              type="button"
              onClick={() => onChangeModalType('staff')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                modalType === 'staff'
                  ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              কর্মকর্তা ও কর্মচারী
            </button>
          </div>

          {/* Profile Photo Uploader (optional — defaults to modest gender-aware Islamic avatar) */}
          <ProfilePhotoUploader
            photoUrl={formData.photo_url}
            gender={formData.gender}
            name={formData.name_bn || (modalType === 'teacher' ? 'নতুন শিক্ষক' : 'নতুন স্টাফ')}
            onChange={(nextUrl) => setFormData((prev) => ({ ...prev, photo_url: nextUrl }))}
            showToast={showToast}
            compact
          />

          {/* Automation Explainer Banner */}
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed">
              <strong>স্বয়ংক্রিয় ইউজার ও মেসেজ:</strong> যুক্ত করার সাথে সাথেই {modalType === 'teacher' ? `শিক্ষক আইডি (${institution.code || 'INST'}-TCH-XXX)` : `স্টাফ আইডি (${institution.code || 'INST'}-EMP-XXX)`} দিয়ে অটো ইউজার একাউন্ট তৈরি হবে। মোবাইল নম্বরটি হবে ডিফল্ট পাসওয়ার্ড এবং তৎক্ষণাৎ মোবাইলে এসএমএস চলে যাবে।
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">{modalType === 'teacher' ? 'শিক্ষকের নাম (বাংলায়) *' : 'কর্মকর্তা/স্টাফের নাম (বাংলায়) *'}</label>
              <input
                type="text"
                required
                value={formData.name_bn}
                onChange={(e) => setFormData({ ...formData, name_bn: e.target.value })}
                placeholder={modalType === 'teacher' ? (isMadrasa ? 'উদা: হাফেজ মোঃ কায়সার আহমেদ' : 'উদা: মোঃ কায়সার আহমেদ') : 'উদা: মোহাম্মদ ইউনুস আলী'}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Name (English)</label>
              <input
                type="text"
                value={formData.name_en}
                onChange={(e) => setFormData({ ...formData, name_en: e.target.value })}
                placeholder={modalType === 'teacher' ? 'e.g. Md. Kaysar Ahmed' : 'e.g. Md. Yunus Ali'}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">পদবী (Designation) *</label>
              <input
                type="text"
                required
                value={formData.designation}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                placeholder={modalType === 'teacher' ? (isMadrasa ? 'সহকারী শিক্ষক / উস্তাদ' : 'সহকারী শিক্ষক / প্রভাষক') : 'অফিস সহকারী / কেয়ারটেকার'}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">বিভাগ (Department)</label>
              <input
                type="text"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                placeholder={modalType === 'teacher' ? (isMadrasa ? 'হিফজ ও দ্বীনিয়াত' : 'সাধারণ শিক্ষা বিভাগ') : 'সাধারণ প্রশাসন ও ব্যবস্থাপনা'}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            {modalType === 'teacher' && (
              <div>
                <label className="block font-semibold mb-1">শিক্ষাগত যোগ্যতা</label>
                <input
                  type="text"
                  value={formData.qualification}
                  onChange={(e) => setFormData({ ...formData, qualification: e.target.value })}
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            )}
            <div>
              <label className="block font-semibold mb-1">মোবাইল নম্বর *</label>
              <input
                type="tel"
                required
                value={formData.mobile}
                onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                placeholder="017xxxxxxxx"
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">ইমেইল</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="name@institution.edu.bd"
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">লিঙ্গ (Gender)</label>
              <select
                value={formData.gender}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value as 'Male' | 'Female' })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="Male">পুরুষ (Male)</option>
                <option value="Female">মহিলা (Female)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">রক্তের গ্রুপ</label>
              <select
                value={formData.blood_group}
                onChange={(e) => setFormData({ ...formData, blood_group: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>
            {canEditSensitiveHr && (
              <div>
                <label className="block font-semibold mb-1">মাসিক বেতন (টাকা)</label>
                <input
                  type="number"
                  min={0}
                  value={formData.salary_amount}
                  onChange={(e) => setFormData({ ...formData, salary_amount: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            )}
            {canEditSensitiveHr && (
              <div>
                <label className="block font-semibold mb-1">জাতীয় পরিচয়পত্র (NID)</label>
                <input
                  type="text"
                  value={formData.nid}
                  onChange={(e) => setFormData({ ...formData, nid: e.target.value })}
                  placeholder="১০ / ১৩ / ১৭ ডিজিট"
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
            )}
            <div>
              <label className="block font-semibold mb-1">যোগদানের তারিখ</label>
              <input
                type="date"
                value={formData.joining_date}
                onChange={(e) => setFormData({ ...formData, joining_date: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">বর্তমান ঠিকানা</label>
              <input
                type="text"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="গ্রাম/মহল্লা, উপজেলা, জেলা"
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isSubmitting}
              label="সংরক্ষণ করুন"
              loadingLabel="সংরক্ষণ হচ্ছে..."
              icon={<Save className="w-3.5 h-3.5" />}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
            />
          </div>
        </form>
      </div>
    </div>
  );
};
