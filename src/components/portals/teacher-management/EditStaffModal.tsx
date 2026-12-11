import React, { useState, useEffect } from 'react';
import { Staff } from '../../../types';
import { Edit3, X } from 'lucide-react';
import { normalizeBdMobile, isValidBdMobile } from '../../../utils/numberValidation';

interface EditStaffModalProps {
  staff: Staff;
  canEditSensitiveHr?: boolean;
  onSave: (id: string, updates: Partial<Staff>) => void;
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
    salary_amount: staff.salary_amount || 0,
    joining_date: staff.joining_date || '',
    status: (staff.status || 'active') as 'active' | 'inactive',
  });

  useEffect(() => {
    setEditStaffFormData({
      name_bn: staff.name_bn || '',
      name_en: staff.name_en || '',
      designation: staff.designation || '',
      department: staff.department || '',
      mobile: staff.mobile || '',
      email: staff.email || '',
      salary_amount: staff.salary_amount || 0,
      joining_date: staff.joining_date || '',
      status: staff.status || 'active',
    });
  }, [staff]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = editStaffFormData.name_bn.trim();
    if (!trimmedName || !editStaffFormData.mobile.trim()) {
      showToast('অনুগ্রহ করে স্টাফের নাম ও মোবাইল নম্বর পূরণ করুন।', 'warning');
      return;
    }

    const normalizedMobile = normalizeBdMobile(editStaffFormData.mobile);
    if (!isValidBdMobile(normalizedMobile)) {
      showToast('অনুগ্রহ করে সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)', 'warning');
      return;
    }

    const salaryNum = Number(editStaffFormData.salary_amount);
    if (!Number.isFinite(salaryNum) || salaryNum < 0) {
      showToast('মাসিক বেতন ঋণাত্মক হতে পারবে না।', 'warning');
      return;
    }

    const { salary_amount: _sal, ...safeRest } = editStaffFormData;
    onSave(staff.id, {
      ...safeRest,
      name_bn: trimmedName,
      name_en: (editStaffFormData.name_en || trimmedName).trim(),
      designation: editStaffFormData.designation.trim(),
      department: editStaffFormData.department.trim(),
      mobile: normalizedMobile,
      email: editStaffFormData.email.trim(),
      ...(canEditSensitiveHr ? { salary_amount: salaryNum } : {}),
      status: editStaffFormData.status,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 bg-slate-100 dark:bg-slate-800 flex items-center justify-between border-b border-slate-200 dark:border-slate-700">
          <h3 className="font-bold text-sm sm:text-base flex items-center gap-2 text-slate-900 dark:text-white">
            <Edit3 className="w-4 h-4 text-emerald-600" />
            <span>কর্মকর্তা/স্টাফের প্রোফাইল ও তথ্য সম্পাদনা</span>
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 text-xs">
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
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">যোগদানের তারিখ</label>
              <input
                type="date"
                value={editStaffFormData.joining_date}
                onChange={(e) => setEditStaffFormData({ ...editStaffFormData, joining_date: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">অবস্থা (Status)</label>
              <select
                value={editStaffFormData.status}
                onChange={(e) => setEditStaffFormData({ ...editStaffFormData, status: e.target.value as 'active' | 'inactive' })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="active">সক্রিয় (Active)</option>
                <option value="inactive">নিষ্ক্রিয় (Inactive)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
            >
              বাতিল
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
            >
              আপডেট সংরক্ষণ করুন
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
