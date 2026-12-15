import React from 'react';
import { Building2, Globe, Loader2, ShieldCheck, AlertCircle } from 'lucide-react';
import { InstitutionCategory } from '../../../types';
import { useERP } from '../../../context/ERPContext';
import { NewInstitutionFormData } from './superAdminDashboardHelpers';

interface SuperAdminOnboardInstitutionModalProps {
  isOpen: boolean;
  onClose: () => void;
  newInstData: NewInstitutionFormData;
  setNewInstData: React.Dispatch<React.SetStateAction<NewInstitutionFormData>>;
  isSubmitting?: boolean;
  formError?: string | null;
  onSubmit: (e: React.FormEvent) => void;
}

export const SuperAdminOnboardInstitutionModal: React.FC<SuperAdminOnboardInstitutionModalProps> = ({
  isOpen,
  onClose,
  newInstData,
  setNewInstData,
  isSubmitting = false,
  formError = null,
  onSubmit,
}) => {
  const { platformDomainConfig } = useERP();
  const baseDomain = platformDomainConfig?.base_domain || 'cdhnm.top';

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-in fade-in duration-200"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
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
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl px-2 cursor-pointer disabled:opacity-40"
          >
            ×
          </button>
        </div>

        {formError && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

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
                প্রতিষ্ঠানের নাম (العربية)
              </label>
              <input
                type="text"
                dir="rtl"
                value={newInstData.name_ar}
                onChange={(e) => setNewInstData({ ...newInstData, name_ar: e.target.value })}
                placeholder="مثال: مدرسة المدينة الإسلامية"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-arabic focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                ধরন (Gender/Type)
              </label>
              <select
                value={newInstData.type}
                onChange={(e) =>
                  setNewInstData({
                    ...newInstData,
                    type: e.target.value as NewInstitutionFormData['type'],
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="Combined">সমন্বিত (Combined)</option>
                <option value="Boys">ছাত্র শাখা (Boys Only)</option>
                <option value="Girls">ছাত্রী শাখা (Girls Only)</option>
                <option value="Co-education">সহ-শিক্ষা (Co-education)</option>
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
              <p className="text-[11px] text-slate-500 mt-1">
                ২–৪০ অক্ষরের ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন (শুরু/শেষে হাইফেন নয়)।
              </p>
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
                  value={/^#([0-9a-fA-F]{6})$/.test(newInstData.theme_color || '') ? newInstData.theme_color : '#047857'}
                  onChange={(e) => setNewInstData({ ...newInstData, theme_color: e.target.value })}
                  className="w-9 h-9 rounded-lg cursor-pointer border-0 p-0"
                />
                <input
                  type="text"
                  value={newInstData.theme_color}
                  onChange={(e) => setNewInstData({ ...newInstData, theme_color: e.target.value })}
                  placeholder="#047857"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
              </div>
            </div>

            {/* Optional Initial Institution Admin Account Provisioning */}
            <div className="md:col-span-2 rounded-2xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/20 p-3.5 space-y-3">
              <label className="flex items-center gap-2 text-xs font-bold text-indigo-900 dark:text-indigo-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(newInstData.create_initial_admin)}
                  onChange={(e) =>
                    setNewInstData({
                      ...newInstData,
                      create_initial_admin: e.target.checked,
                      ...(!e.target.checked ? { admin_username: '', admin_password: '', admin_email: '' } : {}),
                    })
                  }
                  className="rounded border-indigo-400 text-indigo-600 focus:ring-indigo-500"
                />
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span>সাথে সাথে প্রতিষ্ঠানের প্রাথমিক অ্যাডমিন লগইন অ্যাকাউন্ট তৈরি করুন (ঐচ্ছিক)</span>
              </label>

              {newInstData.create_initial_admin && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      অ্যাডমিন ইউজারনেম *
                    </label>
                    <input
                      type="text"
                      required={Boolean(newInstData.create_initial_admin)}
                      autoComplete="off"
                      value={newInstData.admin_username || ''}
                      onChange={(e) => setNewInstData({ ...newInstData, admin_username: e.target.value })}
                      placeholder="almadina.admin"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      প্রাথমিক পাসওয়ার্ড (৬+ অক্ষর) *
                    </label>
                    <input
                      type="password"
                      required={Boolean(newInstData.create_initial_admin)}
                      autoComplete="new-password"
                      value={newInstData.admin_password || ''}
                      onChange={(e) => setNewInstData({ ...newInstData, admin_password: e.target.value })}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      অ্যাডমিন ইমেইল (ঐচ্ছিক)
                    </label>
                    <input
                      type="email"
                      value={newInstData.admin_email || ''}
                      onChange={(e) => setNewInstData({ ...newInstData, admin_email: e.target.value })}
                      placeholder="admin@inst.edu.bd"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSubmitting ? 'সংরক্ষণ হচ্ছে...' : 'প্রতিষ্ঠান সংরক্ষণ ও অ্যাক্টিভেট করুন'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
