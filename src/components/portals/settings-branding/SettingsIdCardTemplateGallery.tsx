import React, { useEffect, useMemo, useState } from 'react';
import { CreditCard, Check, Palette, Eye, GraduationCap, UserCheck, Briefcase } from 'lucide-react';
import { IdCardTemplateId, Institution } from '../../../types';
import { useAcademic } from '../../../context/AcademicContext';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import {
  getIdCardTemplateMeta,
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
  teacherIdCardTemplate: IdCardTemplateId;
  setTeacherIdCardTemplate: (val: IdCardTemplateId) => void;
  staffIdCardTemplate: IdCardTemplateId;
  setStaffIdCardTemplate: (val: IdCardTemplateId) => void;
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
  const [logoBroken, setLogoBroken] = useState(false);
  const rawLogo = institution?.logo_url || '';
  const safeLogoUrl = rawLogo && isSafeClientUrl(rawLogo, true) ? rawLogo : '';

  useEffect(() => {
    setLogoBroken(false);
  }, [safeLogoUrl]);

  const p = resolveIdCardPalette(tpl.id, institution, {
    useBrandColors,
    primaryColor,
    secondaryColor,
    accentColor,
  });

  const initialChar = Array.from((institution?.name_bn || 'ম').trim())[0] || 'ম';
  const showLogoImg = Boolean(safeLogoUrl) && !logoBroken;

  const miniLogo = (onDark = true) => (
    <div
      className="w-3 h-3 rounded-full shrink-0 flex items-center justify-center overflow-hidden border relative z-10"
      style={{
        backgroundColor: showLogoImg ? '#ffffff' : onDark ? 'rgba(255,255,255,0.94)' : p.primary,
        borderColor: p.goldFoil,
      }}
    >
      {showLogoImg ? (
        <img
          src={safeLogoUrl}
          alt=""
          className="w-full h-full object-contain"
          referrerPolicy="no-referrer"
          onError={() => setLogoBroken(true)}
        />
      ) : (
        <span
          className="text-[5.5px] font-extrabold leading-none"
          style={{ color: onDark ? p.primary : '#ffffff' }}
        >
          {initialChar}
        </span>
      )}
    </div>
  );

  const miniStarSvg = (
    <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-25" viewBox="0 0 40 40" aria-hidden="true">
      <polygon points="20,4 24,16 36,20 24,24 20,36 16,24 4,20 16,16" fill="none" stroke={p.goldFoil} strokeWidth="1" />
      <rect x="11" y="11" width="18" height="18" fill="none" stroke={p.goldFoil} strokeWidth="0.7" />
    </svg>
  );

  if (tpl.orientation === 'horizontal') {
    const isRibbon = tpl.id === 'solar_ribbon';
    return (
      <div className="w-full h-24 rounded-xl bg-slate-100 dark:bg-slate-900/70 flex items-center justify-center p-2.5 select-none">
        <div
          className="w-36 h-[78px] rounded-lg shadow-sm border overflow-hidden flex flex-col relative"
          style={{
            backgroundColor: p.paperBg,
            borderColor: `${p.goldFoil}80`,
            flexDirection: isRibbon ? 'row' : 'column',
          }}
        >
          {isRibbon ? (
            <>
              <div
                className="w-11 h-full flex flex-col items-center justify-center gap-1 relative overflow-hidden border-r"
                style={{
                  background: `linear-gradient(180deg, ${p.headerStart}, ${p.headerEnd})`,
                  borderColor: p.goldFoil,
                }}
              >
                {miniStarSvg}
                <div className="w-6 h-7 rounded-t-full rounded-b-xs bg-white/95 border relative z-10" style={{ borderColor: p.goldFoil }} />
                <div className="w-5 h-1 rounded relative z-10" style={{ backgroundColor: p.goldFoil }} />
              </div>
              <div className="flex-1 p-2 flex flex-col justify-between">
                <div className="flex items-center justify-center gap-1">
                  {miniLogo(false)}
                  <div className="space-y-0.5 flex flex-col items-center">
                    <div className="h-1.5 w-12 rounded" style={{ backgroundColor: p.primary }} />
                    <div className="h-1 w-8 rounded" style={{ backgroundColor: p.accent, opacity: 0.7 }} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <div className="h-3 rounded border" style={{ backgroundColor: p.surfaceTint, borderColor: p.borderTint }} />
                  <div className="h-3 rounded border" style={{ backgroundColor: p.surfaceTint, borderColor: p.borderTint }} />
                </div>
              </div>
            </>
          ) : (
            <>
              <div
                className="h-5 w-full px-1.5 flex items-center justify-between gap-1 relative overflow-hidden border-b"
                style={{
                  background: `linear-gradient(120deg, ${p.headerStart}, ${p.headerEnd})`,
                  borderColor: p.goldFoil,
                }}
              >
                {miniStarSvg}
                {miniLogo(true)}
                <div className="h-1.5 flex-1 max-w-14 mx-auto rounded bg-white/90 relative z-10" />
                <div className="h-2 w-4 rounded-xs relative z-10 shrink-0" style={{ backgroundColor: p.goldFoil }} />
              </div>
              <div className="flex-1 p-2 flex items-center gap-2">
                <div
                  className="w-7 h-9 rounded-t-full rounded-b-xs p-0.5 shrink-0"
                  style={{ background: `linear-gradient(135deg, ${p.goldFoil}, ${p.primary})` }}
                >
                  <div className="w-full h-full bg-white rounded-t-full rounded-b-2xs" />
                </div>
                <div className="flex-1 space-y-1">
                  <div className="h-1.5 w-14 rounded bg-slate-800" />
                  <div className="grid grid-cols-2 gap-1 pt-0.5">
                    <div className="h-2.5 rounded border" style={{ backgroundColor: p.surfaceTint, borderColor: p.borderTint }} />
                    <div className="h-2.5 rounded border" style={{ backgroundColor: p.surfaceTint, borderColor: p.borderTint }} />
                  </div>
                </div>
              </div>
              <div className="h-1.5 w-full" style={{ backgroundColor: p.headerStart, borderTop: `1px solid ${p.goldFoil}` }} />
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-24 rounded-xl bg-slate-100 dark:bg-slate-900/70 flex items-center justify-center p-2 select-none">
      <div
        className="w-[62px] h-[86px] rounded-lg shadow-sm border overflow-hidden relative flex flex-col items-center"
        style={{
          background:
            tpl.id === 'emerald_arch'
              ? `linear-gradient(155deg, ${p.headerStart}, ${p.headerEnd})`
              : p.paperBg,
          borderColor: `${p.goldFoil}90`,
        }}
      >
        {tpl.id === 'emerald_arch' ? (
          <>
            {miniStarSvg}
            <div
              className="w-full h-8 rounded-b-[50%] flex flex-col items-center justify-center gap-0.5 pb-1 relative z-10 border-b"
              style={{ backgroundColor: p.paperBg, borderColor: p.goldFoil }}
            >
              {miniLogo(false)}
              <div className="w-8 h-1 rounded" style={{ backgroundColor: p.primary }} />
            </div>
            <div
              className="w-6 h-6 -mt-2 rounded-t-full rounded-b-xs bg-white border relative z-10"
              style={{ borderColor: p.goldFoil }}
            />
            <div className="w-10 h-1.5 rounded bg-white/90 mt-1.5 relative z-10" />
            <div
              className="w-11 h-5 rounded mt-1 border relative z-10"
              style={{ backgroundColor: 'rgba(0,0,0,0.22)', borderColor: `${p.goldFoil}60` }}
            />
            <div className="w-full h-1.5 mt-auto" style={{ backgroundColor: p.secondary, borderTop: `1px solid ${p.goldFoil}` }} />
          </>
        ) : tpl.id === 'golden_crescent' ? (
          <>
            <div
              className="w-full h-8 pt-0.5 flex flex-col items-center gap-0.5 relative overflow-hidden"
              style={{
                background: `linear-gradient(135deg, ${p.headerStart}, ${p.headerEnd})`,
                clipPath: 'polygon(0 0, 100% 0, 100% 72%, 50% 100%, 0 72%)',
              }}
            >
              {miniStarSvg}
              {miniLogo(true)}
              <div className="w-8 h-1 rounded bg-white/90 relative z-10" />
            </div>
            <div
              className="w-6 h-6 -mt-2.5 rounded-full bg-white border-2 relative z-10"
              style={{ borderColor: p.goldFoil }}
            />
            <div className="w-9 h-1.5 rounded bg-slate-800 mt-1" />
            <div
              className="w-11 h-5 rounded mt-1 border"
              style={{ backgroundColor: p.surfaceTint, borderColor: p.borderTint }}
            />
            <div className="w-full h-1.5 mt-auto" style={{ backgroundColor: p.primary, borderTop: `1px solid ${p.goldFoil}` }} />
          </>
        ) : tpl.id === 'sunset_coral' ? (
          <>
            <div
              className="w-full h-8 pt-0.5 flex flex-col items-center gap-0.5 relative overflow-hidden border-b"
              style={{
                background: `linear-gradient(125deg, ${p.headerStart}, ${p.headerEnd})`,
                borderColor: p.goldFoil,
                clipPath: 'polygon(0 0, 100% 0, 100% 74%, 50% 100%, 0 74%)',
              }}
            >
              {miniStarSvg}
              {miniLogo(true)}
              <div className="w-8 h-1 rounded bg-white/90 relative z-10" />
            </div>
            <div
              className="w-6 h-6 -mt-2.5 rounded-t-full rounded-b-xs bg-white border-2 relative z-10"
              style={{ borderColor: p.goldFoil }}
            />
            <div className="w-10 h-1.5 rounded bg-slate-800 mt-1" />
            <div
              className="w-11 h-2 rounded mt-1"
              style={{ background: `linear-gradient(90deg, ${p.headerStart}, ${p.headerEnd})` }}
            />
            <div className="w-11 h-3 rounded mt-0.5 border" style={{ backgroundColor: p.surfaceTint, borderColor: p.borderTint }} />
            <div className="w-full h-1.5 mt-auto" style={{ backgroundColor: p.headerEnd, borderTop: `1px solid ${p.goldFoil}` }} />
          </>
        ) : (
          <>
            <div
              className="w-full h-8 pt-0.5 flex flex-col items-center gap-0.5 relative overflow-hidden"
              style={{
                background: `linear-gradient(140deg, ${p.headerStart}, ${p.headerEnd})`,
                clipPath: 'polygon(0 0, 100% 0, 100% 76%, 50% 100%, 0 76%)',
              }}
            >
              {miniStarSvg}
              {miniLogo(true)}
              <div className="w-8 h-1 rounded bg-white/90 relative z-10" />
            </div>
            <div
              className="w-6 h-6 -mt-2.5 rounded-md bg-white border-2 shadow-2xs relative z-10"
              style={{ borderColor: p.goldFoil }}
            />
            <div className="w-9 h-1.5 rounded bg-slate-800 mt-1" />
            <div
              className="w-11 h-4 rounded mt-1 border"
              style={{ backgroundColor: p.surfaceTint, borderColor: p.borderTint }}
            />
            <div className="w-full h-1.5 mt-auto" style={{ backgroundColor: p.secondary, borderTop: `1px solid ${p.goldFoil}` }} />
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
  teacherIdCardTemplate,
  setTeacherIdCardTemplate,
  staffIdCardTemplate,
  setStaffIdCardTemplate,
  idCardUseBrandColors,
  setIdCardUseBrandColors,
}) => {
  const { students, classes, teachers } = useAcademic();
  const [layoutFilter, setLayoutFilter] = useState<'all' | 'vertical' | 'horizontal'>('all');
  const [previewRole, setPreviewRole] = useState<'Student ID Card' | 'Teacher ID Card' | 'Staff ID Card'>(
    'Student ID Card'
  );
  const [photoBroken, setPhotoBroken] = useState(false);

  const activeRoleTemplate: IdCardTemplateId =
    previewRole === 'Teacher ID Card'
      ? teacherIdCardTemplate
      : previewRole === 'Staff ID Card'
      ? staffIdCardTemplate
      : idCardTemplate;

  const setActiveRoleTemplate = (tplId: IdCardTemplateId) => {
    if (previewRole === 'Teacher ID Card') {
      setTeacherIdCardTemplate(tplId);
    } else if (previewRole === 'Staff ID Card') {
      setStaffIdCardTemplate(tplId);
    } else {
      setIdCardTemplate(tplId);
    }
  };

  const activeRoleLabelBn =
    previewRole === 'Teacher ID Card'
      ? 'শিক্ষক'
      : previewRole === 'Staff ID Card'
      ? 'কর্মচারী'
      : 'শিক্ষার্থী';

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
      teacher_id_card_template: teacherIdCardTemplate,
      staff_id_card_template: staffIdCardTemplate,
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
      teacherIdCardTemplate,
      staffIdCardTemplate,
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

  const activeMeta = getIdCardTemplateMeta(activeRoleTemplate);

  const roleTargets = [
    {
      id: 'Student ID Card' as const,
      title: 'শিক্ষার্থী আইডি কার্ড',
      subtitle: getIdCardTemplateMeta(idCardTemplate).name_bn,
      icon: GraduationCap,
    },
    {
      id: 'Teacher ID Card' as const,
      title: 'শিক্ষক আইডি কার্ড',
      subtitle: getIdCardTemplateMeta(teacherIdCardTemplate).name_bn,
      icon: UserCheck,
    },
    {
      id: 'Staff ID Card' as const,
      title: 'কর্মচারী আইডি কার্ড',
      subtitle: getIdCardTemplateMeta(staffIdCardTemplate).name_bn,
      icon: Briefcase,
    },
  ];

  return (
    <div className="pt-5 border-t border-slate-200 dark:border-slate-700 space-y-5">
      {/* Header & Layout Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-emerald-600" />
            আইডি কার্ড টেম্পলেট ডিজাইন গ্যালারি (আলাদা শিক্ষার্থী, শিক্ষক ও স্টাফ ডিজাইন)
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            নিচ থেকে আগে ভূমিকা (শিক্ষার্থী, শিক্ষক বা কর্মচারী) বেছে নিয়ে প্রত্যেকটির জন্য আলাদা ইসলামিক জ্যামিতিক ডিজাইন নির্ধারণ করুন
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Brand Color Toggle */}
          <button
            type="button"
            onClick={() => setIdCardUseBrandColors(!idCardUseBrandColors)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer select-none ${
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
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer select-none ${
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

      {/* Independent Role Design Target Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {roleTargets.map((role) => {
          const RoleIcon = role.icon;
          const isActive = previewRole === role.id;
          return (
            <button
              key={role.id}
              type="button"
              onClick={() => {
                setPreviewRole(role.id);
                setPhotoBroken(false);
              }}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer select-none flex items-center gap-3 ${
                isActive
                  ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  isActive
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <RoleIcon className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{role.title}</div>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold truncate mt-0.5">
                  ডিজাইন: {role.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* 6 Islamic Geometric Templates Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTemplates.map((tpl) => {
          const isSelected = activeRoleTemplate === tpl.id;
          const assignedRoles: string[] = [];
          if (idCardTemplate === tpl.id) assignedRoles.push('শিক্ষার্থী');
          if (teacherIdCardTemplate === tpl.id) assignedRoles.push('শিক্ষক');
          if (staffIdCardTemplate === tpl.id) assignedRoles.push('কর্মচারী');

          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => setActiveRoleTemplate(tpl.id)}
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer select-none flex flex-col gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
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

              {assignedRoles.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  {assignedRoles.map((roleTag) => (
                    <span
                      key={roleTag}
                      className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                    >
                      {roleTag}
                    </span>
                  ))}
                </div>
              )}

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
                  {isSelected
                    ? `${activeRoleLabelBn}র জন্য নির্বাচিত`
                    : `${activeRoleLabelBn}র জন্য বাছাই করুন`}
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
            templateOverride={activeRoleTemplate}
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
