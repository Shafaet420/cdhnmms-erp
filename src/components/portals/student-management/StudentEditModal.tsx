import React from 'react';
import { Edit2, Save, X } from 'lucide-react';
import { Student } from '../../../types';
import { compressImageToDataUrl, isImageFile } from '../../../utils/fileCompression';
import { getDefaultStudentPhoto, toEnDigits } from './studentManagementHelpers';
import {
  normalizeBdMobile,
  isValidBdMobile,
  isFutureDate,
  normalizeDigitsOnly,
  isValidBirthRegNo,
} from '../../../utils/numberValidation';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface StudentEditModalProps {
  showEditModal: boolean;
  editingStudent: Student | null;
  setEditingStudent: React.Dispatch<React.SetStateAction<Student | null>>;
  setShowEditModal: (open: boolean) => void;
  classes: any[];
  students?: Student[];
  updateStudent: (id: string, data: Partial<Student>) => boolean | Promise<any>;
  showToast: (msg: string, type?: any) => void;
}

export const StudentEditModal: React.FC<StudentEditModalProps> = ({
  showEditModal,
  editingStudent,
  setEditingStudent,
  setShowEditModal,
  classes,
  students = [],
  updateStudent,
  showToast,
}) => {
  const { isSubmitting: isSaving, runWithLock } = useSubmitLock();

  if (!showEditModal || !editingStudent) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in overflow-y-auto">
      <div className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8">
        <div className="p-4 bg-emerald-600 text-white flex items-center justify-between">
          <h3 className="font-bold text-base flex items-center gap-2">
            <Edit2 className="w-5 h-5" />
            শিক্ষার্থীর তথ্য সম্পাদন (Edit Student)
          </h3>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => setShowEditModal(false)}
            className="p-1 rounded-lg text-emerald-100 hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (isSaving) return;
            const trimmedNameBn = (editingStudent.name_bn || '').trim();
            const trimmedRoll = String(editingStudent.roll_no || '').trim();
            if (!trimmedNameBn || !trimmedRoll) {
              showToast('অনুগ্রহ করে শিক্ষার্থীর নাম ও রোল নম্বর পূরণ করুন।', 'warning');
              return;
            }
            const normalizedMobile = normalizeBdMobile(editingStudent.mobile || '');
            if (!isValidBdMobile(normalizedMobile)) {
              showToast('অনুগ্রহ করে সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)', 'warning');
              return;
            }
            const normalizedGuardianMobile = editingStudent.guardian_mobile?.trim()
              ? normalizeBdMobile(editingStudent.guardian_mobile)
              : normalizedMobile;
            if (editingStudent.guardian_mobile?.trim() && !isValidBdMobile(normalizedGuardianMobile)) {
              showToast('অভিভাবকের মোবাইল নম্বর সঠিক ১১ ডিজিটের হতে হবে।', 'warning');
              return;
            }
            if (editingStudent.dob && isFutureDate(editingStudent.dob)) {
              showToast('জন্ম তারিখ ভবিষ্যতের কোনো তারিখ হতে পারবে না।', 'warning');
              return;
            }
            const rawBrn = String(editingStudent.birth_registration_number || '').trim();
            const normalizedBrn = rawBrn ? normalizeDigitsOnly(rawBrn) : '';
            if (rawBrn && !isValidBirthRegNo(normalizedBrn)) {
              showToast('জন্ম নিবন্ধন নম্বর দিলে অবশ্যই সঠিক ১৭ ডিজিটের হতে হবে।', 'warning');
              return;
            }
            if (editingStudent.status !== 'transferred') {
              const normalizedRoll = toEnDigits(trimmedRoll).replace(/^0+/, '') || trimmedRoll;
              const duplicateRoll = students.some(
                (s) =>
                  s.id !== editingStudent.id &&
                  s.status !== 'transferred' &&
                  s.class_id === editingStudent.class_id &&
                  (s.section_id || 'ক') === (editingStudent.section_id || 'ক') &&
                  (toEnDigits(String(s.roll_no || '')).replace(/^0+/, '') || s.roll_no) === normalizedRoll
              );
              if (duplicateRoll) {
                showToast(`রোল নম্বর "${trimmedRoll}" ইতিমধ্যে এই শ্রেণি ও শাখায় ব্যবহৃত হয়েছে!`, 'error');
                return;
              }
            }

            await runWithLock(async () => {
              const ok = await updateStudent(editingStudent.id, {
                ...editingStudent,
                name_bn: trimmedNameBn,
                name_en: (editingStudent.name_en || trimmedNameBn).trim(),
                roll_no: trimmedRoll,
                birth_registration_number: normalizedBrn,
                mobile: normalizedMobile,
                guardian_mobile: normalizedGuardianMobile,
              });
              if (ok !== false) {
                setShowEditModal(false);
              }
            });
          }}
          className="p-6 space-y-4 max-h-[75vh] overflow-y-auto"
        >
          {/* Photo Upload Section */}
          <div className="flex flex-col items-center justify-center mb-6">
            <div className="relative">
              <img
                src={editingStudent.photo_url || getDefaultStudentPhoto(editingStudent.gender)}
                alt="Student"
                className="w-24 h-24 rounded-2xl object-cover border-4 border-slate-100 dark:border-slate-800 shadow-sm mb-3 bg-slate-100"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = getDefaultStudentPhoto('Male');
                }}
              />
              <label
                title="ছবি পরিবর্তন করুন"
                className="absolute bottom-1 -right-2 cursor-pointer bg-emerald-600 text-white p-1.5 rounded-full hover:bg-emerald-700 transition-colors shadow-md"
              >
                <Edit2 className="w-4 h-4" />
                <input
                  type="file"
                  className="hidden"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    if (!isImageFile(file)) {
                      showToast('কেবল JPG, PNG বা WEBP ছবি আপলোড করুন।', 'error');
                      return;
                    }
                    if (file.size > 10 * 1024 * 1024) {
                      showToast('ছবিটি অত্যন্ত বড় (সর্বোচ্চ ১০ এমবি)।', 'error');
                      return;
                    }
                    try {
                      const compressed = await compressImageToDataUrl(file, 400, 0.75);
                      setEditingStudent((prev) => (prev ? { ...prev, photo_url: compressed } : prev));
                    } catch (err: any) {
                      showToast(err?.message || 'বৈধ JPG, PNG বা WEBP ছবি নির্বাচন করুন।', 'error');
                    }
                  }}
                />
              </label>
            </div>
            <span className="text-xs text-slate-500 font-medium">প্রোফাইল ছবি পরিবর্তন করুন</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                শিক্ষার্থীর নাম (বাংলায়) *
              </label>
              <input
                type="text"
                required
                value={editingStudent.name_bn || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, name_bn: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                শিক্ষার্থীর নাম (English) *
              </label>
              <input
                type="text"
                required
                value={editingStudent.name_en || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, name_en: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">স্টুডেন্ট আইডি *</label>
              <input
                type="text"
                disabled
                required
                value={editingStudent.student_id || ''}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400 cursor-not-allowed"
                title="স্টুডেন্ট আইডি পরিবর্তনযোগ্য নয়"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">অ্যাডমিশন নম্বর</label>
              <input
                type="text"
                value={editingStudent.admission_no || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, admission_no: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">পিতার নাম</label>
              <input
                type="text"
                value={editingStudent.father_name || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, father_name: e.target.value })}
                placeholder="পিতার নাম লিখুন"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">মাতার নাম</label>
              <input
                type="text"
                value={editingStudent.mother_name || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, mother_name: e.target.value })}
                placeholder="মাতার নাম লিখুন"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                অভিভাবকের মোবাইল
              </label>
              <input
                type="text"
                value={editingStudent.guardian_mobile || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, guardian_mobile: e.target.value })}
                placeholder="017XXXXXXXX"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">শ্রেণি *</label>
              <select
                required
                value={editingStudent.class_id || ''}
                onChange={(e) => {
                  const nextClassId = e.target.value;
                  const nextCls = classes.find((c) => c.id === nextClassId);
                  setEditingStudent({
                    ...editingStudent,
                    class_id: nextClassId,
                    section_id: nextCls?.sections?.[0] || 'ক',
                  });
                }}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">নির্বাচন করুন</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_bn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">শাখা (Section)</label>
              <select
                value={editingStudent.section_id || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, section_id: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">নির্বাচন করুন</option>
                {classes
                  .find((c) => c.id === editingStudent.class_id)
                  ?.sections?.map((s: string) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">রোল নম্বর *</label>
              <input
                type="text"
                required
                value={editingStudent.roll_no || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, roll_no: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">লিঙ্গ (Gender)</label>
              <select
                required
                value={editingStudent.gender || 'Male'}
                onChange={(e) => setEditingStudent({ ...editingStudent, gender: e.target.value as any })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              >
                <option value="Male">পুরুষ (Male)</option>
                <option value="Female">মহিলা (Female)</option>
                <option value="Other">অন্যান্য (Other)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">জন্ম তারিখ</label>
              <input
                type="date"
                value={editingStudent.dob || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, dob: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">ধর্ম</label>
              <input
                type="text"
                value={editingStudent.religion || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, religion: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                জন্ম নিবন্ধন নম্বর (১৭ ডিজিট)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={17}
                value={editingStudent.birth_registration_number || ''}
                onChange={(e) =>
                  setEditingStudent({
                    ...editingStudent,
                    birth_registration_number: normalizeDigitsOnly(e.target.value).slice(0, 17),
                  })
                }
                placeholder="১৭ ডিজিটের জন্ম নিবন্ধন নম্বর"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500 font-mono tabular-nums"
              />
              {editingStudent.birth_registration_number &&
                !isValidBirthRegNo(normalizeDigitsOnly(editingStudent.birth_registration_number)) && (
                  <p className="mt-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                    ১৭ ডিজিট পূর্ণ করুন ({normalizeDigitsOnly(editingStudent.birth_registration_number).length}/17)
                  </p>
                )}
            </div>

            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">জাতীয়তা</label>
              <input
                type="text"
                value={editingStudent.nationality || 'Bangladeshi'}
                onChange={(e) => setEditingStudent({ ...editingStudent, nationality: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">রক্তের গ্রুপ</label>
              <select
                value={editingStudent.blood_group || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, blood_group: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">নির্বাচন করুন</option>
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
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">মোবাইল নম্বর *</label>
              <input
                type="text"
                required
                value={editingStudent.mobile || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, mobile: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">ইমেইল</label>
              <input
                type="email"
                value={editingStudent.email || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, email: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">স্ট্যাটাস</label>
              <select
                value={editingStudent.status || 'active'}
                onChange={(e) => setEditingStudent({ ...editingStudent, status: e.target.value as any })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              >
                <option value="active">Active (সক্রিয়)</option>
                <option value="inactive">Inactive (নিষ্ক্রিয়)</option>
                <option value="suspended">Suspended (স্থগিত)</option>
                <option value="graduated">Graduated / Alumni (প্রাক্তন)</option>
                <option value="transferred">Transferred (ছাড়পত্রপ্রাপ্ত)</option>
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">বর্তমান ঠিকানা</label>
              <textarea
                rows={2}
                value={editingStudent.present_address || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, present_address: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              ></textarea>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">স্থায়ী ঠিকানা</label>
              <textarea
                rows={2}
                value={editingStudent.permanent_address || ''}
                onChange={(e) => setEditingStudent({ ...editingStudent, permanent_address: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
              ></textarea>
            </div>
          </div>

          <div className="pt-4 mt-6 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3 sticky bottom-0 bg-white dark:bg-slate-900 py-4">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => setShowEditModal(false)}
              className="px-5 py-2.5 font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isSaving}
              label="সংরক্ষণ করুন"
              loadingLabel="সংরক্ষণ হচ্ছে..."
              icon={<Save className="w-4 h-4" />}
              className="px-5 py-2.5 font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm"
            />
          </div>
        </form>
      </div>
    </div>
  );
};
