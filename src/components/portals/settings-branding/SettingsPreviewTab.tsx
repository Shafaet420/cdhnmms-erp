import React, { useEffect, useState } from 'react';
import { Eye, User } from 'lucide-react';
import { IdCardTemplateId, Institution, InstitutionCategory } from '../../../types';
import { useAcademic } from '../../../context/AcademicContext';
import { isSafeClientUrl, isSafeHexColor } from '../../../utils/urlSanitizer';
import { IdCardTemplates } from '../../common/document-renderer/IdCardTemplates';

interface SettingsPreviewTabProps {
  institution: Institution;
  isMadrasa: boolean;
  nameBn: string;
  nameEn: string;
  code: string;
  category: InstitutionCategory;
  type: 'Boys' | 'Girls' | 'Co-education' | 'Combined';
  addressBn: string;
  phone: string;
  email: string;
  website: string;
  logoUrl: string;
  sealUrl: string;
  signatureUrl: string;
  principalName: string;
  principalDesignation: string;
  principalPhoto: string;
  principalSpeech: string;
  currentSession: string;
  semesterMode?: '2-semester' | '3-semester' | '4-semester';
  primaryColor: string;
  secondaryColor?: string;
  accentColor?: string;
  idCardTemplate?: IdCardTemplateId;
  idCardUseBrandColors?: boolean;
}

export const SettingsPreviewTab: React.FC<SettingsPreviewTabProps> = ({
  institution,
  isMadrasa,
  nameBn,
  nameEn,
  code,
  category,
  type,
  addressBn,
  phone,
  email,
  website,
  logoUrl,
  sealUrl,
  signatureUrl,
  principalName,
  principalDesignation,
  principalPhoto,
  principalSpeech,
  currentSession,
  semesterMode = '2-semester',
  primaryColor,
  secondaryColor,
  accentColor,
  idCardTemplate,
  idCardUseBrandColors,
}) => {
  const { students, classes } = useAcademic();
  const [previewSubTab, setPreviewSubTab] = useState<'header' | 'id_card' | 'transcript' | 'website'>('header');
  const [logoBroken, setLogoBroken] = useState(false);
  const [sealBroken, setSealBroken] = useState(false);
  const [sigBroken, setSigBroken] = useState(false);
  const [photoBroken, setPhotoBroken] = useState(false);
  const [studentPhotoBroken, setStudentPhotoBroken] = useState(false);

  useEffect(() => { setLogoBroken(false); }, [logoUrl]);
  useEffect(() => { setSealBroken(false); }, [sealUrl]);
  useEffect(() => { setSigBroken(false); }, [signatureUrl]);
  useEffect(() => { setPhotoBroken(false); }, [principalPhoto]);
  useEffect(() => { setStudentPhotoBroken(false); }, [students?.[0]?.photo_url]);

  const safePrimary = isSafeHexColor(primaryColor, '#047857');
  const safeLogoUrl = logoUrl && isSafeClientUrl(logoUrl, true) ? logoUrl : '';
  const safeSealUrl = sealUrl && isSafeClientUrl(sealUrl, true) ? sealUrl : '';
  const safeSignatureUrl = signatureUrl && isSafeClientUrl(signatureUrl, true) ? signatureUrl : '';
  const safePrincipalPhoto =
    principalPhoto && isSafeClientUrl(principalPhoto, true) ? principalPhoto : '';
  const rawStudentPhoto = students?.[0]?.photo_url || '';
  const safeStudentPhoto =
    rawStudentPhoto && isSafeClientUrl(rawStudentPhoto, true) ? rawStudentPhoto : '';
  const previewExamTitle =
    semesterMode === '2-semester'
      ? 'অর্ধ-বার্ষিক পরীক্ষা'
      : semesterMode === '4-semester'
      ? '১ম প্রান্তিক মূল্যায়ন'
      : '১ম সাময়িক পরীক্ষা';

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-700">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Eye className="w-4 h-4 text-emerald-600" />
            রিয়েল-টাইম লাইভ ব্র্যান্ডিং প্রিভিউ (Live Rebranding Showcase)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            আপনার প্রদত্ত নাম, লোগো, অধ্যক্ষের নাম, সেশন ও থিম কালার কীভাবে প্রদর্শিত হবে তা দেখুন
          </p>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-700/60 p-1 rounded-xl text-xs">
          {[
            { id: 'header', label: 'সফটওয়্যার হেডার' },
            { id: 'id_card', label: 'স্টুডেন্ট আইডি কার্ড' },
            { id: 'transcript', label: 'একাডেমিক সনদ/মার্কশীট' },
            { id: 'website', label: 'পাবলিক ওয়েবসাইট ব্যানার' },
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setPreviewSubTab(st.id as 'header' | 'id_card' | 'transcript' | 'website')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                previewSubTab === st.id
                  ? 'bg-white dark:bg-slate-850 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-view 1: Software Header Topbar Preview */}
      {previewSubTab === 'header' && (
        <div className="space-y-4">
          <div className="text-xs text-slate-500 font-medium">
            ১. অ্যাপ্লিকেশন টপবার ও প্রধান ন্যাভিগেশন বার (Software Topbar Live Mockup):
          </div>

          <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm font-bold text-lg overflow-hidden shrink-0"
                  style={{ backgroundColor: safePrimary }}
                >
                  {safeLogoUrl && !logoBroken ? (
                    <img
                      src={safeLogoUrl}
                      alt="Logo"
                      className="w-full h-full object-cover"
                      onError={() => setLogoBroken(true)}
                    />
                  ) : (
                    nameBn.charAt(0) || 'ছ'
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                      {nameBn || 'প্রতিষ্ঠানের নাম'}
                    </h4>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-2xs"
                      style={{ backgroundColor: safePrimary }}
                    >
                      সেশন {currentSession || '২০২৬'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {code || 'CODE-3570'} • {type} • {category.replace('_', ' ').toUpperCase()}
                  </p>
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-2">
                <span className="px-3 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                  অধ্যক্ষ: {principalName}
                </span>
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-white shadow-xs"
                  style={{ backgroundColor: safePrimary }}
                >
                  ভর্তি কার্যক্রম চালু
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sub-view 2: ID Card Preview (Live Synced with Selected Template) */}
      {previewSubTab === 'id_card' && (
        <div className="space-y-4">
          <div className="text-xs text-slate-500 font-medium">
            ২. ডিজিটাল স্টুডেন্ট আইডি কার্ড (নির্বাচিত রঙিন টেম্পলেট অনুযায়ী লাইভ প্রিভিউ):
          </div>

          <div className="overflow-x-auto py-2">
            <IdCardTemplates
              documentType="Student ID Card"
              data={{
                name_bn: students?.[0]?.name_bn || 'শিক্ষার্থী',
                name_en: students?.[0]?.name_en || 'Student',
                student_id:
                  students?.[0]?.student_id ||
                  `${(code || institution.code || 'INST').split('-')[0]}-STD-${currentSession || '2026'}-001`,
                roll_no: students?.[0]?.roll_no || '০১',
                class_name:
                  classes?.find((c) => c.id === students?.[0]?.class_id)?.name_bn ||
                  classes?.[0]?.name_bn ||
                  '১ম শ্রেণি',
                blood_group: students?.[0]?.blood_group || 'O+',
                photo_url: safeStudentPhoto,
              }}
              institution={{
                ...institution,
                name_bn: nameBn || institution.name_bn,
                name_en: nameEn || institution.name_en,
                address_bn: addressBn || institution.address_bn,
                phone: phone || institution.phone,
                email: email || institution.email,
                website: website || institution.website,
                logo_url: safeLogoUrl,
                signature_url: safeSignatureUrl,
                current_session: currentSession || institution.current_session,
                theme_color: safePrimary,
                theme_color_primary: safePrimary,
                primary_brand_color: safePrimary,
                secondary_color: secondaryColor || institution.secondary_color,
                accent_color: accentColor || institution.accent_color,
                id_card_template: idCardTemplate || institution.id_card_template,
                id_card_use_brand_colors: idCardUseBrandColors ?? institution.id_card_use_brand_colors,
              }}
              isMadrasa={isMadrasa}
              qrDataUrl=""
              validPhotoUrl={!studentPhotoBroken ? safeStudentPhoto : ''}
              resolvedControllerSig=""
              onPhotoError={() => setStudentPhotoBroken(true)}
              templateOverride={idCardTemplate}
              useBrandColorsOverride={idCardUseBrandColors}
              primaryColorOverride={safePrimary}
              secondaryColorOverride={secondaryColor}
              accentColorOverride={accentColor}
            />
          </div>
        </div>
      )}

      {/* Sub-view 3: Transcript & Certificate Header */}
      {previewSubTab === 'transcript' && (
        <div className="space-y-4">
          <div className="text-xs text-slate-500 font-medium">
            ৩. অফিসিয়াল মার্কশীট ও প্রশংসাপত্র হেডার (Academic Certificate Header Live Preview):
          </div>

          <div className="border border-slate-300 rounded-xl p-6 bg-white max-w-2xl mx-auto space-y-4 text-slate-900 text-center">
            <div
              className="pb-3 border-b-2 flex flex-col items-center"
              style={{ borderColor: safePrimary }}
            >
              {safeLogoUrl && !logoBroken && (
                <img
                  src={safeLogoUrl}
                  alt="Logo"
                  className="w-14 h-14 object-contain mb-2"
                  onError={() => setLogoBroken(true)}
                />
              )}
              <h2 className="text-xl font-bold " style={{ color: safePrimary }}>
                {nameBn || 'প্রতিষ্ঠানের নাম'}
              </h2>
              <p className="text-xs text-slate-600 font-sans">{nameEn}</p>
              <p className="text-xs text-slate-500">
                {addressBn} | কোড: {code} | সেশন: {currentSession}
              </p>
              <div
                className="inline-block mt-2 px-3 py-1 text-white text-xs font-bold rounded-full shadow-2xs"
                style={{ backgroundColor: safePrimary }}
              >
                {previewExamTitle} {currentSession} - একাডেমিক ট্রান্সক্রিপ্ট ও নম্বরপত্র
              </div>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-left text-xs space-y-2">
              <div className="flex justify-between">
                <span>
                  শিক্ষার্থী: <strong>{students?.[0]?.name_bn || 'শিক্ষার্থী'}</strong>
                </span>
                <span>
                  রোল: <strong>{students?.[0]?.roll_no || '০১'}</strong>
                </span>
                <span>
                  শ্রেণি: <strong>{classes?.[0]?.name_bn || '১ম শ্রেণি'}</strong>
                </span>
              </div>
              <div className="flex justify-between border-t pt-2 text-slate-600 text-[11px]">
                <span>
                  জিপিএ: <strong className="text-emerald-700">৫.০০ (A+)</strong>
                </span>
                <span>
                  মেধাস্থান: <strong>১ম</strong>
                </span>
                <span>
                  ফলাফল: <strong className="text-emerald-700">উত্তীর্ণ</strong>
                </span>
              </div>
            </div>

            <div className="pt-6 flex justify-between items-end text-xs">
              <div className="text-center">
                <div className="w-24 border-b border-slate-500 mb-1"></div>
                <p className="text-[10px] text-slate-500">শ্রেণি শিক্ষক</p>
              </div>
              <div className="text-center">
                {safeSealUrl && !sealBroken ? (
                  <img
                    src={safeSealUrl}
                    alt="Seal"
                    className="w-12 h-12 object-contain mx-auto mb-1 opacity-70"
                    onError={() => setSealBroken(true)}
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full border border-dashed border-slate-300 mx-auto flex items-center justify-center text-[9px] text-slate-400">
                    অফিসিয়াল সিল
                  </div>
                )}
              </div>
              <div className="text-center">
                {safeSignatureUrl && !sigBroken ? (
                  <img
                    src={safeSignatureUrl}
                    alt="Sig"
                    className="h-5 max-w-20 object-contain mx-auto mb-1"
                    onError={() => setSigBroken(true)}
                  />
                ) : (
                  <div className="w-28 border-b border-slate-700 mb-1"></div>
                )}
                <p className="font-bold text-[11px]">{principalName}</p>
                <p className="text-[9px] text-slate-500">
                  {principalDesignation || (isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক')}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sub-view 4: Website Hero Banner */}
      {previewSubTab === 'website' && (
        <div className="space-y-4">
          <div className="text-xs text-slate-500 font-medium">
            ৪. পাবলিক ওয়েবসাইট হিরো ব্যানার ও অধ্যক্ষের বাণী (Public Website Banner Preview):
          </div>

          <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-md">
            {/* Hero Top */}
            <div
              className="p-8 text-white text-center relative overflow-hidden"
              style={{ backgroundColor: safePrimary }}
            >
              <div className="max-w-xl mx-auto space-y-3">
                {safeLogoUrl && !logoBroken && (
                  <img
                    src={safeLogoUrl}
                    alt="Logo"
                    className="w-16 h-16 object-contain mx-auto drop-shadow-md"
                    onError={() => setLogoBroken(true)}
                  />
                )}
                <h2 className="text-2xl font-bold ">{nameBn || 'প্রতিষ্ঠানের নাম'}</h2>
                <p className="text-xs text-white/90 font-sans">{nameEn}</p>
                <p className="text-xs text-white/80">
                  {addressBn} • ফোন: {phone}
                </p>
                <div className="pt-2 flex justify-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-white/20 text-white text-xs font-bold backdrop-blur-xs">
                    সেশন {currentSession} ভর্তি চলছে
                  </span>
                </div>
              </div>
            </div>

            {/* Principal Speech Preview */}
            <div className="p-6 bg-slate-50 dark:bg-slate-900 flex flex-col sm:flex-row items-center gap-4 text-xs">
              <div className="w-20 h-24 rounded-xl overflow-hidden shrink-0 border border-slate-200 shadow-xs">
                {safePrincipalPhoto && !photoBroken ? (
                  <img
                    src={safePrincipalPhoto}
                    alt={principalName}
                    className="w-full h-full object-cover"
                    onError={() => setPhotoBroken(true)}
                  />
                ) : (
                  <User className="w-full h-full p-4 bg-slate-200 text-slate-400" />
                )}
              </div>
              <div className="flex-1 space-y-1 text-slate-700 dark:text-slate-300">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">{principalName}</h4>
                <p className="text-xs font-semibold" style={{ color: safePrimary }}>
                  {principalDesignation || (isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক')}
                </p>
                <p className="text-slate-600 dark:text-slate-400 italic line-clamp-3 leading-relaxed">
                  "{principalSpeech || 'স্বাগতম আমাদের প্রতিষ্ঠানের পক্ষ থেকে...'}"
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
