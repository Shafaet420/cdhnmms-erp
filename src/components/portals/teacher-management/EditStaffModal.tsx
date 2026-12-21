import React, { useState, useEffect } from 'react';
import { Staff } from '../../../types';
import { Edit3, Save, X } from 'lucide-react';
import {
  normalizeBdMobile,
  isValidBdMobile,
  isValidNid,
  normalizeDigitsOnly,
} from '../../../utils/numberValidation';
import { ProfilePhotoUploader } from '../../common/ProfilePhotoUploader';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface EditStaffModalProps {
  staff: Staff;
  canEditSensitiveHr?: boolean;
  onSave: (id: string, updates: Partial<Staff>) => Promise<boolean> | boolean | void;
  showToast: (msg: string, type?: any) => void;
  onClose: () => void;
}

export const EditStaffModal: React.FC<EditStaffModalProps> = ({
  staff,
  canEditSensitiveHr = true,
  onSave,
  showToast,
  onClose,
}) => {
  const [editStaffFormData, setEditStaffFormData] = useState({
    name_bn: staff.name_bn || '',
    name_en: staff.name_en || '',
    designation: staff.designation || '',
    department: staff.department || '',
    mobile: staff.mobile || '',
    email: staff.email || '',
    gender: (staff.gender || 'Male') as 'Male' | 'Female',
    blood_group: staff.blood_group || 'O+',
    nid: staff.nid || '',
    address: staff.address || '',
    photo_url: staff.photo_url || '',
    salary_amount: staff.salary_amount || 0,
    joining_date: staff.joining_date || '',
    status: (staff.status || 'active') as Staff['status'],
  });

  const { isSubmitting, runWithLock } = useSubmitLock();

  useEffect(() => {
    setEditStaffFormData({
      name_bn: staff.name_bn || '',
      name_en: staff.name_en || '',
      designation: staff.designation || '',
      department: staff.department || '',
      mobile: staff.mobile || '',
      email: staff.email || '',
      gender: staff.gender || 'Male',
      blood_group: staff.blood_group || 'O+',
      nid: staff.nid || '',
      address: staff.address || '',
      photo_url: staff.photo_url || '',
      salary_amount: staff.salary_amount || 0,
      joining_date: staff.joining_date || '',
      status: staff.status || 'active',
    });
  }, [staff.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const trimmedName = editStaffFormData.name_bn.trim();
    const trimmedDesignation = editStaffFormData.designation.trim();
    if (!trimmedName || !editStaffFormData.mobile.trim()) {
      showToast('অনুগ্রহ করে স্টাফের নাম ও মোবাইল নম্বর পূরণ করুন।', 'warning');
      return;
    }
    if (!trimmedDesignation) {
      showToast('অনুগ্রহ করে স্টাফের পদবী পূরণ করুন।', 'warning');
      return;
    }

    const normalizedMobile = normalizeBdMobile(editStaffFormData.mobile);
    if (!isValidBdMobile(normalizedMobile)) {
      showToast('অনুগ্রহ করে সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)', 'warning');
      return;
    }

    const trimmedEmail = editStaffFormData.email.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      showToast('অনুগ্রহ করে সঠিক ইমেইল ঠিকানা দিন অথবা ঘরটি খালি রাখুন।', 'warning');
      return;
    }

    const cleanedNid = normalizeDigitsOnly(editStaffFormData.nid);
    const originalNidDigits = normalizeDigitsOnly(staff.nid || '');
    const nidWasEdited = cleanedNid !== originalNidDigits;
    const isNidValidOrEmpty = !cleanedNid || isValidNid(cleanedNid);
    if (canEditSensitiveHr && nidWasEdited && !isNidValidOrEmpty) {
      showToast('জাতীয় পরিচয়পত্র (NID) ১০, ১৩ অথবা ১৭ ডিজিটের হতে হবে।', 'warning');
      return;
    }

    const salaryNum = Number(editStaffFormData.salary_amount);
    if (!Number.isFinite(salaryNum) || salaryNum < 0) {
      showToast('মাসিক বেতন ঋণাত্মক হতে পারবে না।', 'warning');
      return;
    }

    const { salary_amount: _sal, nid: _nid, ...safeRest } = editStaffFormData;
    const shouldIncludeNid = canEditSensitiveHr && (nidWasEdited || isNidValidOrEmpty);
    await runWithLock(async () => {
      const ok = await onSave(staff.id, {
        ...safeRest,
        name_bn: trimmedName,
        name_en: (editStaffFormData.name_en || trimmedName).trim(),
        designation: trimmedDesignation,
        department: editStaffFormData.department.trim(),
        mobile: normalizedMobile,
        email: trimmedEmail,
        gender: editStaffFormData.gender,
        blood_group: editStaffFormData.blood_group,
        address: editStaffFormData.address.trim(),
        photo_url: editStaffFormData.photo_url.trim(),
        ...(canEditSensitiveHr ? { salary_amount: salaryNum } : {}),
        ...(shouldIncludeNid ? { nid: cleanedNid } : {}),
        status: editStaffFormData.status,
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
            <span>কর্মকর্তা/স্টাফের প্রোফাইল ও তথ্য সম্পাদনা</span>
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
            photoUrl={editStaffFormData.photo_url}
            gender={editStaffFormData.gender}
            name={editStaffFormData.name_bn || staff.name_bn}
            onChange={(nextUrl) => setEditStaffFormData((prev) => ({ ...prev, photo_url: nextUrl }))}
            showToast={showToast}
            compact
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">স্টাফের নাম (বাংলায়) *</label>
              <input
                type="text"
                required
                value={editStaffFormData.name_bn}
                onChange={(e) => setEditStaffFormData({ ...editStaffFormData, name_bn: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Name (English)</label>
              <input
                type="text"
                value={editStaffFormData.name_en}
                onChange={(e) => setEditStaffFormData({ ...editStaffFormData, name_en: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">পদবী (Designation) *</label>
              <input
                type="text"
                required
                value={editStaffFormData.designation}
                onChange={(e) => setEditStaffFormData({ ...editStaffFormData, designation: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">বিভাগ (Department)</label>
              <input
                type="text"
                value={editStaffFormData.department}
                onChange={(e) => setEditStaffFormData({ ...editStaffFormData, department: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">মোবাইল নম্বর *</label>
              <input
                type="tel"
                required
                value={editStaffFormData.mobile}
                onChange={(e) => setEditStaffFormData({ ...editStaffFormData, mobile: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">ইমেইল</label>
              <input
                type="email"
                value={editStaffFormData.email}
                onChange={(e) => setEditStaffFormData({ ...editStaffFormData, email: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">লিঙ্গ (Gender)</label>
              <select
                value={editStaffFormData.gender}
                onChange={(e) => setEditStaffFormData({ ...editStaffFormData, gender: e.target.value as 'Male' | 'Female' })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="Male">পুরুষ (Male)</option>
                <option value="Female">মহিলা (Female)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">রক্তের গ্রুপ</label>
              <select
                value={editStaffFormData.blood_group}
                onChange={(e) => setEditStaffFormData({ ...editStaffFormData, blood_group: e.target.value })}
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
                  value={editStaffFormData.salary_amount}
                  onChange={(e) => setEditStaffFormData({ ...editStaffFormData, salary_amount: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            )}
            {canEditSensitiveHr && (
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">জাতীয় পরিচয়পত্র (NID)</label>
                <input
                  type="text"
                  value={editStaffFormData.nid}
                  onChange={(e) => setEditStaffFormData({ ...editStaffFormData, nid: e.target.value })}
                  placeholder="১০ / ১৩ / ১৭ ডিজিট"
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
            )}
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">যোগদানের তারিখ</label>
              <input
                type="date"
                value={editStaffFormData.joining_date}
                onChange={(e) => setEditStaffFormData({ ...editStaffFormData, joining_date: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">অবস্থা (Status)</label>
              <select
                value={editStaffFormData.status}
                onChange={(e) => setEditStaffFormData({ ...editStaffFormData, status: e.target.value as Staff['status'] })}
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
                value={editStaffFormData.address}
                onChange={(e) => setEditStaffFormData({ ...editStaffFormData, address: e.target.value })}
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
