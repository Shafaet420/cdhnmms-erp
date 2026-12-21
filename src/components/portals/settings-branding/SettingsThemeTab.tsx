import React from 'react';
import { Palette, Sparkles } from 'lucide-react';
import { IdCardTemplateId, Institution } from '../../../types';
import { isSafeHexColor } from '../../../utils/urlSanitizer';
import { COLOR_PRESETS, ColorPreset } from './colorPresets';
import { SettingsIdCardTemplateGallery } from './SettingsIdCardTemplateGallery';

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

interface SettingsThemeTabProps {
  institution: Institution;
  isMadrasa: boolean;
  nameBn: string;
  nameEn: string;
  addressBn: string;
  phone: string;
  website: string;
  logoUrl: string;
  signatureUrl: string;
  currentSession: string;
  primaryColor: string;
  setPrimaryColor: (val: string) => void;
  secondaryColor: string;
  setSecondaryColor: (val: string) => void;
  accentColor: string;
  setAccentColor: (val: string) => void;
  brandTypography: string;
  setBrandTypography: (val: string) => void;
  idCardTemplate: IdCardTemplateId;
  setIdCardTemplate: (val: IdCardTemplateId) => void;
  teacherIdCardTemplate: IdCardTemplateId;
  setTeacherIdCardTemplate: (val: IdCardTemplateId) => void;
  staffIdCardTemplate: IdCardTemplateId;
  setStaffIdCardTemplate: (val: IdCardTemplateId) => void;
  idCardUseBrandColors: boolean;
  setIdCardUseBrandColors: (val: boolean) => void;
  handleApplyPresetTheme: (preset: ColorPreset) => void;
}

export const SettingsThemeTab: React.FC<SettingsThemeTabProps> = ({
  institution,
  isMadrasa,
  nameBn,
  nameEn,
  addressBn,
  phone,
  website,
  logoUrl,
  signatureUrl,
  currentSession,
  primaryColor,
  setPrimaryColor,
  secondaryColor,
  setSecondaryColor,
  accentColor,
  setAccentColor,
  brandTypography,
  setBrandTypography,
  idCardTemplate,
  setIdCardTemplate,
  teacherIdCardTemplate,
  setTeacherIdCardTemplate,
  staffIdCardTemplate,
  setStaffIdCardTemplate,
  idCardUseBrandColors,
  setIdCardUseBrandColors,
  handleApplyPresetTheme,
}) => {
  const safePrimary = isSafeHexColor(primaryColor, '#047857');
  const safeSecondary = isSafeHexColor(secondaryColor, '#0f172a');
  const safeAccent = isSafeHexColor(accentColor, '#d97706');

  const isPrimaryValid = HEX_COLOR_RE.test((primaryColor || '').trim());
  const isSecondaryValid = HEX_COLOR_RE.test((secondaryColor || '').trim());
  const isAccentValid = HEX_COLOR_RE.test((accentColor || '').trim());

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Palette className="w-4 h-4 text-emerald-600" />
            থিম কালার ও ব্র্যান্ড কালার প্যালেট (Theme & Brand Colors)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            মাদ্রাসা বা স্কুলের নিজস্ব ব্র্যান্ডিং অনুযায়ী সফটওয়্যারের প্রধান প্রাইমারি ও অ্যাকসেন্ট রঙ নির্ধারণ করুন
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-500">বর্তমান রঙ:</span>
          <span
            className="w-5 h-5 rounded-full border-2 border-white shadow-xs inline-block"
            style={{ backgroundColor: safePrimary }}
          ></span>
          <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
            {safePrimary}
          </span>
        </div>
      </div>

      {/* Curated 8 Presets */}
      <div>
        <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200 mb-3 flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          প্রতিষ্ঠানের ধরন অনুযায়ী তৈরি করা কালার প্যালেট (১-ক্লিকে সেট করুন)
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {COLOR_PRESETS.map((preset) => {
            const isSelected = safePrimary.toLowerCase() === (preset.hex || '').toLowerCase();
            return (
              <div
                key={preset.id}
                onClick={() => handleApplyPresetTheme(preset)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer select-none group text-left ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/30 shadow-md ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    {preset.category}
                  </span>
                  {isSelected && (
                    <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]">
                      ✓
                    </span>
                  )}
                </div>

                {/* Color Bar */}
                <div className="flex items-center gap-1.5 my-2">
                  <div
                    className="h-8 flex-1 rounded-lg shadow-2xs"
                    style={{ backgroundColor: preset.hex }}
                  ></div>
                  <div
                    className="h-8 w-6 rounded-lg shadow-2xs"
                    style={{ backgroundColor: preset.secondary }}
                  ></div>
                  <div
                    className="h-8 w-6 rounded-lg shadow-2xs"
                    style={{ backgroundColor: preset.accent }}
                  ></div>
                </div>

                <h5 className="font-bold text-xs text-slate-900 dark:text-white mt-1">
                  {preset.name}
                </h5>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                  {preset.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Custom Color Pickers */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
        <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200 mb-3">
          কাস্টম রঙ নির্বাচন (Custom Color Picker)
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          {/* Primary Color */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
            <label className="block font-bold text-slate-700 dark:text-slate-200">
              প্রধান থিম কালার (Primary Color) *
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={safePrimary}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-10 h-10 rounded-xl cursor-pointer border-0 bg-transparent p-0"
              />
              <input
                type="text"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                placeholder="#047857"
                className={`flex-1 p-2 rounded-lg border bg-white dark:bg-slate-800 font-mono text-xs uppercase font-bold ${
                  isPrimaryValid
                    ? 'border-slate-300 dark:border-slate-600'
                    : 'border-rose-500 dark:border-rose-500'
                }`}
              />
            </div>
            {!isPrimaryValid ? (
              <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                বৈধ হেক্স কালার কোড দিন (যেমন: #047857)
              </p>
            ) : (
              <p className="text-[10px] text-slate-400">টপবার হেডার, বাটন, ব্যাজ ও আইডি কার্ডে প্রযোজ্য</p>
            )}
          </div>

          {/* Secondary Color */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
            <label className="block font-bold text-slate-700 dark:text-slate-200">
              সেকেন্ডারি কালার (Secondary Color)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={safeSecondary}
                onChange={(e) => setSecondaryColor(e.target.value)}
                className="w-10 h-10 rounded-xl cursor-pointer border-0 bg-transparent p-0"
              />
              <input
                type="text"
                value={secondaryColor}
                onChange={(e) => setSecondaryColor(e.target.value)}
                placeholder="#0f172a"
                className={`flex-1 p-2 rounded-lg border bg-white dark:bg-slate-800 font-mono text-xs uppercase font-bold ${
                  isSecondaryValid
                    ? 'border-slate-300 dark:border-slate-600'
                    : 'border-rose-500 dark:border-rose-500'
                }`}
              />
            </div>
            {!isSecondaryValid ? (
              <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                বৈধ হেক্স কালার কোড দিন (যেমন: #0f172a)
              </p>
            ) : (
              <p className="text-[10px] text-slate-400">সাইডবার ডার্ক মোড ও ফুটারে প্রযোজ্য</p>
            )}
          </div>

          {/* Accent Color */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
            <label className="block font-bold text-slate-700 dark:text-slate-200">
              অ্যাকসেন্ট কালার (Accent Color)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={safeAccent}
                onChange={(e) => setAccentColor(e.target.value)}
                className="w-10 h-10 rounded-xl cursor-pointer border-0 bg-transparent p-0"
              />
              <input
                type="text"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                placeholder="#d97706"
                className={`flex-1 p-2 rounded-lg border bg-white dark:bg-slate-800 font-mono text-xs uppercase font-bold ${
                  isAccentValid
                    ? 'border-slate-300 dark:border-slate-600'
                    : 'border-rose-500 dark:border-rose-500'
                }`}
              />
            </div>
            {!isAccentValid ? (
              <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                বৈধ হেক্স কালার কোড দিন (যেমন: #d97706)
              </p>
            ) : (
              <p className="text-[10px] text-slate-400">নোটিফিকেশন, হাইলাইটস ও গোল্ডেন ব্যাজে প্রযোজ্য</p>
            )}
          </div>
        </div>
      </div>

      {/* Typography */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
        <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200 mb-3">
          টাইপোগ্রাফি ও ফন্ট (Brand Typography)
        </h4>
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 max-w-sm">
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-2">
            প্রধান ফন্ট ফ্যামিলি (Primary Font)
          </label>
          <select
            value={brandTypography}
            onChange={(e) => setBrandTypography(e.target.value)}
            className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
          >
            <option value="bangla">Bangla (Standard)</option>
            <option value="english">English Clean (Modern)</option>
            <option value="sans-serif">Sans Serif</option>
            <option value="serif">Serif (Traditional)</option>
            <option value="inter">Inter (Modern UI)</option>
          </select>
          <p className="text-[10px] text-slate-500 mt-2">
            সফটওয়্যারের সকল টেক্সট ও ইন্টারফেসে এই ফন্ট ব্যবহার করা হবে।
          </p>
        </div>
      </div>

      {/* Colorful ID Card Template Gallery */}
      <SettingsIdCardTemplateGallery
        institution={institution}
        isMadrasa={isMadrasa}
        nameBn={nameBn}
        nameEn={nameEn}
        addressBn={addressBn}
        phone={phone}
        website={website}
        logoUrl={logoUrl}
        signatureUrl={signatureUrl}
        currentSession={currentSession}
        primaryColor={primaryColor}
        secondaryColor={secondaryColor}
        accentColor={accentColor}
        idCardTemplate={idCardTemplate}
        setIdCardTemplate={setIdCardTemplate}
        teacherIdCardTemplate={teacherIdCardTemplate}
        setTeacherIdCardTemplate={setTeacherIdCardTemplate}
        staffIdCardTemplate={staffIdCardTemplate}
        setStaffIdCardTemplate={setStaffIdCardTemplate}
        idCardUseBrandColors={idCardUseBrandColors}
        setIdCardUseBrandColors={setIdCardUseBrandColors}
      />
    </div>
  );
};
