import React, { useEffect, useMemo, useState } from 'react';
import { CreditCard, Check, Palette, Eye } from 'lucide-react';
import { IdCardTemplateId, Institution } from '../../../types';
import { useAcademic } from '../../../context/AcademicContext';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import {
  ID_CARD_TEMPLATES,
  IdCardTemplateMeta,
  resolveIdCardPalette,
} from '../../common/document-renderer/idCardTemplateCatalog';
import { IdCardTemplates } from '../../common/document-renderer/IdCardTemplates';

interface SettingsIdCardTemplateGalleryProps {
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
  secondaryColor: string;
  accentColor: string;
  idCardTemplate: IdCardTemplateId;
  setIdCardTemplate: (val: IdCardTemplateId) => void;
  idCardUseBrandColors: boolean;
  setIdCardUseBrandColors: (val: boolean) => void;
}

const MiniTemplateThumbnail: React.FC<{
  tpl: IdCardTemplateMeta;
  institution: Institution;
  useBrandColors: boolean;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}> = ({ tpl, institution, useBrandColors, primaryColor, secondaryColor, accentColor }) => {
  const p = resolveIdCardPalette(tpl.id, institution, {
    useBrandColors,
    primaryColor,
    secondaryColor,
    accentColor,
  });

  if (tpl.orientation === 'horizontal') {
    const isRibbon = tpl.id === 'solar_ribbon';
    return (
      <div className="w-full h-24 rounded-xl bg-slate-100 dark:bg-slate-900/70 flex items-center justify-center p-2.5">
        <div
          className="w-36 h-[76px] rounded-lg shadow-sm border border-slate-200 overflow-hidden bg-white flex flex-col relative"
          style={isRibbon ? { flexDirection: 'row' } : undefined}
        >
          {isRibbon ? (
            <>
              <div
                className="w-10 h-full flex flex-col items-center justify-center gap-1"
                style={{ background: `linear-gradient(180deg, ${p.headerStart}, ${p.headerEnd})` }}
              >
                <div className="w-6 h-7 rounded bg-white/95 border border-amber-300" />
                <div className="w-5 h-1 rounded bg-amber-200/90" />
              </div>
              <div className="flex-1 p-2 flex flex-col justify-between bg-[#fffdf9]">
                <div className="space-y-1">
                  <div className="h-1.5 w-16 rounded" style={{ backgroundColor: p.primary }} />
                  <div className="h-1 w-10 rounded bg-slate-300" />
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <div className="h-3 rounded" style={{ backgroundColor: p.surfaceTint }} />
                  <div className="h-3 rounded" style={{ backgroundColor: p.surfaceTint }} />
                </div>
              </div>
            </>
          ) : (
            <>
              <div
                className="h-5 w-full px-2 flex items-center justify-between"
                style={{ background: `linear-gradient(120deg, ${p.headerStart}, ${p.headerEnd})` }}
              >
                <div className="h-1.5 w-16 rounded bg-white/90" />
                <div className="h-2 w-5 rounded-full bg-white/30" />
              </div>
              <div className="flex-1 p-2 flex items-center gap-2">
                <div
                  className="w-7 h-9 rounded-md p-0.5 shrink-0"
                  style={{ background: `linear-gradient(135deg, ${p.headerStart}, ${p.headerEnd})` }}
                >
                  <div className="w-full h-full bg-white rounded-sm" />
                </div>
                <div className="flex-1 space-y-1">
                  <div className="h-1.5 w-14 rounded bg-slate-800" />
                  <div className="grid grid-cols-2 gap-1 pt-0.5">
                    <div className="h-2.5 rounded" style={{ backgroundColor: p.surfaceTint }} />
                    <div className="h-2.5 rounded" style={{ backgroundColor: p.surfaceTint }} />
                  </div>
                </div>
              </div>
              <div
                className="h-1 w-full"
                style={{ background: `linear-gradient(90deg, ${p.headerStart}, ${p.accent}, ${p.headerEnd})` }}
              />
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-24 rounded-xl bg-slate-100 dark:bg-slate-900/70 flex items-center justify-center p-2">
      <div
        className="w-[62px] h-[84px] rounded-lg shadow-sm border border-slate-200 overflow-hidden relative flex flex-col items-center"
        style={{
          background:
            tpl.id === 'emerald_arch'
              ? `linear-gradient(155deg, ${p.headerStart}, ${p.headerEnd})`
              : tpl.id === 'golden_crescent'
              ? '#fffdf7'
              : '#ffffff',
        }}
      >
        {tpl.id === 'emerald_arch' ? (
          <>
            <div className="w-full h-7 bg-white rounded-b-[50%] flex items-center justify-center">
              <div className="w-8 h-1.5 rounded" style={{ backgroundColor: p.primary }} />
            </div>
            <div className="w-6 h-7 -mt-2 rounded-t-full rounded-b-sm bg-white border border-emerald-200" />
            <div className="w-10 h-1.5 rounded bg-white/90 mt-1.5" />
            <div className="w-11 h-5 rounded bg-white/20 mt-1" />
          </>
        ) : tpl.id === 'golden_crescent' ? (
          <>
            <div
              className="w-full h-7"
              style={{
                background: `linear-gradient(135deg, ${p.headerStart}, ${p.headerEnd})`,
                clipPath: 'polygon(0 0, 100% 0, 100% 72%, 50% 100%, 0 72%)',
              }}
            />
            <div
              className="w-6 h-6 -mt-3 rounded-full bg-white border-2"
              style={{ borderColor: p.accent }}
            />
            <div className="w-9 h-1.5 rounded bg-slate-800 mt-1.5" />
            <div
              className="w-11 h-5 rounded mt-1 border"
              style={{ backgroundColor: p.surfaceTint, borderColor: p.borderTint }}
            />
            <div className="w-full h-1.5 mt-auto" style={{ backgroundColor: p.accent }} />
          </>
        ) : tpl.id === 'sunset_coral' ? (
          <>
            <div
              className="w-full h-7 rounded-b-xl"
              style={{ background: `linear-gradient(125deg, ${p.headerStart}, ${p.headerEnd})` }}
            />
            <div
              className="w-6 h-7 -mt-3 rounded-md bg-white border-2"
              style={{ borderColor: p.headerStart }}
            />
            <div className="w-10 h-1.5 rounded bg-slate-800 mt-1" />
            <div
              className="w-11 h-2.5 rounded mt-1"
              style={{ background: `linear-gradient(90deg, ${p.headerStart}, ${p.headerEnd})` }}
            />
            <div className="w-11 h-3 rounded mt-0.5" style={{ backgroundColor: p.surfaceTint }} />
          </>
        ) : (
          <>
            <div
              className="w-full h-7"
              style={{
                background: `linear-gradient(135deg, ${p.secondary}, ${p.headerStart}, ${p.headerEnd})`,
                clipPath: 'polygon(0 0, 100% 0, 100% 75%, 0 100%)',
              }}
            />
            <div className="w-6 h-7 -mt-3 rounded-md bg-white border border-sky-200 shadow-2xs" />
            <div className="w-9 h-1.5 rounded bg-slate-800 mt-1" />
            <div
              className="w-11 h-4 rounded mt-1 border"
              style={{ backgroundColor: p.surfaceTint, borderColor: p.borderTint }}
            />
            <div className="w-full h-2 mt-auto" style={{ backgroundColor: p.primary }} />
          </>
        )}
      </div>
    </div>
  );
};

export const SettingsIdCardTemplateGallery: React.FC<SettingsIdCardTemplateGalleryProps> = ({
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
  secondaryColor,
  accentColor,
  idCardTemplate,
  setIdCardTemplate,
  idCardUseBrandColors,
  setIdCardUseBrandColors,
}) => {
  const { students, classes, teachers } = useAcademic();
  const [layoutFilter, setLayoutFilter] = useState<'all' | 'vertical' | 'horizontal'>('all');
  const [previewRole, setPreviewRole] = useState<'Student ID Card' | 'Teacher ID Card' | 'Staff ID Card'>(
    'Student ID Card'
  );
  const [photoBroken, setPhotoBroken] = useState(false);

  const filteredTemplates = useMemo(() => {
    if (layoutFilter === 'all') return ID_CARD_TEMPLATES;
    return ID_CARD_TEMPLATES.filter((t) => t.orientation === layoutFilter);
  }, [layoutFilter]);

  const draftInstitution: Institution = useMemo(
    () => ({
      ...institution,
      name_bn: nameBn || institution.name_bn,
      name_en: nameEn || institution.name_en,
      address_bn: addressBn || institution.address_bn,
      phone: phone || institution.phone,
      website: website || institution.website,
      logo_url: logoUrl,
      signature_url: signatureUrl,
      current_session: currentSession || institution.current_session,
      theme_color: primaryColor,
      theme_color_primary: primaryColor,
      primary_brand_color: primaryColor,
      secondary_color: secondaryColor,
      accent_color: accentColor,
      id_card_template: idCardTemplate,
      id_card_use_brand_colors: idCardUseBrandColors,
    }),
    [
      institution,
      nameBn,
      nameEn,
      addressBn,
      phone,
      website,
      logoUrl,
      signatureUrl,
      currentSession,
      primaryColor,
      secondaryColor,
      accentColor,
      idCardTemplate,
      idCardUseBrandColors,
    ]
  );

  const previewData = useMemo(() => {
    if (previewRole === 'Teacher ID Card') {
      const t = teachers?.[0];
      return {
        name_bn: t?.name_bn || 'মাওলানা মোঃ আব্দুল করিম',
        designation: t?.designation || 'সিনিয়র শিক্ষক',
        teacher_id: t?.teacher_id || 'TCH-2026-001',
        department: t?.department || (isMadrasa ? 'কিতাব ও নূরানী' : 'বিজ্ঞান বিভাগ'),
        mobile: t?.mobile || phone,
        blood_group: t?.blood_group || 'B+',
        gender: t?.gender || 'Male',
        photo_url: t?.photo_url || '',
      };
    }
    if (previewRole === 'Staff ID Card') {
      return {
        name_bn: 'মোঃ সাইফুল ইসলাম',
        designation: 'অফিস সহকারী ও হিসাবরক্ষক',
        employee_id: 'STF-2026-004',
        department: 'প্রশাসন দপ্তর',
        mobile: phone,
        blood_group: 'O+',
        gender: 'Male',
        photo_url: '',
      };
    }
    const st = students?.[0];
    const clsName = classes?.find((c) => c.id === st?.class_id)?.name_bn || classes?.[0]?.name_bn || '১ম শ্রেণি';
    return {
      name_bn: st?.name_bn || 'মোঃ তানভীর আহমেদ',
      name_en: st?.name_en || 'Md. Tanvir Ahmed',
      student_id: st?.student_id || `${(institution.code || 'INST').split('-')[0]}-STD-${currentSession || '2026'}-001`,
      class_name: clsName,
      roll_no: st?.roll_no || '০১',
      blood_group: st?.blood_group || 'O+',
      gender: st?.gender || 'Male',
      photo_url: st?.photo_url || '',
    };
  }, [previewRole, students, classes, teachers, isMadrasa, phone, institution.code, currentSession]);

  useEffect(() => {
    setPhotoBroken(false);
  }, [previewData.photo_url, institution.id]);

  const safePreviewPhotoUrl =
    !photoBroken && previewData.photo_url && isSafeClientUrl(previewData.photo_url, true)
      ? previewData.photo_url
      : '';

  const activeMeta = ID_CARD_TEMPLATES.find((t) => t.id === idCardTemplate) || ID_CARD_TEMPLATES[0];

  return (
    <div className="pt-5 border-t border-slate-200 dark:border-slate-700 space-y-5">
      {/* Header & Layout Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-emerald-600" />
            আইডি কার্ড টেম্পলেট ডিজাইন গ্যালারি (ID Card Templates)
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            পছন্দের রঙিন ডিজাইন বেছে নিন — শিক্ষার্থী, শিক্ষক ও কর্মচারীর সব আইডি কার্ডে এবং বাল্ক প্রিন্টে স্বয়ংক্রিয়ভাবে প্রয়োগ হবে
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Brand Color Toggle */}
          <button
            type="button"
            onClick={() => setIdCardUseBrandColors(!idCardUseBrandColors)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              idCardUseBrandColors
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>প্রতিষ্ঠানের থিম রঙ ব্যবহার করুন: {idCardUseBrandColors ? 'চালু' : 'বন্ধ'}</span>
          </button>

          {/* Layout Filter Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700">
            {[
              { id: 'all', label: 'সব (৬)' },
              { id: 'vertical', label: 'ভার্টিক্যাল (৪)' },
              { id: 'horizontal', label: 'হরাইজন্টাল (২)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLayoutFilter(tab.id as 'all' | 'vertical' | 'horizontal')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  layoutFilter === tab.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 6 Colorful Templates Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTemplates.map((tpl) => {
          const isSelected = idCardTemplate === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => setIdCardTemplate(tpl.id)}
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                isSelected
                  ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/30 ring-2 ring-emerald-500/20'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <MiniTemplateThumbnail
                tpl={tpl}
                institution={draftInstitution}
                useBrandColors={idCardUseBrandColors}
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
                accentColor={accentColor}
              />

              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <span>{tpl.orientation === 'horizontal' ? 'হরাইজন্টাল' : 'ভার্টিক্যাল'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{tpl.category_bn}</span>
                  </div>
                  <h5 className="font-bold text-xs text-slate-900 dark:text-white mt-0.5 truncate">
                    {tpl.name_bn}
                  </h5>
                </div>
                {isSelected && (
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                {tpl.description_bn}
              </p>

              <div className="flex items-center justify-between pt-1 mt-auto">
                <div className="flex items-center gap-1">
                  {tpl.swatches.map((hex, i) => (
                    <span
                      key={i}
                      className="w-4 h-4 rounded-full border border-white dark:border-slate-800 shadow-2xs"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  {isSelected ? 'নির্বাচিত ডিজাইন' : 'নির্বাচন করুন'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Live Front & Back Preview */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
            <Eye className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-bold">লাইভ আইডি কার্ড প্রিভিউ:</span>
            <span className="text-slate-500 dark:text-slate-400">
              {activeMeta.name_bn} · {activeMeta.orientation === 'horizontal' ? 'হরাইজন্টাল' : 'ভার্টিক্যাল'}
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            {(
              [
                { id: 'Student ID Card', label: 'শিক্ষার্থী' },
                { id: 'Teacher ID Card', label: 'শিক্ষক' },
                { id: 'Staff ID Card', label: 'কর্মচারী' },
              ] as const
            ).map((roleTab) => (
              <button
                key={roleTab.id}
                type="button"
                onClick={() => {
                  setPreviewRole(roleTab.id);
                  setPhotoBroken(false);
                }}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  previewRole === roleTab.id
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {roleTab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto py-2">
          <IdCardTemplates
            documentType={previewRole}
            data={previewData}
            institution={draftInstitution}
            isMadrasa={isMadrasa}
            qrDataUrl=""
            validPhotoUrl={safePreviewPhotoUrl}
            resolvedControllerSig=""
            onPhotoError={() => setPhotoBroken(true)}
            templateOverride={idCardTemplate}
            useBrandColorsOverride={idCardUseBrandColors}
            primaryColorOverride={primaryColor}
            secondaryColorOverride={secondaryColor}
            accentColorOverride={accentColor}
          />
        </div>
      </div>
    </div>
  );
};
