import React from 'react';
import { Trash2 } from 'lucide-react';
import { compressImageToDataUrl, isImageFile } from '../../../../utils/fileCompression';
import { ApplyFormState } from '../types';

interface PublicApplyStudentAndAcademicSectionProps {
  institution: any;
  instDepartments: any[];
  instClasses: any[];
  applyForm: ApplyFormState;
  setApplyForm: React.Dispatch<React.SetStateAction<ApplyFormState>>;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const PublicApplyStudentAndAcademicSection: React.FC<PublicApplyStudentAndAcademicSectionProps> = ({
  institution,
  instDepartments,
  instClasses,
  applyForm,
  setApplyForm,
  showToast,
}) => {
  return (
    <>
      {/* Section 1: Student Information */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-800 dark:text-white border-b pb-2 border-slate-200 dark:border-slate-700">
          শিক্ষার্থীর ব্যক্তিগত তথ্য (Student Information)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold mb-1">শিক্ষার্থীর নাম (বাংলায়) *</label>
            <input
              type="text"
              required
              value={applyForm.name_bn}
              onChange={(e) => setApplyForm({ ...applyForm, name_bn: e.target.value })}
              placeholder="উদা: মুহাম্মদ ফারহান"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Applicant Name (English) *</label>
            <input
              type="text"
              required
              value={applyForm.name_en}
              onChange={(e) => setApplyForm({ ...applyForm, name_en: e.target.value })}
              placeholder="e.g. Muhammad Farhan"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">জন্ম তারিখ *</label>
            <input
              type="date"
              required
              max={new Date().toISOString().split('T')[0]}
              value={applyForm.dob}
              onChange={(e) => setApplyForm({ ...applyForm, dob: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">জন্ম নিবন্ধন নম্বর (১৭ ডিজিট BRN) *</label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={applyForm.birth_reg_no}
              onChange={(e) => setApplyForm({ ...applyForm, birth_reg_no: e.target.value })}
              placeholder="উদা: 20151234567890123"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">লিঙ্গ *</label>
            <select
              required
              value={applyForm.gender}
              onChange={(e) => setApplyForm({ ...applyForm, gender: e.target.value as '' | 'Male' | 'Female' })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">লিঙ্গ নির্বাচন করুন</option>
              <option value="Male">বালক (Male)</option>
              <option value="Female">বালিকা (Female)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">রক্তের গ্রুপ *</label>
            <select
              required
              value={applyForm.blood_group}
              onChange={(e) => setApplyForm({ ...applyForm, blood_group: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">রক্তের গ্রুপ নির্বাচন করুন</option>
              <option value="A+">A+</option>
              <option value="A-">A-</option>
              <option value="B+">B+</option>
              <option value="B-">B-</option>
              <option value="AB+">AB+</option>
              <option value="AB-">AB-</option>
              <option value="O+">O+</option>
              <option value="O-">O-</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">ধর্ম *</label>
            <select
              required
              value={applyForm.religion}
              onChange={(e) => setApplyForm({ ...applyForm, religion: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">ধর্ম নির্বাচন করুন</option>
              <option value="ইসলাম">ইসলাম (Islam)</option>
              <option value="হিন্দু">হিন্দু (Hinduism)</option>
              <option value="বৌদ্ধ">বৌদ্ধ (Buddhism)</option>
              <option value="খ্রিস্টান">খ্রিস্টান (Christianity)</option>
              <option value="অন্যান্য">অন্যান্য (Other)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">শিক্ষার্থীর ছবি (ঐচ্ছিক / Photo)</label>
            <div className="space-y-2">
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (!isImageFile(file)) {
                    showToast('কেবল JPG, PNG বা WEBP ছবি আপলোড করুন।', 'error');
                    e.target.value = '';
                    return;
                  }
                  if (file.size > 10 * 1024 * 1024) {
                    showToast('ছবিটি অত্যন্ত বড় (সর্বোচ্চ ১০ এমবি)।', 'error');
                    e.target.value = '';
                    return;
                  }
                  try {
                    const compressed = await compressImageToDataUrl(file, 400, 0.75);
                    setApplyForm((prev) => ({ ...prev, photo_url: compressed }));
                  } catch (err: any) {
                    e.target.value = '';
                    showToast(err?.message || 'বৈধ JPG, PNG বা WEBP ছবি নির্বাচন করুন।', 'error');
                  }
                }}
                className="w-full p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 file:mr-4 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100"
              />
              {applyForm.photo_url && (
                <div className="flex items-center gap-3 p-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                  <img
                    src={applyForm.photo_url}
                    alt="Applicant Preview"
                    className="w-12 h-14 rounded-lg object-cover border border-emerald-300 dark:border-emerald-700 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">ছবি যুক্ত হয়েছে</p>
                    <p className="text-[10px] text-slate-500">আবেদন ফরমে স্বয়ংক্রিয়ভাবে যুক্ত হবে</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setApplyForm((prev) => ({ ...prev, photo_url: '' }))}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 text-[11px] font-bold flex items-center gap-1 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>মুছুন</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Academic Information */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-800 dark:text-white border-b pb-2 border-slate-200 dark:border-slate-700">
          একাডেমিক তথ্য (Academic Information)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block font-semibold mb-1">
              বিভাগ (Department) {instDepartments.length > 0 && '*'}
            </label>
            <select
              required={instDepartments.length > 0}
              value={applyForm.department_id}
              onChange={(e) => {
                setApplyForm({ ...applyForm, department_id: e.target.value, class_id: '', section: '' });
              }}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">বিভাগ নির্বাচন করুন</option>
              {instDepartments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name_bn}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">ভর্তির শ্রেণি *</label>
            <select
              required
              value={applyForm.class_id}
              onChange={(e) => {
                const chosenClassId = e.target.value;
                const chosenClass = instClasses.find((c) => c.id === chosenClassId);
                const inferredDept = chosenClass?.department || chosenClass?.department_id || '';
                setApplyForm({
                  ...applyForm,
                  class_id: chosenClassId,
                  department_id: applyForm.department_id || inferredDept,
                  section: '',
                });
              }}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">নির্বাচন করুন</option>
              {instClasses
                .filter((c) =>
                  applyForm.department_id
                    ? c.department === applyForm.department_id || c.department_id === applyForm.department_id
                    : true
                )
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_bn}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">শাখা (Section)</label>
            <select
              value={applyForm.section || ''}
              onChange={(e) => setApplyForm({ ...applyForm, section: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              disabled={!applyForm.class_id || !instClasses.find((c) => c.id === applyForm.class_id)?.sections?.length}
            >
              <option value="">প্রযোজ্য নয় / পরে নির্ধারিত</option>
              {instClasses
                .find((c) => c.id === applyForm.class_id)
                ?.sections?.map((s: string, idx: number) => (
                  <option key={idx} value={s}>
                    {s}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">সেশন *</label>
            <select
              required
              value={applyForm.session_id}
              onChange={(e) => setApplyForm({ ...applyForm, session_id: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">নির্বাচন করুন</option>
              {[
                institution?.current_session || new Date().getFullYear().toString(),
                (parseInt(institution?.current_session || new Date().getFullYear().toString()) + 1).toString(),
                `${institution?.current_session || new Date().getFullYear()}-${parseInt(institution?.current_session || new Date().getFullYear().toString()) + 1}`,
              ].map((session) => (
                <option key={session} value={session}>
                  {session}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block font-semibold mb-1">পূর্ববর্তী শিক্ষাপ্রতিষ্ঠান</label>
            <input
              type="text"
              value={applyForm.previous_school}
              onChange={(e) => setApplyForm({ ...applyForm, previous_school: e.target.value })}
              placeholder="পূর্ববর্তী স্কুলের নাম"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>
      </div>
    </>
  );
};
