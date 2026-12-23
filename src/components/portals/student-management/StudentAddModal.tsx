import React, { useState, useEffect } from 'react';
import { GraduationCap, Save, Sparkles, X } from 'lucide-react';
import { Student } from '../../../types';
import { computeNextRollForClass, NewStudentFormState } from './studentManagementHelpers';
import { normalizeDigitsOnly, isValidBirthRegNo } from '../../../utils/numberValidation';
import { ActionSubmitButton } from '../../common/SubmitActionControls';

interface StudentAddModalProps {
  showAddModal: boolean;
  setShowAddModal: (open: boolean) => void;
  formData: NewStudentFormState;
  setFormData: React.Dispatch<React.SetStateAction<NewStudentFormState>>;
  classes: any[];
  students: Student[];
  isSavingStudent: boolean;
  postAdmissionFeeDue?: boolean;
  setPostAdmissionFeeDue?: (val: boolean) => void;
  onSaveNewStudent: (e: React.FormEvent) => Promise<void>;
}

export const StudentAddModal: React.FC<StudentAddModalProps> = ({
  showAddModal,
  setShowAddModal,
  formData,
  setFormData,
  classes,
  students,
  isSavingStudent,
  postAdmissionFeeDue = false,
  setPostAdmissionFeeDue,
  onSaveNewStudent,
}) => {
  const [sameAsPresent, setSameAsPresent] = useState(true);

  useEffect(() => {
    if (showAddModal) {
      setSameAsPresent(
        !formData.permanent_address || formData.permanent_address === formData.present_address
      );
    }
  }, [showAddModal]);

  if (!showAddModal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in overflow-y-auto">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8">
        <div className="p-4 bg-emerald-700 text-white flex items-center justify-between">
          <h3 className="font-bold text-base flex items-center gap-2">
            <GraduationCap className="w-5 h-5" />
            <span>নতুন শিক্ষার্থী ভর্তি ও অটো ইউজার নিবন্ধন</span>
          </h3>
          <button
            type="button"
            disabled={isSavingStudent}
            onClick={() => setShowAddModal(false)}
            className="p-1 rounded-lg text-emerald-100 hover:bg-white/10 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSaveNewStudent} className="p-5 space-y-3.5 text-xs max-h-[75vh] overflow-y-auto">
          {/* Automation Explainer Banner */}
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed">
              <strong>স্বয়ংক্রিয় ইউজার ও মেসেজ:</strong> শিক্ষার্থী ভর্তি সম্পন্ন হওয়ার সাথে সাথে স্টুডেন্ট আইডি ও অভিভাবকের মোবাইল নম্বর দিয়ে অটো লগইন ইউজার একাউন্ট তৈরি হবে। নিরাপদ ৬-অঙ্কের গোপন পিন স্বয়ংক্রিয়ভাবে তৈরি হবে এবং তৎক্ষণাৎ মোবাইলে কনফার্মেশন এসএমএস চলে যাবে।
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">শিক্ষার্থীর নাম (বাংলায়) *</label>
              <input
                type="text"
                required
                value={formData.name_bn}
                onChange={(e) => setFormData({ ...formData, name_bn: e.target.value })}
                placeholder="উদা: মোঃ আব্দুল্লাহ আল নোমান"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Name (English)</label>
              <input
                type="text"
                value={formData.name_en}
                onChange={(e) => setFormData({ ...formData, name_en: e.target.value })}
                placeholder="e.g. Md. Abdullah Al Noman"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">শ্রেণি (Class) *</label>
              <select
                required
                value={formData.class_id}
                onChange={(e) => {
                  const nextClassId = e.target.value;
                  const nextCls = classes.find((c) => c.id === nextClassId);
                  const nextSection = nextCls?.sections?.[0] || 'ক';
                  setFormData({ ...formData, class_id: nextClassId, section_id: nextSection });
                }}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_bn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">শাখা (Section)</label>
              <select
                value={formData.section_id}
                onChange={(e) => setFormData({ ...formData, section_id: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {(() => {
                  const selectedClassObj = classes.find((c) => c.id === formData.class_id);
                  const availableSections =
                    selectedClassObj?.sections && selectedClassObj.sections.length > 0
                      ? selectedClassObj.sections
                      : ['ক', 'খ', 'গ'];
                  return availableSections.map((sec: string) => (
                    <option key={sec} value={sec}>
                      শাখা {sec}
                    </option>
                  ));
                })()}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">রোল নম্বর (ঐচ্ছিক)</label>
              <input
                type="text"
                value={formData.roll_no}
                onChange={(e) => setFormData({ ...formData, roll_no: e.target.value })}
                placeholder={`স্বয়ংক্রিয় (${computeNextRollForClass(students, formData.class_id, formData.section_id || 'ক')})`}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">অভিভাবকের মোবাইল (লগইন ইউজার আইডি ও SMS) *</label>
              <input
                type="text"
                required
                value={formData.guardian_mobile}
                onChange={(e) =>
                  setFormData({ ...formData, guardian_mobile: e.target.value, mobile: e.target.value })
                }
                placeholder="017XXXXXXXX"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">পিতার নাম</label>
              <input
                type="text"
                value={formData.father_name}
                onChange={(e) => setFormData({ ...formData, father_name: e.target.value })}
                placeholder="পিতার নাম"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">মাতার নাম</label>
              <input
                type="text"
                value={formData.mother_name}
                onChange={(e) => setFormData({ ...formData, mother_name: e.target.value })}
                placeholder="মাতার নাম"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">লিঙ্গ (Gender)</label>
              <select
                value={formData.gender}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value as any })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="Male">পুরুষ (ছাত্র)</option>
                <option value="Female">মহিলা (ছাত্রী)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">জন্ম তারিখ</label>
              <input
                type="date"
                max={new Date().toISOString().split('T')[0]}
                value={formData.dob}
                onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">রক্তের গ্রুপ</label>
              <select
                value={formData.blood_group}
                onChange={(e) => setFormData({ ...formData, blood_group: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">জন্ম নিবন্ধন নম্বর (১৭ ডিজিট, ঐচ্ছিক)</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={17}
                value={formData.birth_registration_number}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    birth_registration_number: normalizeDigitsOnly(e.target.value).slice(0, 17),
                  })
                }
                placeholder="১৭ ডিজিটের জন্ম নিবন্ধন নম্বর"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono tabular-nums"
              />
              {formData.birth_registration_number && !isValidBirthRegNo(formData.birth_registration_number) && (
                <p className="mt-1 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                  ১৭ ডিজিট পূর্ণ করুন ({formData.birth_registration_number.length}/17)
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block font-semibold mb-1">বর্তমান ঠিকানা</label>
              <input
                type="text"
                value={formData.present_address}
                onChange={(e) => {
                  const nextPresent = e.target.value;
                  setFormData((prev) => ({
                    ...prev,
                    present_address: nextPresent,
                    permanent_address: sameAsPresent ? nextPresent : prev.permanent_address,
                  }));
                }}
                placeholder="গ্রাম, ডাকঘর, উপজেলা, জেলা"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-semibold">স্থায়ী ঠিকানা</label>
                <label className="flex items-center gap-1.5 text-[11px] cursor-pointer text-slate-600 dark:text-slate-300 font-medium">
                  <input
                    type="checkbox"
                    checked={sameAsPresent}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSameAsPresent(checked);
                      if (checked) {
                        setFormData((prev) => ({ ...prev, permanent_address: prev.present_address }));
                      }
                    }}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  বর্তমান ঠিকানাই স্থায়ী ঠিকানা
                </label>
              </div>
              <input
                type="text"
                value={sameAsPresent ? formData.present_address : formData.permanent_address}
                readOnly={sameAsPresent}
                onChange={(e) => {
                  setSameAsPresent(false);
                  setFormData((prev) => ({ ...prev, permanent_address: e.target.value }));
                }}
                placeholder="স্থায়ী ঠিকানা (গ্রাম, ডাকঘর, উপজেলা, জেলা)"
                className={`w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 ${sameAsPresent ? 'opacity-75 cursor-not-allowed' : ''}`}
              />
            </div>
          </div>

          {setPostAdmissionFeeDue && (
            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 cursor-pointer text-amber-900 dark:text-amber-200">
              <input
                type="checkbox"
                checked={postAdmissionFeeDue}
                onChange={(e) => setPostAdmissionFeeDue(e.target.checked)}
                className="w-4 h-4 rounded border-amber-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span className="text-[11px] font-semibold">
                ভর্তি ফি (৳{(classes.find((c) => c.id === formData.class_id)?.admission_fee ?? 1500).toLocaleString('bn-BD')}) স্বয়ংক্রিয়ভাবে বকেয়া হিসেবে ফি লেজারে যুক্ত করুন
              </span>
            </label>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
            <button
              type="button"
              disabled={isSavingStudent}
              onClick={() => setShowAddModal(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isSavingStudent}
              label="ভর্তি সম্পন্ন ও অটো ইউজার তৈরি"
              loadingLabel="সংরক্ষণ হচ্ছে..."
              icon={<Save className="w-4 h-4" />}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm"
            />
          </div>
        </form>
      </div>
    </div>
  );
};
