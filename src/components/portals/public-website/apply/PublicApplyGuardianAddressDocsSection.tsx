import React from 'react';
import { FileText, Trash2, UploadCloud } from 'lucide-react';
import { ApplyFormState } from '../types';

interface PublicApplyGuardianAddressDocsSectionProps {
  applyForm: ApplyFormState;
  setApplyForm: React.Dispatch<React.SetStateAction<ApplyFormState>>;
  sameAsPresentAddress: boolean;
  setSameAsPresentAddress: (val: boolean) => void;
  isDragging: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onFileInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveDoc: (index: number) => void;
}

export const PublicApplyGuardianAddressDocsSection: React.FC<PublicApplyGuardianAddressDocsSectionProps> = ({
  applyForm,
  setApplyForm,
  sameAsPresentAddress,
  setSameAsPresentAddress,
  isDragging,
  onDragOver,
  onDragLeave,
  onDrop,
  onFileInput,
  onRemoveDoc,
}) => {
  return (
    <>
      {/* Section 3: Guardian Information */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-800 dark:text-white border-b pb-2 border-slate-200 dark:border-slate-700">
          অভিভাবকের তথ্য (Guardian Information)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold mb-1">পিতার নাম *</label>
            <input
              type="text"
              required
              value={applyForm.father_name}
              onChange={(e) => setApplyForm({ ...applyForm, father_name: e.target.value })}
              placeholder="পিতার নাম"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">পিতার নাম (English)</label>
            <input
              type="text"
              value={applyForm.father_name_en || ''}
              onChange={(e) => setApplyForm({ ...applyForm, father_name_en: e.target.value })}
              placeholder="Father's Name"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">পিতার এনআইডি (NID)</label>
            <input
              type="text"
              value={applyForm.father_nid}
              onChange={(e) => setApplyForm({ ...applyForm, father_nid: e.target.value })}
              placeholder="উদা: 1234567890"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">মাতার নাম *</label>
            <input
              type="text"
              required
              value={applyForm.mother_name}
              onChange={(e) => setApplyForm({ ...applyForm, mother_name: e.target.value })}
              placeholder="মাতার নাম"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">মাতার নাম (English)</label>
            <input
              type="text"
              value={applyForm.mother_name_en || ''}
              onChange={(e) => setApplyForm({ ...applyForm, mother_name_en: e.target.value })}
              placeholder="Mother's Name"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">মাতার এনআইডি (NID)</label>
            <input
              type="text"
              value={applyForm.mother_nid}
              onChange={(e) => setApplyForm({ ...applyForm, mother_nid: e.target.value })}
              placeholder="উদা: 1234567890"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">পিতার পেশা</label>
            <input
              type="text"
              value={applyForm.father_occupation}
              onChange={(e) => setApplyForm({ ...applyForm, father_occupation: e.target.value })}
              placeholder="উদা: চাকরি / ব্যবসা"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">মাতার পেশা</label>
            <input
              type="text"
              value={applyForm.mother_occupation}
              onChange={(e) => setApplyForm({ ...applyForm, mother_occupation: e.target.value })}
              placeholder="উদা: গৃহিণী"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1">যোগাযোগের মোবাইল নম্বর *</label>
            <input
              type="tel"
              required
              value={applyForm.guardian_mobile}
              onChange={(e) => setApplyForm({ ...applyForm, guardian_mobile: e.target.value })}
              placeholder="018xxxxxxxx"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>
      </div>

      {/* Section 4: Address */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-800 dark:text-white border-b pb-2 border-slate-200 dark:border-slate-700">
          ঠিকানা (Address)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1">বর্তমান ঠিকানা *</label>
            <input
              type="text"
              required
              value={applyForm.present_address}
              onChange={(e) => {
                const nextPresent = e.target.value;
                setApplyForm((prev) => ({
                  ...prev,
                  present_address: nextPresent,
                  permanent_address: sameAsPresentAddress ? nextPresent : prev.permanent_address,
                }));
              }}
              placeholder="বর্তমান ঠিকানা (গ্রাম, ডাকঘর, উপজেলা, জেলা)"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="sm:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-1">
              <label className="block font-semibold mb-2 sm:mb-0">স্থায়ী ঠিকানা *</label>
              <label className="flex items-center gap-2 text-sm cursor-pointer text-slate-700 dark:text-slate-300 font-medium bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-lg">
                <input
                  type="checkbox"
                  checked={sameAsPresentAddress}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSameAsPresentAddress(checked);
                    if (checked) {
                      setApplyForm((prev) => ({ ...prev, permanent_address: prev.present_address }));
                    }
                  }}
                />
                বর্তমান ঠিকানাই স্থায়ী ঠিকানা
              </label>
            </div>
            <input
              type="text"
              required
              value={sameAsPresentAddress ? applyForm.present_address : applyForm.permanent_address}
              readOnly={sameAsPresentAddress}
              onChange={(e) => {
                setSameAsPresentAddress(false);
                setApplyForm({ ...applyForm, permanent_address: e.target.value });
              }}
              placeholder="স্থায়ী ঠিকানা (গ্রাম, ডাকঘর, উপজেলা, জেলা)"
              className={`w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 ${
                sameAsPresentAddress ? 'opacity-80 cursor-not-allowed' : ''
              }`}
            />
          </div>
        </div>
      </div>

      {/* Section 5: Documents */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-800 dark:text-white border-b pb-2 border-slate-200 dark:border-slate-700">
          নথিপত্র সংযুক্তি (Upload Documents)
        </h3>

        <div
          className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center transition-colors ${
            isDragging
              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20'
              : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
          }`}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          <UploadCloud className={`w-8 h-8 mb-2 ${isDragging ? 'text-emerald-500' : 'text-slate-400'}`} />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300 text-center">
            সার্টিফিকেট বা এনআইডি এখানে টেনে আনুন, অথবা{' '}
            <label className="text-emerald-600 cursor-pointer hover:underline font-bold">
              ব্রাউজ করুন
              <input
                type="file"
                multiple
                accept="application/pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={onFileInput}
              />
            </label>
          </p>
          <p className="text-[10px] text-slate-500 mt-1">
            সমর্থিত ফরম্যাট: PDF, JPG, PNG, WEBP (সর্বোচ্চ ১ এমবি • ছবি অটো-কমপ্রেস হবে)
          </p>
        </div>

        {applyForm.uploaded_documents.length > 0 && (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {applyForm.uploaded_documents.map((doc, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-2 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="text-xs truncate">{doc.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveDoc(idx)}
                  className="p-1 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-900/30 rounded shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};
