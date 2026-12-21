import React, { useEffect, useMemo, useState } from 'react';
import { Award, Check, Tag, X } from 'lucide-react';
import { FeeStructure } from '../../../types';
import { EmployeeAvatar } from '../../common/EmployeeAvatar';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface FeeConfigModalsProps {
  currentInstId: string;
  departments: any[];
  classes: any[];
  existingFeeStructures?: FeeStructure[];
  isFeeModalOpen: boolean;
  setIsFeeModalOpen: (open: boolean) => void;
  editingFeeStructure: FeeStructure | null;
  addFeeStructure: (payload: any) => Promise<any> | any;
  updateFeeStructure: (id: string, payload: any) => Promise<any> | any;
  isScholarshipModalOpen: boolean;
  setIsScholarshipModalOpen: (open: boolean) => void;
  scholarshipStudent: any;
  updateStudent: (id: string, payload: any) => Promise<boolean> | boolean | void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const FeeConfigModals: React.FC<FeeConfigModalsProps> = ({
  currentInstId,
  departments,
  classes,
  existingFeeStructures = [],
  isFeeModalOpen,
  setIsFeeModalOpen,
  editingFeeStructure,
  addFeeStructure,
  updateFeeStructure,
  isScholarshipModalOpen,
  setIsScholarshipModalOpen,
  scholarshipStudent,
  updateStudent,
  showToast,
}) => {
  // Fee Structure form state
  const [feeFormNameBn, setFeeFormNameBn] = useState('');
  const [feeFormAmount, setFeeFormAmount] = useState<number>(500);
  const [feeFormType, setFeeFormType] = useState<string>('Monthly Tuition');
  const [feeFormFrequency, setFeeFormFrequency] = useState<string>('Monthly');
  const [feeFormDept, setFeeFormDept] = useState<string>('all');
  const [feeFormClass, setFeeFormClass] = useState<string>('all');
  const [feeFormDescription, setFeeFormDescription] = useState<string>('');

  // Scholarship form state
  const [scholarshipType, setScholarshipType] = useState<string>('None');
  const [scholarshipAmount, setScholarshipAmount] = useState<number>(0);
  const [scholarshipPercent, setScholarshipPercent] = useState<number>(0);
  const [scholarshipRemarks, setScholarshipRemarks] = useState<string>('');

  const filteredClassesForDept = useMemo(() => {
    if (feeFormDept === 'all') return classes;
    return classes.filter((c) => (c?.department || c?.department_id) === feeFormDept);
  }, [classes, feeFormDept]);

  useEffect(() => {
    if (isFeeModalOpen) {
      if (editingFeeStructure) {
        setFeeFormNameBn(editingFeeStructure.fee_name_bn || '');
        setFeeFormAmount(editingFeeStructure.amount);
        setFeeFormType(editingFeeStructure.fee_type);
        setFeeFormFrequency(editingFeeStructure.frequency);
        setFeeFormDept(editingFeeStructure.department_id || 'all');
        setFeeFormClass(editingFeeStructure.class_id || 'all');
        setFeeFormDescription(editingFeeStructure.description || '');
      } else {
        setFeeFormNameBn('');
        setFeeFormAmount(500);
        setFeeFormType('Monthly Tuition');
        setFeeFormFrequency('Monthly');
        setFeeFormDept('all');
        setFeeFormClass('all');
        setFeeFormDescription('');
      }
    }
  }, [isFeeModalOpen, editingFeeStructure]);

  useEffect(() => {
    if (isScholarshipModalOpen && scholarshipStudent) {
      setScholarshipType(scholarshipStudent.discount_type || 'None');
      setScholarshipAmount(scholarshipStudent.discount_amount || 0);
      setScholarshipPercent(scholarshipStudent.scholarship_percentage || 0);
      setScholarshipRemarks(scholarshipStudent.special_waiver_remarks || '');
    }
  }, [isScholarshipModalOpen, scholarshipStudent]);

  const { isSubmitting: isSavingFee, runWithLock: runFeeLock } = useSubmitLock();
  const { isSubmitting: isSavingScholarship, runWithLock: runScholarshipLock } = useSubmitLock();

  const handleSaveFeeStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingFee) return;
    const trimmedName = feeFormNameBn.trim();
    if (!trimmedName) {
      showToast('অনুগ্রহ করে ফি এর নাম লিখুন।', 'error');
      return;
    }
    const amt = Number(feeFormAmount);
    if (isNaN(amt) || amt < 0 || amt > 10000000) {
      showToast('ফি এর পরিমাণ ৳০ থেকে ৳১,০০,০০,০০০-এর মধ্যে হতে হবে।', 'error');
      return;
    }

    const effectiveClassId =
      feeFormDept !== 'all' &&
      feeFormClass !== 'all' &&
      !classes.some((c) => c.id === feeFormClass && (c?.department || c?.department_id) === feeFormDept)
        ? 'all'
        : feeFormClass;

    const isDuplicate = existingFeeStructures.some(
      (f) =>
        f.id !== editingFeeStructure?.id &&
        (f.fee_name_bn || '').trim().toLowerCase() === trimmedName.toLowerCase() &&
        (f.department_id || 'all') === feeFormDept &&
        (f.class_id || 'all') === effectiveClassId
    );
    if (isDuplicate) {
      showToast('একই বিভাগ ও শ্রেণির জন্য এই নামের ফি খাত ইতিমধ্যেই রয়েছে।', 'warning');
      return;
    }

    await runFeeLock(async () => {
      if (editingFeeStructure) {
        await updateFeeStructure(editingFeeStructure.id, {
          fee_name_bn: trimmedName,
          amount: amt,
          fee_type: feeFormType,
          frequency: feeFormFrequency,
          department_id: feeFormDept,
          class_id: effectiveClassId,
          description: feeFormDescription.trim(),
        });
      } else {
        await addFeeStructure({
          institution_id: currentInstId,
          fee_name_bn: trimmedName,
          amount: amt,
          fee_type: feeFormType,
          frequency: feeFormFrequency,
          department_id: feeFormDept,
          class_id: effectiveClassId,
          description: feeFormDescription.trim(),
          is_active: true,
        });
      }
      setIsFeeModalOpen(false);
    });
  };

  const handleSaveScholarship = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingScholarship || !scholarshipStudent) return;

    const pct = Number(scholarshipPercent) || 0;
    const amt = Number(scholarshipAmount) || 0;

    if (scholarshipType === 'Percentage' && (pct < 1 || pct > 100)) {
      showToast('শতকরা ছাড়ের হার ১% থেকে ১০০%-এর মধ্যে হতে হবে।', 'error');
      return;
    }
    if (scholarshipType !== 'None' && scholarshipType !== 'Percentage' && (amt <= 0 || amt > 500000)) {
      showToast('মাসিক ছাড়ের পরিমাণ ৳১ থেকে ৳৫,০০,০০০-এর মধ্যে হতে হবে।', 'error');
      return;
    }

    await runScholarshipLock(async () => {
      const ok = await updateStudent(scholarshipStudent.id, {
        discount_type: scholarshipType as any,
        discount_amount: scholarshipType === 'None' || scholarshipType === 'Percentage' ? 0 : amt,
        scholarship_percentage: scholarshipType === 'Percentage' ? pct : 0,
        special_waiver_remarks: scholarshipType === 'None' ? '' : scholarshipRemarks.trim(),
      });
      if (ok !== false) {
        setIsScholarshipModalOpen(false);
      }
    });
  };

  return (
    <>
      {/* Fee Structure Add/Edit Modal */}
      {isFeeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8">
            <div className="p-4 bg-emerald-800 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                <Tag className="w-5 h-5 text-emerald-300" />
                <span>{editingFeeStructure ? 'ফি খাত ও স্কেল সম্পাদনা' : 'নতুন ফি খাত ও স্কেল তৈরি'}</span>
              </h3>
              <button
                onClick={() => setIsFeeModalOpen(false)}
                className="p-1 rounded-lg text-emerald-100 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFeeStructure} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  ফি খাতের নাম (বাংলায়) *
                </label>
                <input
                  type="text"
                  required
                  value={feeFormNameBn}
                  onChange={(e) => setFeeFormNameBn(e.target.value)}
                  placeholder="যেমন: পবিত্র ঈদে মিলাদুন্নবী (সা.) মাহফিল ফি / বার্ষিক সাংস্কৃতিক অনুষ্ঠান ফি"
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    নির্ধারিত টাকার পরিমাণ (৳) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={feeFormAmount}
                    onChange={(e) => setFeeFormAmount(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-emerald-500 bg-emerald-50 dark:bg-emerald-950 font-bold text-emerald-800 dark:text-emerald-300 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    ফি এর ধরন (Fee Category)
                  </label>
                  <select
                    value={feeFormType}
                    onChange={(e) => setFeeFormType(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                  >
                    <option value="Event / Milad">মিলাদ মাহফিল / ধর্মীয় অনুষ্ঠান (Event / Milad)</option>
                    <option value="Cultural">সাংস্কৃতিক ও প্রতিযোগিতা (Cultural)</option>
                    <option value="Monthly Tuition">মাসিক বেতন (Monthly Tuition)</option>
                    <option value="Exam Fee">পরীক্ষা ফি (Exam Fee)</option>
                    <option value="Admission">ভর্তি ও সেশন চার্জ (Admission)</option>
                    <option value="Hostel">বোর্ডিং / হোস্টেল ফি (Hostel)</option>
                    <option value="Transport">যাতায়াত / পরিবহন ফি (Transport)</option>
                    <option value="Library">লাইব্রেরি ও কিতাব ফি (Library)</option>
                    <option value="Development">উন্নয়ন তহবিল (Development)</option>
                    <option value="Id Card">স্মার্ট আইডি কার্ড (Id Card)</option>
                    <option value="Special">বিশেষ ফি (Special)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    আদায়ের ফ্রিকোয়েন্সি
                  </label>
                  <select
                    value={feeFormFrequency}
                    onChange={(e) => setFeeFormFrequency(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="Event">অনুষ্ঠানভিত্তিক (Event / এককালীন)</option>
                    <option value="Monthly">মাসিক (Monthly)</option>
                    <option value="One-Time">এককালীন (One-Time)</option>
                    <option value="Per-Exam">প্রতি পরীক্ষায় (Per-Exam)</option>
                    <option value="Yearly">বার্ষিক (Yearly)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">প্রযোজ্য বিভাগ</label>
                  <select
                    value={feeFormDept}
                    onChange={(e) => {
                      const nextDept = e.target.value;
                      setFeeFormDept(nextDept);
                      if (nextDept !== 'all' && feeFormClass !== 'all') {
                        const stillValid = classes.some(
                          (c) => c.id === feeFormClass && (c?.department || c?.department_id) === nextDept
                        );
                        if (!stillValid) setFeeFormClass('all');
                      }
                    }}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                  >
                    <option value="all">সকল বিভাগ (সার্বজনীন)</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name_bn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">প্রযোজ্য শ্রেণি</label>
                <select
                  value={feeFormClass}
                  onChange={(e) => setFeeFormClass(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                >
                  <option value="all">
                    {feeFormDept === 'all' ? 'সকল শ্রেণি (All Classes)' : 'এই বিভাগের সকল শ্রেণি'}
                  </option>
                  {filteredClassesForDept.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_bn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  উদ্দেশ্য ও সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)
                </label>
                <textarea
                  rows={2}
                  value={feeFormDescription}
                  onChange={(e) => setFeeFormDescription(e.target.value)}
                  placeholder="যেমন: বার্ষিক সীরাতুন্নবী ও ঐতিহাসিক মিলাদ মাহফিল আয়োজন বাবদ শিক্ষার্থী হাদিয়া..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 resize-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSavingFee}
                  onClick={() => setIsFeeModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold transition-all cursor-pointer disabled:opacity-50"
                >
                  বাতিল
                </button>
                <ActionSubmitButton
                  isSubmitting={isSavingFee}
                  label={editingFeeStructure ? 'আপডেট সম্পন্ন করুন' : 'নতুন ফি সংরক্ষণ করুন'}
                  loadingLabel="সংরক্ষণ হচ্ছে..."
                  icon={<Check size={14} />}
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
                />
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Scholarship & Discount (Waiver) Modal */}
      {isScholarshipModalOpen && scholarshipStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8">
            <div className="p-4 bg-amber-700 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-200" />
                <span>শিক্ষার্থী বিশেষ ছাড় ও স্কলারশিপ নির্ধারণ</span>
              </h3>
              <button
                onClick={() => setIsScholarshipModalOpen(false)}
                className="p-1 rounded-lg text-amber-100 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveScholarship} className="p-5 space-y-3.5 text-xs">
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-900/40 flex items-center gap-3">
                <EmployeeAvatar
                  photoUrl={scholarshipStudent.photo_url}
                  gender={scholarshipStudent.gender}
                  name={scholarshipStudent.name_bn}
                  className="w-10 h-10 rounded-lg border-amber-300"
                />
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">{scholarshipStudent.name_bn}</h4>
                  <p className="text-[11px] text-slate-500 font-mono">
                    আইডি: {scholarshipStudent.student_id} | রোল: {scholarshipStudent.roll_no}
                  </p>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  সুবিধার ধরণ (Discount Category) *
                </label>
                <select
                  value={scholarshipType}
                  onChange={(e) => setScholarshipType(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                >
                  <option value="None">কোনো ছাড় নেই (পূর্ণ ফি)</option>
                  <option value="Percentage">শতকরা হারে ছাড় (Percentage Waiver)</option>
                  <option value="Fixed">নির্দিষ্ট টাকা ছাড় (Fixed Amount Discount)</option>
                  <option value="Scholarship">মেধাবৃত্তি ও স্কলারশিপ (Full/Partial Scholarship)</option>
                  <option value="Orphan">এতিম / দুঃস্থ তহবিল সুবিধা (Orphan Welfare)</option>
                  <option value="Poor_Fund">দরিদ্র কল্যাণ ফান্ড (Poor Fund)</option>
                  <option value="Merit">হাফেজ / মেধা স্থান কোটা (Merit)</option>
                </select>
              </div>

              {scholarshipType === 'Percentage' ? (
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    শতকরা ছাড়ের হার (%) *
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      required
                      min={1}
                      max={100}
                      value={scholarshipPercent}
                      onChange={(e) => setScholarshipPercent(Number(e.target.value))}
                      placeholder="যেমন: ৫০ বা ১০০"
                      className="w-full p-2.5 rounded-xl border border-amber-500 bg-amber-50 dark:bg-amber-950 font-bold text-amber-800 dark:text-amber-300 font-mono text-sm"
                    />
                    <span className="font-bold text-sm">%</span>
                  </div>
                  <div className="flex gap-2 mt-2">
                    {[25, 50, 75, 100].map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setScholarshipPercent(p)}
                        className={`flex-1 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                          scholarshipPercent === p
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-slate-50 dark:bg-slate-800'
                        }`}
                      >
                        {p}%
                      </button>
                    ))}
                  </div>
                </div>
              ) : scholarshipType !== 'None' ? (
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    মাসিক ছাড়ের পরিমাণ (টাকা) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={500000}
                    value={scholarshipAmount}
                    onChange={(e) => setScholarshipAmount(Number(e.target.value))}
                    placeholder="যেমন: ৩০০ বা ৫০০"
                    className="w-full p-2.5 rounded-xl border border-amber-500 bg-amber-50 dark:bg-amber-950 font-bold text-amber-800 dark:text-amber-300 font-mono text-sm"
                  />
                </div>
              ) : null}

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  বিশেষ অনুমোদনের কারণ বা রেফারেন্স
                </label>
                <input
                  type="text"
                  value={scholarshipRemarks}
                  onChange={(e) => setScholarshipRemarks(e.target.value)}
                  placeholder="যেমন: মুহতামিম সাহেবের বিশেষ অনুমোদন / এতিম কোটা"
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSavingScholarship}
                  onClick={() => setIsScholarshipModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold transition-all cursor-pointer disabled:opacity-50"
                >
                  বাতিল
                </button>
                <ActionSubmitButton
                  isSubmitting={isSavingScholarship}
                  label="সংরক্ষণ ও কার্যকর করুন"
                  loadingLabel="সংরক্ষণ হচ্ছে..."
                  icon={<Check size={14} />}
                  className="px-5 py-2 bg-amber-700 hover:bg-amber-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
                />
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
