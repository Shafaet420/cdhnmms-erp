import React from 'react';
import { Building2, Globe } from 'lucide-react';
import { InstitutionCategory } from '../../../types';
import { useERP } from '../../../context/ERPContext';
import { NewInstitutionFormData } from './superAdminDashboardHelpers';

interface SuperAdminOnboardInstitutionModalProps {
  isOpen: boolean;
  onClose: () => void;
  newInstData: NewInstitutionFormData;
  setNewInstData: React.Dispatch<React.SetStateAction<NewInstitutionFormData>>;
  onSubmit: (e: React.FormEvent) => void;
}

export const SuperAdminOnboardInstitutionModal: React.FC<SuperAdminOnboardInstitutionModalProps> = ({
  isOpen,
  onClose,
  newInstData,
  setNewInstData,
  onSubmit,
}) => {
  const { platformDomainConfig } = useERP();
  const baseDomain = platformDomainConfig?.base_domain || 'cdhnm.top';

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full max-h-[90dvh] overflow-y-auto my-auto p-6 sm:p-7 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-indigo-600" />
              <span>নতুন শিক্ষা প্রতিষ্ঠান অনবোর্ডিং (Tenant Provisioning)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              মাদ্রাসা, স্কুল, কলেজ ও কারিগরি শিক্ষা প্রতিষ্ঠানের স্বতন্ত্র ক্যাম্পাস তৈরি করুন
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl px-2 cursor-pointer"
          >
            ×
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                প্রতিষ্ঠানের নাম (বাংলা) *
              </label>
              <input
                type="text"
                required
                value={newInstData.name_bn}
                onChange={(e) => setNewInstData({ ...newInstData, name_bn: e.target.value })}
                placeholder="যেমন: আল-মদিনা ক্যাডেট মাদ্রাসা"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                প্রতিষ্ঠানের নাম (English)
              </label>
              <input
                type="text"
                value={newInstData.name_en}
                onChange={(e) => setNewInstData({ ...newInstData, name_en: e.target.value })}
                placeholder="e.g. Al-Madina Cadet Madrasa"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                ক্যাটাগরি কারিকুলাম *
              </label>
              <select
                value={newInstData.category}
                onChange={(e) =>
                  setNewInstData({ ...newInstData, category: e.target.value as InstitutionCategory })
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="madrasa_nurani">নূরানী মাদ্রাসা (Nurani Madrasa)</option>
                <option value="madrasa_qawmi">কওমি মাদ্রাসা (Qawmi Madrasa)</option>
                <option value="madrasa_hifz">হিফজুল কুরআন একাডেমি (Hifz Academy)</option>
                <option value="school_primary">প্রাইমারি স্কুল (Primary School)</option>
                <option value="school_high">হাই স্কুল / মডেল একাডেমি (High School)</option>
                <option value="college">কলেজ / উচ্চ মাধ্যমিক (College)</option>
                <option value="kindergarten">কিন্ডারগার্টেন ও নার্সারি (Kindergarten)</option>
                <option value="islamic_academy">ইসলামিক ক্যাডেট একাডেমি (Islamic Academy)</option>
                <option value="technical_institute">পলিটেকনিক / কারিগরি ইনস্টিটিউট (Technical)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                EIIN / সরকারি রেজিস্ট্রেশন কোড
              </label>
              <input
                type="text"
                value={newInstData.eiin_or_reg_no}
                onChange={(e) =>
                  setNewInstData({
                    ...newInstData,
                    eiin_or_reg_no: e.target.value,
                    code: e.target.value || newInstData.code,
                  })
                }
                placeholder="EIIN বা REG-2026-001"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                মুহতামিম / অধ্যক্ষের নাম
              </label>
              <input
                type="text"
                value={newInstData.principal_name}
                onChange={(e) => setNewInstData({ ...newInstData, principal_name: e.target.value })}
                placeholder="মাওলানা মোঃ ..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                শিক্ষা সেশন
              </label>
              <input
                type="text"
                value={newInstData.current_session}
                onChange={(e) => setNewInstData({ ...newInstData, current_session: e.target.value })}
                placeholder="২০২৬"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                সাব-ডোমেইন স্লাগ (Subdomain — ঐচ্ছিক)
              </label>
              <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden focus-within:ring-2 focus-within:ring-indigo-500">
                <span className="pl-3 pr-1.5 text-slate-400">
                  <Globe className="w-3.5 h-3.5" />
                </span>
                <input
                  type="text"
                  value={newInstData.subdomain || ''}
                  onChange={(e) =>
                    setNewInstData({
                      ...newInstData,
                      subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                    })
                  }
                  placeholder="al-madina"
                  className="flex-1 py-2 text-xs bg-transparent font-mono text-slate-900 dark:text-white focus:outline-none"
                />
                <span className="px-3 py-2 text-xs font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-900/70 border-l border-slate-200 dark:border-slate-700">
                  .{baseDomain}
                </span>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                প্রতিষ্ঠানের পূর্ণাঙ্গ ঠিকানা
              </label>
              <input
                type="text"
                value={newInstData.address_bn}
                onChange={(e) => setNewInstData({ ...newInstData, address_bn: e.target.value })}
                placeholder="গ্রাম/রোড, ডাকঘর, উপজেলা, জেলা"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                অফিসিয়াল মোবাইল নম্বর
              </label>
              <input
                type="text"
                value={newInstData.phone}
                onChange={(e) => setNewInstData({ ...newInstData, phone: e.target.value })}
                placeholder="+880 1700-000000"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                ব্র্যান্ডিং থিম কালার
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={newInstData.theme_color}
                  onChange={(e) => setNewInstData({ ...newInstData, theme_color: e.target.value })}
                  className="w-9 h-9 rounded-lg cursor-pointer border-0 p-0"
                />
                <input
                  type="text"
                  value={newInstData.theme_color}
                  onChange={(e) => setNewInstData({ ...newInstData, theme_color: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md transition-colors cursor-pointer"
            >
              প্রতিষ্ঠান সংরক্ষণ ও অ্যাক্টিভেট করুন
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
