import React, { useState, useEffect } from 'react';
import { Institution, PayrollRecord, Staff, Teacher } from '../../../types';
import { Plus, Save, X } from 'lucide-react';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface CustomPayrollEntryModalProps {
  institution: Institution;
  selectedMonth: string;
  monthOptions: string[];
  currentYear: number;
  teachers: Teacher[];
  staffList: Staff[];
  onAddPayrollRecord: (record: Omit<PayrollRecord, 'id' | 'payslip_no'>) => Promise<PayrollRecord | void> | PayrollRecord | void;
  showToast: (msg: string, type?: any) => void;
  onClose: () => void;
}

export const CustomPayrollEntryModal: React.FC<CustomPayrollEntryModalProps> = ({
  institution,
  selectedMonth,
  monthOptions,
  currentYear,
  teachers,
  staffList,
  onAddPayrollRecord,
  showToast,
  onClose,
}) => {
  const [customForm, setCustomForm] = useState({
    person_id: teachers[0]?.teacher_id || staffList[0]?.employee_id || '',
    month: selectedMonth,
    basic_salary: Number(teachers[0]?.salary_amount || staffList[0]?.salary_amount || 0),
    housing_allowance: 2000,
    medical_allowance: 1000,
    special_bonus: 0,
    attendance_deduction: 0,
    provident_fund: 1000,
    remarks: '',
  });

  useEffect(() => {
    setCustomForm((prev) => {
      const hasCurrentPerson =
        teachers.some((t) => t.teacher_id === prev.person_id) ||
        staffList.some((s) => s.employee_id === prev.person_id);
      if (hasCurrentPerson) {
        return {
          ...prev,
          month: monthOptions.includes(prev.month) ? prev.month : selectedMonth,
        };
      }
      return {
        ...prev,
        person_id: teachers[0]?.teacher_id || staffList[0]?.employee_id || '',
        month: monthOptions.includes(prev.month) ? prev.month : selectedMonth,
        basic_salary: Number(teachers[0]?.salary_amount || staffList[0]?.salary_amount || 0),
      };
    });
  }, [institution.id, teachers, staffList, selectedMonth, monthOptions]);

  const computedNetSalary =
    (Number(customForm.basic_salary) || 0) +
    (Number(customForm.housing_allowance) || 0) +
    (Number(customForm.medical_allowance) || 0) +
    (Number(customForm.special_bonus) || 0) -
    (Number(customForm.attendance_deduction) || 0) -
    (Number(customForm.provident_fund) || 0);

  const { isSubmitting, runWithLock } = useSubmitLock();

  const handleSaveCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const teacher = teachers.find((t) => t.teacher_id === customForm.person_id);
    const staff = staffList.find((s) => s.employee_id === customForm.person_id);
    const person = teacher || staff;

    if (!person) {
      showToast('শিক্ষক বা স্টাফ নির্বাচন করুন', 'error');
      return;
    }

    const numericFields = [
      customForm.basic_salary,
      customForm.housing_allowance,
      customForm.medical_allowance,
      customForm.special_bonus,
      customForm.attendance_deduction,
      customForm.provident_fund,
    ];
    if (numericFields.some((val) => isNaN(Number(val)) || Number(val) < 0)) {
      showToast('বেতন, ভাতা ও কর্তনের সকল মান শূন্য বা ধনাত্মক সংখ্যা হতে হবে।', 'error');
      return;
    }

    if (computedNetSalary <= 0) {
      showToast('মোট কর্তন মোট আয়ের চেয়ে বেশি বা সমান হতে পারবে না (নিট বেতন ৳০-এর বেশি হতে হবে)।', 'error');
      return;
    }

    await runWithLock(async () => {
      const created = await onAddPayrollRecord({
        institution_id: institution.id,
        person_id: customForm.person_id,
        person_name: person.name_bn,
        person_type: teacher ? 'teacher' : 'staff',
        designation: person.designation,
        month: customForm.month,
        year: currentYear,
        basic_salary: Number(customForm.basic_salary),
        housing_allowance: Number(customForm.housing_allowance),
        medical_allowance: Number(customForm.medical_allowance),
        special_bonus: Number(customForm.special_bonus),
        attendance_deduction: Number(customForm.attendance_deduction),
        advance_deduction: 0,
        provident_fund: Number(customForm.provident_fund),
        net_salary: computedNetSalary,
        payment_method: 'Cash',
        payment_date: '',
        status: 'Pending',
        remarks: customForm.remarks || `${customForm.month} এর কাস্টম বেতন এন্ট্রি`,
      });

      if (!created || (created as PayrollRecord).id) {
        onClose();
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-lg p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Plus className="w-5 h-5 text-emerald-600" />
            কাস্টম বেতন এন্ট্রি যুক্ত করুন
          </h3>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form noValidate onSubmit={handleSaveCustom} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              শিক্ষক / কর্মকর্তা নির্বাচন করুন:
            </label>
            <select
              value={customForm.person_id}
              onChange={(e) => {
                const pId = e.target.value;
                const p = teachers.find((t) => t.teacher_id === pId) || staffList.find((s) => s.employee_id === pId);
                setCustomForm((prev) => ({
                  ...prev,
                  person_id: pId,
                  basic_salary: p?.salary_amount || prev.basic_salary,
                }));
              }}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
            >
              <optgroup
                label={
                  ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(
                    institution.category || ''
                  )
                    ? 'শিক্ষক ও উস্তাদবৃন্দ'
                    : 'শিক্ষক ও প্রশিক্ষকবৃন্দ'
                }
              >
                {teachers.map((t) => (
                  <option key={t.teacher_id} value={t.teacher_id}>
                    {t.name_bn} ({t.designation})
                  </option>
                ))}
              </optgroup>
              <optgroup label="কর্মকর্তা ও কর্মচারী">
                {staffList.map((s) => (
                  <option key={s.employee_id} value={s.employee_id}>
                    {s.name_bn} ({s.designation})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              বেতনের মাস:
            </label>
            <select
              value={customForm.month}
              onChange={(e) => setCustomForm({ ...customForm, month: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
            >
              {monthOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                মূল বেতন (৳):
              </label>
              <input
                type="number"
                min={0}
                value={customForm.basic_salary}
                onChange={(e) =>
                  setCustomForm({
                    ...customForm,
                    basic_salary: Number(e.target.value),
                  })
                }
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                required
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                বাড়িভাড়া ভাতা (৳):
              </label>
              <input
                type="number"
                min={0}
                value={customForm.housing_allowance}
                onChange={(e) =>
                  setCustomForm({
                    ...customForm,
                    housing_allowance: Number(e.target.value),
                  })
                }
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                চিকিৎসা ভাতা (৳):
              </label>
              <input
                type="number"
                min={0}
                value={customForm.medical_allowance}
                onChange={(e) =>
                  setCustomForm({
                    ...customForm,
                    medical_allowance: Number(e.target.value),
                  })
                }
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                বোনাস / বিশেষ ভাতা (৳):
              </label>
              <input
                type="number"
                min={0}
                value={customForm.special_bonus}
                onChange={(e) =>
                  setCustomForm({
                    ...customForm,
                    special_bonus: Number(e.target.value),
                  })
                }
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                প্রভিডেন্ট ফান্ড কর্তন (৳):
              </label>
              <input
                type="number"
                min={0}
                value={customForm.provident_fund}
                onChange={(e) =>
                  setCustomForm({
                    ...customForm,
                    provident_fund: Number(e.target.value),
                  })
                }
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                অনুপস্থিতি/অন্যান্য কর্তন (৳):
              </label>
              <input
                type="number"
                min={0}
                value={customForm.attendance_deduction}
                onChange={(e) =>
                  setCustomForm({
                    ...customForm,
                    attendance_deduction: Number(e.target.value),
                  })
                }
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between">
            <span className="font-bold text-emerald-900 dark:text-emerald-200">নিট প্রদেয় বেতন (Net Salary):</span>
            <span
              className={`font-mono font-black text-base ${
                computedNetSalary > 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600'
              }`}
            >
              ৳{computedNetSalary.toLocaleString()}
            </span>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isSubmitting}
              disabled={computedNetSalary <= 0}
              label="সংরক্ষণ করুন"
              loadingLabel="সংরক্ষণ হচ্ছে..."
              icon={<Save className="w-3.5 h-3.5" />}
              className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer"
            />
          </div>
        </form>
      </div>
    </div>
  );
};
