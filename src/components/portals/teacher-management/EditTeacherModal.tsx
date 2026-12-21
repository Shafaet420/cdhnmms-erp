import React, { useState, useEffect } from 'react';
import { Teacher } from '../../../types';
import { Edit3, Save, X } from 'lucide-react';
import {
  normalizeBdMobile,
  isValidBdMobile,
  isValidNid,
  normalizeDigitsOnly,
} from '../../../utils/numberValidation';
import { ProfilePhotoUploader } from '../../common/ProfilePhotoUploader';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface EditTeacherModalProps {
  teacher: Teacher;
  isMadrasa: boolean;
  canEditSensitiveHr?: boolean;
  onSave: (id: string, updates: Partial<Teacher>) => Promise<boolean> | boolean | void;
  showToast: (msg: string, type?: any) => void;
  onClose: () => void;
}

export const EditTeacherModal: React.FC<EditTeacherModalProps> = ({
  teacher,
  isMadrasa,
  canEditSensitiveHr = true,
  onSave,
  showToast,
  onClose,
}) => {
  const [editFormData, setEditFormData] = useState({
    name_bn: teacher.name_bn || '',
    name_en: teacher.name_en || '',
    designation: teacher.designation || '',
    department: teacher.department || '',
    qualification: teacher.qualification || '',
    experience_years: teacher.experience_years || 0,
    joining_date: teacher.joining_date || '',
    salary_amount: teacher.salary_amount || 0,
    mobile: teacher.mobile || '',
    email: teacher.email || '',
    gender: (teacher.gender || 'Male') as 'Male' | 'Female',
    blood_group: teacher.blood_group || 'A+',
    nid: teacher.nid || '',
    address: teacher.address || '',
    photo_url: teacher.photo_url || '',
    assigned_classes: teacher.assigned_classes || [],
    assigned_subjects: teacher.assigned_subjects || [],
    status: (teacher.status || 'active') as Teacher['status'],
  });

  const { isSubmitting, runWithLock } = useSubmitLock();

  useEffect(() => {
    setEditFormData({
      name_bn: teacher.name_bn || '',
      name_en: teacher.name_en || '',
      designation: teacher.designation || '',
      department: teacher.department || '',
      qualification: teacher.qualification || '',
      experience_years: teacher.experience_years || 0,
      joining_date: teacher.joining_date || '',
      salary_amount: teacher.salary_amount || 0,
      mobile: teacher.mobile || '',
      email: teacher.email || '',
      gender: teacher.gender || 'Male',
      blood_group: teacher.blood_group || 'A+',
      nid: teacher.nid || '',
      address: teacher.address || '',
      photo_url: teacher.photo_url || '',
      assigned_classes: teacher.assigned_classes || [],
      assigned_subjects: teacher.assigned_subjects || [],
      status: teacher.status || 'active',
    });
  }, [teacher.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const trimmedName = editFormData.name_bn.trim();
    const trimmedDesignation = editFormData.designation.trim();
    if (!trimmedName || !editFormData.mobile.trim()) {
      showToast('অনুগ্রহ করে শিক্ষকের নাম ও মোবাইল নম্বর পূরণ করুন।', 'warning');
      return;
    }
    if (!trimmedDesignation) {
      showToast('অনুগ্রহ করে শিক্ষকের পদবী পূরণ করুন।', 'warning');
      return;
    }

    const normalizedMobile = normalizeBdMobile(editFormData.mobile);
    if (!isValidBdMobile(normalizedMobile)) {
      showToast('অনুগ্রহ করে সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)', 'warning');
      return;
    }

    const trimmedEmail = editFormData.email.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      showToast('অনুগ্রহ করে সঠিক ইমেইল ঠিকানা দিন অথবা ঘরটি খালি রাখুন।', 'warning');
      return;
    }

    const cleanedNid = normalizeDigitsOnly(editFormData.nid);
    const originalNidDigits = normalizeDigitsOnly(teacher.nid || '');
    const nidWasEdited = cleanedNid !== originalNidDigits;
    const isNidValidOrEmpty = !cleanedNid || isValidNid(cleanedNid);
    if (canEditSensitiveHr && nidWasEdited && !isNidValidOrEmpty) {
      showToast('জাতীয় পরিচয়পত্র (NID) ১০, ১৩ অথবা ১৭ ডিজিটের হতে হবে।', 'warning');
      return;
    }

    const salaryNum = Number(editFormData.salary_amount);
    const expNum = Number(editFormData.experience_years);
    if (!Number.isFinite(salaryNum) || salaryNum < 0 || !Number.isFinite(expNum) || expNum < 0) {
      showToast('বেতন এবং অভিজ্ঞতা ঋণাত্মক হতে পারবে না।', 'warning');
      return;
    }

    const { salary_amount: _sal, nid: _nid, ...safeRest } = editFormData;
    const shouldIncludeNid = canEditSensitiveHr && (nidWasEdited || isNidValidOrEmpty);
    await runWithLock(async () => {
      const ok = await onSave(teacher.id, {
        ...safeRest,
        name_bn: trimmedName,
        name_en: (editFormData.name_en || trimmedName).trim(),
        designation: trimmedDesignation,
        department: editFormData.department.trim(),
        qualification: editFormData.qualification.trim(),
        experience_years: expNum,
        ...(canEditSensitiveHr ? { salary_amount: salaryNum } : {}),
        ...(shouldIncludeNid ? { nid: cleanedNid } : {}),
        joining_date: editFormData.joining_date,
        mobile: normalizedMobile,
        email: trimmedEmail,
        gender: editFormData.gender,
        blood_group: editFormData.blood_group,
        address: editFormData.address.trim(),
        photo_url: editFormData.photo_url.trim(),
        status: editFormData.status,
      });
      if (ok !== false) {
        onClose();
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in overflow-y-auto">
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6">
        <div className="p-4 bg-slate-100 dark:bg-slate-800 flex items-center justify-between border-b border-slate-200 dark:border-slate-700">
          <h3 className="font-bold text-sm sm:text-base flex items-center gap-2 text-slate-900 dark:text-white">
            <Edit3 className="w-4 h-4 text-emerald-600" />
            <span>শিক্ষকের প্রোফাইল ও তথ্য সম্পাদনা</span>
          </h3>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 text-xs max-h-[78vh] overflow-y-auto">
          <ProfilePhotoUploader
            photoUrl={editFormData.photo_url}
            gender={editFormData.gender}
            name={editFormData.name_bn || teacher.name_bn}
            onChange={(nextUrl) => setEditFormData((prev) => ({ ...prev, photo_url: nextUrl }))}
            showToast={showToast}
            compact
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">শিক্ষকের নাম (বাংলায়) *</label>
              <input
                type="text"
                required
                value={editFormData.name_bn}
                onChange={(e) => setEditFormData({ ...editFormData, name_bn: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Name (English)</label>
              <input
                type="text"
                value={editFormData.name_en}
                onChange={(e) => setEditFormData({ ...editFormData, name_en: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">পদবী (Designation) *</label>
              <input
                type="text"
                required
                value={editFormData.designation}
                onChange={(e) => setEditFormData({ ...editFormData, designation: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">বিভাগ (Department)</label>
              <input
                type="text"
                value={editFormData.department}
                onChange={(e) => setEditFormData({ ...editFormData, department: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">শিক্ষাগত যোগ্যতা (Educational Qualification) *</label>
              <input
                type="text"
                required
                value={editFormData.qualification}
                onChange={(e) => setEditFormData({ ...editFormData, qualification: e.target.value })}
                placeholder={isMadrasa ? 'উদা: দাওরায়ে হাদিস / কামিল (মাস্টার্স সমমান)' : 'উদা: স্নাতকোত্তর (মাস্টার্স) / বি.এড'}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">মোবাইল নম্বর *</label>
              <input
                type="tel"
                required
                value={editFormData.mobile}
                onChange={(e) => setEditFormData({ ...editFormData, mobile: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">ইমেইল</label>
              <input
                type="email"
                value={editFormData.email}
                onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">লিঙ্গ (Gender)</label>
              <select
                value={editFormData.gender}
                onChange={(e) => setEditFormData({ ...editFormData, gender: e.target.value as 'Male' | 'Female' })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="Male">পুরুষ (Male)</option>
                <option value="Female">মহিলা (Female)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">রক্তের গ্রুপ</label>
              <select
                value={editFormData.blood_group}
                onChange={(e) => setEditFormData({ ...editFormData, blood_group: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>
            {canEditSensitiveHr && (
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">মাসিক বেতন (টাকা)</label>
                <input
                  type="number"
                  min={0}
                  value={editFormData.salary_amount}
                  onChange={(e) => setEditFormData({ ...editFormData, salary_amount: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            )}
            {canEditSensitiveHr && (
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">জাতীয় পরিচয়পত্র (NID)</label>
                <input
                  type="text"
                  value={editFormData.nid}
                  onChange={(e) => setEditFormData({ ...editFormData, nid: e.target.value })}
                  placeholder="১০ / ১৩ / ১৭ ডিজিট"
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
            )}
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">অভিজ্ঞতা (বছর)</label>
              <input
                type="number"
                min={0}
                value={editFormData.experience_years}
                onChange={(e) => setEditFormData({ ...editFormData, experience_years: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">যোগদানের তারিখ</label>
              <input
                type="date"
                value={editFormData.joining_date}
                onChange={(e) => setEditFormData({ ...editFormData, joining_date: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">অবস্থা (Status)</label>
              <select
                value={editFormData.status || 'active'}
                onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value as Teacher['status'] })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="active">সক্রিয় (Active)</option>
                <option value="leave">ছুটিতে (On Leave)</option>
                <option value="inactive">নিষ্ক্রিয় (Inactive)</option>
                <option value="resigned">অব্যাহতিপ্রাপ্ত (Resigned)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">বর্তমান ঠিকানা</label>
              <input
                type="text"
                value={editFormData.address}
                onChange={(e) => setEditFormData({ ...editFormData, address: e.target.value })}
                placeholder="গ্রাম/মহল্লা, উপজেলা, জেলা"
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isSubmitting}
              label="আপডেট সংরক্ষণ করুন"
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
