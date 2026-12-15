import React from 'react';
import { Building, Phone, Mail, Globe, FileText } from 'lucide-react';
import { Institution, InstitutionCategory } from '../../../types';

interface SettingsProfileTabProps {
  institution: Institution;
  nameBn: string;
  setNameBn: (val: string) => void;
  nameEn: string;
  setNameEn: (val: string) => void;
  nameAr: string;
  setNameAr: (val: string) => void;
  code: string;
  setCode: (val: string) => void;
  eiinOrRegNo: string;
  setEiinOrRegNo: (val: string) => void;
  category: InstitutionCategory;
  setCategory: (val: InstitutionCategory) => void;
  type: 'Boys' | 'Girls' | 'Co-education' | 'Combined';
  setType: (val: 'Boys' | 'Girls' | 'Co-education' | 'Combined') => void;
  establishedYear: string;
  setEstablishedYear: (val: string) => void;
  addressBn: string;
  setAddressBn: (val: string) => void;
  addressEn: string;
  setAddressEn: (val: string) => void;
  phone: string;
  setPhone: (val: string) => void;
  email: string;
  setEmail: (val: string) => void;
  website: string;
  setWebsite: (val: string) => void;
  footerText: string;
  setFooterText: (val: string) => void;
  validationErrors?: Record<string, string>;
}

export const SettingsProfileTab: React.FC<SettingsProfileTabProps> = ({
  institution,
  nameBn,
  setNameBn,
  nameEn,
  setNameEn,
  nameAr,
  setNameAr,
  code,
  setCode,
  eiinOrRegNo,
  setEiinOrRegNo,
  category,
  setCategory,
  type,
  setType,
  establishedYear,
  setEstablishedYear,
  addressBn,
  setAddressBn,
  addressEn,
  setAddressEn,
  phone,
  setPhone,
  email,
  setEmail,
  website,
  setWebsite,
  footerText,
  setFooterText,
  validationErrors = {},
}) => {
  const errClass = (key: string) =>
    validationErrors[key]
      ? 'border-rose-500 dark:border-rose-500 focus:ring-rose-500/20 focus:border-rose-500'
      : 'border-slate-300 dark:border-slate-600 focus:ring-emerald-500/20 focus:border-emerald-500';

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building className="w-4 h-4 text-emerald-600" />
            প্রতিষ্ঠানের নাম ও পরিচিতি (Institutional Identity)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            বাংলা, ইংরেজি ও আরবিতে প্রতিষ্ঠানের সঠিক নাম ও অফিসিয়াল যোগাযোগের তথ্য পূরণ করুন
          </p>
        </div>
        <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
          * চিহ্নিত ফিল্ডগুলো আবশ্যক
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
        {/* Bengali Name */}
        <div className="sm:col-span-2">
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            প্রতিষ্ঠানের পূর্ণ নাম (বাংলায়) *
          </label>
          <input
            type="text"
            required
            value={nameBn}
            onChange={(e) => setNameBn(e.target.value)}
            placeholder={institution.name_bn || 'প্রতিষ্ঠানের পূর্ণ নাম লিখুন'}
            className={`w-full p-2.5 rounded-xl border bg-slate-50/70 dark:bg-slate-900 font-bold text-slate-900 dark:text-white focus:ring-2 outline-hidden ${errClass('name_bn')}`}
          />
          {validationErrors.name_bn && (
            <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              {validationErrors.name_bn}
            </p>
          )}
        </div>

        {/* Code */}
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            প্রতিষ্ঠান কোড (Code) *
          </label>
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={institution.code || 'INST-1001'}
            className={`w-full p-2.5 rounded-xl border bg-slate-50/70 dark:bg-slate-900 font-mono text-slate-900 dark:text-white focus:ring-2 outline-hidden ${errClass('code')}`}
          />
          {validationErrors.code && (
            <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              {validationErrors.code}
            </p>
          )}
        </div>

        {/* English Name */}
        <div className="sm:col-span-2">
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            Institution Name (in English)
          </label>
          <input
            type="text"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder={institution.name_en || 'Institution Name in English'}
            className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-hidden"
          />
        </div>

        {/* Arabic Name */}
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            اسم المؤسسة (بالعربية)
          </label>
          <input
            type="text"
            dir="rtl"
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            placeholder={institution.name_ar || 'اسم المؤسسة'}
            className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-hidden"
          />
        </div>

        {/* Category */}
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            প্রতিষ্ঠানের ধরন / ক্যাটাগরি *
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as InstitutionCategory)}
            className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-900 font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-hidden"
          >
            <option value="madrasa_nurani">নূরানী মাদ্রাসা (Nurani Madrasa)</option>
            <option value="madrasa_qawmi">কওমী মাদ্রাসা (Qawmi Madrasa)</option>
            <option value="madrasa_hifz">তাহফিজুল কুরআন মাদ্রাসা (Hifz Madrasa)</option>
            <option value="school_primary">প্রাথমিক বিদ্যালয় (Primary School)</option>
            <option value="school_high">উচ্চ বিদ্যালয় (High School)</option>
            <option value="college">কলেজ (College)</option>
            <option value="kindergarten">কিন্ডারগার্টেন ও কেজি স্কুল (Kindergarten)</option>
            <option value="islamic_academy">ইসলামিক একাডেমি (Islamic Academy)</option>
            <option value="technical_institute">কারিগরি ও টেকনিক্যাল ইনস্টিটিউট</option>
            {(() => {
              const rawCategory = String(category ?? '');
              const standardCategories = [
                'madrasa_nurani',
                'madrasa_qawmi',
                'madrasa_hifz',
                'school_primary',
                'school_high',
                'college',
                'kindergarten',
                'islamic_academy',
                'technical_institute',
              ];
              if (!rawCategory || standardCategories.includes(rawCategory)) return null;
              const legacyLabels: Record<string, string> = {
                Noorani_Hafizia: 'নূরানী ও হিফজ মাদ্রাসা (লিগ্যাসি)',
                Qaumi_Madrasa: 'কওমী মাদ্রাসা (লিগ্যাসি)',
                Alia_Madrasa: 'আলিয়া মাদ্রাসা (Alia Madrasa)',
                School: 'জেনারেল স্কুল (School)',
                College: 'কলেজ (College)',
                Kindergarten: 'কিন্ডারগার্টেন (Kindergarten)',
                Coaching: 'কোচিং সেন্টার (Coaching)',
              };
              return <option value={rawCategory}>{legacyLabels[rawCategory] ?? rawCategory}</option>;
            })()}
          </select>
        </div>

        {/* Type */}
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            শাখার বিন্যাস (Gender/Section Type) *
          </label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as 'Boys' | 'Girls' | 'Co-education' | 'Combined')}
            className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-900 font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-hidden"
          >
            <option value="Combined">যৌথ শাখা (Combined/Both)</option>
            <option value="Boys">বালক / ছাত্র শাখা (Boys Only)</option>
            <option value="Girls">বালিকা / ছাত্রী শাখা (Girls Only)</option>
            <option value="Co-education">সহশিক্ষা (Co-education)</option>
          </select>
        </div>

        {/* Established Year & EIIN */}
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            স্থাপিত সাল (Established Year)
          </label>
          <input
            type="text"
            value={establishedYear}
            onChange={(e) => setEstablishedYear(e.target.value)}
            placeholder="যেমন: ২০১৫"
            className={`w-full p-2.5 rounded-xl border bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 outline-hidden ${errClass('established_year')}`}
          />
          {validationErrors.established_year && (
            <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              {validationErrors.established_year}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            সরকারি নিবন্ধন / EIIN / বোর্ড রেজিস্ট্রেশন নং
          </label>
          <input
            type="text"
            value={eiinOrRegNo}
            onChange={(e) => setEiinOrRegNo(e.target.value)}
            placeholder="যেমন: REG-CUM-2015-8842 অথবা EIIN-105842"
            className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-900 font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-hidden"
          />
        </div>

        {/* Address */}
        <div className="sm:col-span-3">
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            প্রতিষ্ঠানের পূর্ণ ঠিকানা (বাংলায়) *
          </label>
          <input
            type="text"
            required
            value={addressBn}
            onChange={(e) => setAddressBn(e.target.value)}
            placeholder="গ্রাম, ডাকঘর, উপজেলা, জেলা"
            className={`w-full p-2.5 rounded-xl border bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 outline-hidden ${errClass('address_bn')}`}
          />
          {validationErrors.address_bn && (
            <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              {validationErrors.address_bn}
            </p>
          )}
        </div>

        <div className="sm:col-span-3">
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            Official Address (in English)
          </label>
          <input
            type="text"
            value={addressEn}
            onChange={(e) => setAddressEn(e.target.value)}
            placeholder="Village, Post, Upazila, District, Country"
            className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-hidden"
          />
        </div>

        {/* Contact Info */}
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            অফিসিয়াল মোবাইল / হটলাইন *
          </label>
          <div className="relative">
            <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+880 1712-345678"
              className={`w-full pl-8 pr-3 py-2.5 rounded-xl border bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 outline-hidden ${errClass('phone')}`}
            />
          </div>
          {validationErrors.phone && (
            <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              {validationErrors.phone}
            </p>
          )}
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            অফিসিয়াল ইমেইল (Email)
          </label>
          <div className="relative">
            <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="info@institution.edu.bd"
              className={`w-full pl-8 pr-3 py-2.5 rounded-xl border bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 outline-hidden ${errClass('email')}`}
            />
          </div>
          {validationErrors.email && (
            <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              {validationErrors.email}
            </p>
          )}
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            অফিসিয়াল ওয়েবসাইট ডোমেইন
          </label>
          <div className="relative">
            <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://institution.edu.bd"
              className={`w-full pl-8 pr-3 py-2.5 rounded-xl border bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 outline-hidden ${errClass('website')}`}
            />
          </div>
          {validationErrors.website && (
            <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              {validationErrors.website}
            </p>
          )}
        </div>

        {/* Footer Text */}
        <div className="sm:col-span-3">
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            ডকুমেন্ট ও ওয়েবসাইট ফুটার টেক্সট (Copyright / Footer Line)
          </label>
          <div className="relative">
            <FileText className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={footerText}
              onChange={(e) => setFooterText(e.target.value)}
              placeholder={`© ${institution.current_session || new Date().getFullYear()} ${nameBn || 'প্রতিষ্ঠানের নাম'}। সর্বস্বত্ব সংরক্ষিত।`}
              className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-hidden"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
