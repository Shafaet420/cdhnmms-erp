import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useERP } from '../../../context/ERPContext';
import { useAcademic } from '../../../context/AcademicContext';
import {
  IdCardTemplateId,
  Institution,
  InstitutionCategory,
  PaymentGatewayConfig,
  SMSGatewayConfig,
} from '../../../types';
import { type BrandingAssetType } from '../../../utils/fileCompression';
import { invalidateSettingsBundleCache } from '../../../utils/safeStorage';
import { isSafeHexColor } from '../../../utils/urlSanitizer';
import {
  DEMOTED_PRINCIPAL_DESIGNATION,
  findExistingPrincipalInTenant,
  findLinkedPrincipalTeacher,
  isHeadTeacherDesignation,
} from '../../../utils/principalSyncHelpers';
import { getLocalIsoDate, hasDeleteAuthority } from '../../../utils/deletePermissions';
import { ColorPreset } from './colorPresets';
import { VALID_ID_CARD_TEMPLATES } from '../../common/document-renderer/idCardTemplateCatalog';
import {
  SettingsTabId,
  MADRASA_CATEGORIES,
  ASSET_FIELD_MAP,
  formatDataUrlKb,
  sanitizeAssetUrl,
  uploadBrandingAssetToServer,
} from './settingsBrandingSaveHelpers';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d০-৯\s\-()]{6,22}$/;
const YEAR_RE = /^[\d০-৯]{4}$/;
const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const isSafeWebsiteValue = (raw: string): boolean => {
  const val = raw.trim();
  if (!val) return true;
  if (/^(javascript|vbscript|data):/i.test(val)) return false;
  if (/^https?:\/\//i.test(val)) {
    try {
      const parsed = new URL(val);
      return Boolean(parsed.hostname && parsed.hostname.includes('.'));
    } catch {
      return false;
    }
  }
  // Allow plain domain like www.madrasa.edu.bd
  return /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(val);
};

export const useSettingsBrandingState = () => {
  const {
    institution,
    currentUserRole,
    currentUserRoles = [],
    currentUserDetails,
    isSuperAdminUser,
    updateInstitutionConfig,
    applyServerInstitutionUpdate,
    websiteConfig,
    updateWebsiteConfig,
    updatePaymentGateway,
    updateSMSGateway,
    showToast,
    getPublicLink,
    copyPublicLink,
    setCurrentView,
  } = useERP();
  const isSuperAdmin = currentUserRole === 'super_admin' || Boolean(isSuperAdminUser);
  const canManagePrincipalRole = hasDeleteAuthority({
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    activeInstitutionId: institution.id || 'inst-001',
  });
  const {
    teachers,
    addTeacher,
    updateTeacher,
    syncExamsForSemesterMode,
  } = useAcademic();

  const [activeTab, setActiveTab] = useState<SettingsTabId>('profile');

  const [nameBn, setNameBnRaw] = useState(institution.name_bn ?? '');
  const [nameEn, setNameEnRaw] = useState(institution.name_en ?? '');
  const [nameAr, setNameArRaw] = useState(institution.name_ar ?? '');
  const [code, setCodeRaw] = useState(institution.code ?? '');
  const [eiinOrRegNo, setEiinOrRegNoRaw] = useState(institution.eiin_or_reg_no ?? '');
  const [category, setCategoryRaw] = useState<InstitutionCategory>(institution.category || 'madrasa_nurani');
  const isMadrasa = !category || MADRASA_CATEGORIES.includes(category);
  const [type, setTypeRaw] = useState<'Boys' | 'Girls' | 'Co-education' | 'Combined'>(institution.type || 'Combined');
  const [establishedYear, setEstablishedYearRaw] = useState(institution.established_year ?? '');
  const [addressBn, setAddressBnRaw] = useState(institution.address_bn ?? '');
  const [addressEn, setAddressEnRaw] = useState(institution.address_en ?? '');
  const [phone, setPhoneRaw] = useState(institution.phone ?? '');
  const [email, setEmailRaw] = useState(institution.email ?? '');
  const [website, setWebsiteRaw] = useState(institution.website ?? '');
  const [footerText, setFooterTextRaw] = useState(institution.footer_text ?? '');

  const [logoUrl, setLogoUrlRaw] = useState(institution.logo_url ?? '');
  const [sealUrl, setSealUrlRaw] = useState(institution.seal_url ?? '');
  const [signatureUrl, setSignatureUrlRaw] = useState(institution.signature_url ?? '');

  const [principalTeacherId, setPrincipalTeacherIdRaw] = useState(institution.principal_teacher_id ?? '');
  const [principalName, setPrincipalNameRaw] = useState(institution.principal_name ?? '');
  const [principalDesignation, setPrincipalDesignationRaw] = useState(institution.principal_designation ?? '');
  const [principalPhoto, setPrincipalPhotoRaw] = useState(institution.principal_photo ?? '');
  const [principalSpeech, setPrincipalSpeechRaw] = useState(institution.principal_speech ?? '');
  const [isCreatingPrincipalProfile, setIsCreatingPrincipalProfile] = useState(false);

  const [currentSession, setCurrentSessionRaw] = useState(institution.current_session ?? '');
  const [hijriSession, setHijriSessionRaw] = useState(institution.hijri_session ?? '');
  const [semesterMode, setSemesterModeRaw] = useState<'2-semester' | '3-semester' | '4-semester'>(
    institution.semester_mode || '2-semester'
  );

  const [primaryColor, setPrimaryColorRaw] = useState(
    institution.theme_color_primary || institution.primary_brand_color || institution.theme_color || '#047857'
  );
  const [secondaryColor, setSecondaryColorRaw] = useState(institution.secondary_color || '#0f172a');
  const [accentColor, setAccentColorRaw] = useState(institution.accent_color || '#d97706');
  const [brandTypography, setBrandTypographyRaw] = useState(institution.brand_typography || 'bangla');
  const [idCardTemplate, setIdCardTemplateRaw] = useState<IdCardTemplateId>(
    institution.id_card_template || 'emerald_arch'
  );
  const [teacherIdCardTemplate, setTeacherIdCardTemplateRaw] = useState<IdCardTemplateId>(
    institution.teacher_id_card_template || institution.id_card_template || 'golden_crescent'
  );
  const [staffIdCardTemplate, setStaffIdCardTemplateRaw] = useState<IdCardTemplateId>(
    institution.staff_id_card_template ||
      institution.teacher_id_card_template ||
      institution.id_card_template ||
      'solar_ribbon'
  );
  const [idCardUseBrandColors, setIdCardUseBrandColorsRaw] = useState<boolean>(
    Boolean(institution.id_card_use_brand_colors)
  );

  // Lifted gateway drafts so switching tabs preserves edits and main Save flushes them together
  const [editingPaymentDrafts, setEditingPaymentDrafts] = useState<
    Record<string, Partial<PaymentGatewayConfig>>
  >({});
  const [editingSMSDrafts, setEditingSMSDrafts] = useState<
    Record<string, Partial<SMSGatewayConfig>>
  >({});

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState<BrandingAssetType | null>(null);
  const [assetMetaInfo, setAssetMetaInfo] = useState<Record<string, string>>({});
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [dirtyVersion, setDirtyVersion] = useState(0);

  // Track which fields the user has edited locally so partial updates never wipe unsaved edits
  const dirtyFieldsRef = useRef<Set<string>>(new Set());
  const lastTenantIdRef = useRef<string>(institution.id || '');

  const bumpDirty = useCallback(() => setDirtyVersion((v) => v + 1), []);

  const clearValidationError = useCallback((fieldKey: string) => {
    setValidationErrors((prev) => {
      if (!prev[fieldKey]) return prev;
      const next = { ...prev };
      delete next[fieldKey];
      return next;
    });
  }, []);

  const makeTrackedSetter = useCallback(
    <T,>(fieldKey: string, rawSetter: React.Dispatch<React.SetStateAction<T>>) =>
      (value: React.SetStateAction<T>) => {
        dirtyFieldsRef.current.add(fieldKey);
        bumpDirty();
        clearValidationError(fieldKey);
        rawSetter(value);
      },
    [bumpDirty, clearValidationError]
  );

  const setNameBn = useCallback(makeTrackedSetter('name_bn', setNameBnRaw), [makeTrackedSetter]);
  const setNameEn = useCallback(makeTrackedSetter('name_en', setNameEnRaw), [makeTrackedSetter]);
  const setNameAr = useCallback(makeTrackedSetter('name_ar', setNameArRaw), [makeTrackedSetter]);
  const setCode = useCallback(makeTrackedSetter('code', setCodeRaw), [makeTrackedSetter]);
  const setEiinOrRegNo = useCallback(makeTrackedSetter('eiin_or_reg_no', setEiinOrRegNoRaw), [makeTrackedSetter]);
  const setCategory = useCallback(makeTrackedSetter('category', setCategoryRaw), [makeTrackedSetter]);
  const setType = useCallback(makeTrackedSetter('type', setTypeRaw), [makeTrackedSetter]);
  const setEstablishedYear = useCallback(makeTrackedSetter('established_year', setEstablishedYearRaw), [makeTrackedSetter]);
  const setAddressBn = useCallback(makeTrackedSetter('address_bn', setAddressBnRaw), [makeTrackedSetter]);
  const setAddressEn = useCallback(makeTrackedSetter('address_en', setAddressEnRaw), [makeTrackedSetter]);
  const setPhone = useCallback(makeTrackedSetter('phone', setPhoneRaw), [makeTrackedSetter]);
  const setEmail = useCallback(makeTrackedSetter('email', setEmailRaw), [makeTrackedSetter]);
  const setWebsite = useCallback(makeTrackedSetter('website', setWebsiteRaw), [makeTrackedSetter]);
  const setFooterText = useCallback(makeTrackedSetter('footer_text', setFooterTextRaw), [makeTrackedSetter]);
  const setLogoUrl = useCallback(makeTrackedSetter('logo_url', setLogoUrlRaw), [makeTrackedSetter]);
  const setSealUrl = useCallback(makeTrackedSetter('seal_url', setSealUrlRaw), [makeTrackedSetter]);
  const setSignatureUrl = useCallback(makeTrackedSetter('signature_url', setSignatureUrlRaw), [makeTrackedSetter]);
  const setPrincipalTeacherId = useCallback(makeTrackedSetter('principal_teacher_id', setPrincipalTeacherIdRaw), [makeTrackedSetter]);
  const setPrincipalName = useCallback(makeTrackedSetter('principal_name', setPrincipalNameRaw), [makeTrackedSetter]);
  const setPrincipalDesignation = useCallback(makeTrackedSetter('principal_designation', setPrincipalDesignationRaw), [makeTrackedSetter]);
  const setPrincipalPhoto = useCallback(makeTrackedSetter('principal_photo', setPrincipalPhotoRaw), [makeTrackedSetter]);
  const setPrincipalSpeech = useCallback(makeTrackedSetter('principal_speech', setPrincipalSpeechRaw), [makeTrackedSetter]);
  const setCurrentSession = useCallback(makeTrackedSetter('current_session', setCurrentSessionRaw), [makeTrackedSetter]);
  const setHijriSession = useCallback(makeTrackedSetter('hijri_session', setHijriSessionRaw), [makeTrackedSetter]);
  const setSemesterMode = useCallback(makeTrackedSetter('semester_mode', setSemesterModeRaw), [makeTrackedSetter]);
  const setPrimaryColor = useCallback(makeTrackedSetter('primary_color', setPrimaryColorRaw), [makeTrackedSetter]);
  const setSecondaryColor = useCallback(makeTrackedSetter('secondary_color', setSecondaryColorRaw), [makeTrackedSetter]);
  const setAccentColor = useCallback(makeTrackedSetter('accent_color', setAccentColorRaw), [makeTrackedSetter]);
  const setBrandTypography = useCallback(makeTrackedSetter('brand_typography', setBrandTypographyRaw), [makeTrackedSetter]);
  const setIdCardTemplate = useCallback(makeTrackedSetter('id_card_template', setIdCardTemplateRaw), [makeTrackedSetter]);
  const setTeacherIdCardTemplate = useCallback(
    makeTrackedSetter('teacher_id_card_template', setTeacherIdCardTemplateRaw),
    [makeTrackedSetter]
  );
  const setStaffIdCardTemplate = useCallback(
    makeTrackedSetter('staff_id_card_template', setStaffIdCardTemplateRaw),
    [makeTrackedSetter]
  );
  const setIdCardUseBrandColors = useCallback(
    makeTrackedSetter('id_card_use_brand_colors', setIdCardUseBrandColorsRaw),
    [makeTrackedSetter]
  );

  const gatewayDraftCount = useMemo(() => {
    const payCount = Object.values(editingPaymentDrafts).filter(
      (draft) => draft && Object.keys(draft).length > 0
    ).length;
    const smsCount = Object.values(editingSMSDrafts).filter(
      (draft) => draft && Object.keys(draft).length > 0
    ).length;
    return payCount + smsCount;
  }, [editingPaymentDrafts, editingSMSDrafts]);

  const dirtyCount = useMemo(
    () => dirtyFieldsRef.current.size + gatewayDraftCount,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dirtyVersion, gatewayDraftCount]
  );
  const hasUnsavedChanges = dirtyCount > 0;

  useEffect(() => {
    const nextInstId = institution.id || '';
    const switchedTenant = lastTenantIdRef.current !== nextInstId;
    if (switchedTenant) {
      lastTenantIdRef.current = nextInstId;
      dirtyFieldsRef.current.clear();
      setEditingPaymentDrafts({});
      setEditingSMSDrafts({});
      setAssetMetaInfo({});
      setValidationErrors({});
      setDirtyVersion((v) => v + 1);
    }

    const dirty = dirtyFieldsRef.current;
    const shouldSync = (field: string) => switchedTenant || !dirty.has(field);

    if (shouldSync('name_bn')) setNameBnRaw(institution.name_bn ?? '');
    if (shouldSync('name_en')) setNameEnRaw(institution.name_en ?? '');
    if (shouldSync('name_ar')) setNameArRaw(institution.name_ar ?? '');
    if (shouldSync('code')) setCodeRaw(institution.code ?? '');
    if (shouldSync('eiin_or_reg_no')) setEiinOrRegNoRaw(institution.eiin_or_reg_no ?? '');
    if (shouldSync('category')) setCategoryRaw(institution.category || 'madrasa_nurani');
    if (shouldSync('type')) setTypeRaw(institution.type || 'Combined');
    if (shouldSync('established_year')) setEstablishedYearRaw(institution.established_year ?? '');
    if (shouldSync('address_bn')) setAddressBnRaw(institution.address_bn ?? '');
    if (shouldSync('address_en')) setAddressEnRaw(institution.address_en ?? '');
    if (shouldSync('phone')) setPhoneRaw(institution.phone ?? '');
    if (shouldSync('email')) setEmailRaw(institution.email ?? '');
    if (shouldSync('website')) setWebsiteRaw(institution.website ?? '');
    if (shouldSync('footer_text')) setFooterTextRaw(institution.footer_text ?? '');
    if (shouldSync('logo_url')) setLogoUrlRaw(institution.logo_url ?? '');
    if (shouldSync('seal_url')) setSealUrlRaw(institution.seal_url ?? '');
    if (shouldSync('signature_url')) setSignatureUrlRaw(institution.signature_url ?? '');
    if (shouldSync('principal_teacher_id')) setPrincipalTeacherIdRaw(institution.principal_teacher_id ?? '');
    if (shouldSync('principal_name')) setPrincipalNameRaw(institution.principal_name ?? '');
    if (shouldSync('principal_designation')) setPrincipalDesignationRaw(institution.principal_designation ?? '');
    if (shouldSync('principal_photo')) setPrincipalPhotoRaw(institution.principal_photo ?? '');
    if (shouldSync('principal_speech')) setPrincipalSpeechRaw(institution.principal_speech ?? '');
    if (shouldSync('current_session')) setCurrentSessionRaw(institution.current_session ?? '');
    if (shouldSync('hijri_session')) setHijriSessionRaw(institution.hijri_session ?? '');
    if (shouldSync('semester_mode')) setSemesterModeRaw((institution.semester_mode as any) || '2-semester');
    if (shouldSync('primary_color')) {
      setPrimaryColorRaw(
        institution.theme_color_primary || institution.primary_brand_color || institution.theme_color || '#047857'
      );
    }
    if (shouldSync('secondary_color')) setSecondaryColorRaw(institution.secondary_color || '#0f172a');
    if (shouldSync('accent_color')) setAccentColorRaw(institution.accent_color || '#d97706');
    if (shouldSync('brand_typography')) setBrandTypographyRaw(institution.brand_typography || 'bangla');
    if (shouldSync('id_card_template')) {
      setIdCardTemplateRaw(institution.id_card_template || 'emerald_arch');
    }
    if (shouldSync('teacher_id_card_template')) {
      setTeacherIdCardTemplateRaw(
        institution.teacher_id_card_template || institution.id_card_template || 'golden_crescent'
      );
    }
    if (shouldSync('staff_id_card_template')) {
      setStaffIdCardTemplateRaw(
        institution.staff_id_card_template ||
          institution.teacher_id_card_template ||
          institution.id_card_template ||
          'solar_ribbon'
      );
    }
    if (shouldSync('id_card_use_brand_colors')) {
      setIdCardUseBrandColorsRaw(Boolean(institution.id_card_use_brand_colors));
    }
  }, [institution]);

  const markFieldsClean = useCallback(
    (fields: string[]) => {
      let changed = false;
      fields.forEach((f) => {
        if (dirtyFieldsRef.current.delete(f)) changed = true;
      });
      if (changed) bumpDirty();
    },
    [bumpDirty]
  );

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: BrandingAssetType) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    setUploadingAsset(target);
    try {
      const targetInstId = institution.id || 'inst-001';
      const result = await uploadBrandingAssetToServer(file, target, targetInstId);
      if (!result.ok || !result.finalUrl) {
        showToast(result.error || 'সার্ভারে ছবিটি সংরক্ষণ করা যায়নি।', 'error');
        return;
      }

      const finalUrl = result.finalUrl;
      const assetField = String(ASSET_FIELD_MAP[target]);
      if (target === 'logo') setLogoUrlRaw(finalUrl);
      if (target === 'photo') setPrincipalPhotoRaw(finalUrl);
      if (target === 'seal') setSealUrlRaw(finalUrl);
      if (target === 'sig') setSignatureUrlRaw(finalUrl);
      markFieldsClean([assetField]);

      if (result.serverInstitution && applyServerInstitutionUpdate) {
        applyServerInstitutionUpdate(result.serverInstitution);
        invalidateSettingsBundleCache(targetInstId);
      } else {
        await updateInstitutionConfig({
          [ASSET_FIELD_MAP[target]]: finalUrl,
          ...(result.updatedAt ? { updated_at: result.updatedAt } : {}),
        } as any);
      }
      setAssetMetaInfo((prev) => ({
        ...prev,
        [target]: `${result.kbFormatted} (${result.width}×${result.height}px • সার্ভার স্টোরেজ ও ডাটাবেসে সংরক্ষিত)`,
      }));
      showToast(
        `ছবি অটো-রিসাইজ (${result.kbFormatted}) করে সরাসরি সার্ভার স্টোরেজ ও ডাটাবেসে সংরক্ষণ করা হয়েছে!`,
        'success'
      );
    } catch (err: any) {
      showToast(
        err?.message || 'ছবি প্রসেস করতে সমস্যা হয়েছে। অনুগ্রহ করে বৈধ JPG, PNG বা WebP ছবি দিন।',
        'error'
      );
    } finally {
      setUploadingAsset(null);
    }
  };

  const handleClearAsset = async (target: BrandingAssetType) => {
    const assetField = String(ASSET_FIELD_MAP[target]);
    const prevUrl =
      target === 'logo'
        ? logoUrl
        : target === 'photo'
        ? principalPhoto
        : target === 'seal'
        ? sealUrl
        : signatureUrl;
    const prevMeta = assetMetaInfo[target];

    const saved = await updateInstitutionConfig({ [ASSET_FIELD_MAP[target]]: '' });
    if (!saved) {
      showToast('সার্ভার ডাটাবেস থেকে ছবিটি মুছে ফেলা যায়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।', 'error');
      return;
    }

    if (target === 'logo') setLogoUrlRaw('');
    if (target === 'photo') setPrincipalPhotoRaw('');
    if (target === 'seal') setSealUrlRaw('');
    if (target === 'sig') setSignatureUrlRaw('');
    markFieldsClean([assetField]);
    if (prevUrl || prevMeta) {
      setAssetMetaInfo((prev) => {
        const next = { ...prev };
        delete next[target];
        return next;
      });
    }
    showToast('ছবি সার্ভার ডাটাবেস থেকে মুছে ফেলা হয়েছে।', 'info');
  };

  const handleApplyPresetTheme = (preset: ColorPreset) => {
    setPrimaryColor(preset.hex);
    setSecondaryColor(preset.secondary);
    setAccentColor(preset.accent);
    showToast(`"${preset.name}" থিম প্যালেট নির্বাচন করা হয়েছে।`, 'info');
  };

  const tenantIdForPrincipal = institution.id || 'inst-001';
  const linkedPrincipalTeacher = findLinkedPrincipalTeacher(
    teachers,
    { principal_teacher_id: principalTeacherId, principal_name: principalName },
    tenantIdForPrincipal
  );
  const appPrincipalTeacher = findExistingPrincipalInTenant(teachers, tenantIdForPrincipal);

  /**
   * Ensure only one teacher in the tenant holds the active `principal` role when a new principal is linked/created.
   */
  const reconcileSinglePrincipal = useCallback(
    (promotedTeacherId: string) => {
      if (!promotedTeacherId || !canManagePrincipalRole) return;
      teachers.forEach((t) => {
        if (
          t.institution_id === tenantIdForPrincipal &&
          t.id !== promotedTeacherId &&
          (t.role === 'principal' ||
            (Array.isArray(t.roles) && t.roles.includes('principal')) ||
            isHeadTeacherDesignation(t.designation))
        ) {
          const cleanedRoles = (Array.isArray(t.roles) ? t.roles : ['teacher']).filter(
            (r) => r !== 'principal'
          );
          if (cleanedRoles.length === 0) cleanedRoles.push('teacher');
          const nextDesignation = isHeadTeacherDesignation(t.designation)
            ? DEMOTED_PRINCIPAL_DESIGNATION
            : t.designation;
          updateTeacher(t.id, {
            role: cleanedRoles[0] as any,
            roles: cleanedRoles as any,
            designation: nextDesignation,
          });
        }
      });
    },
    [teachers, tenantIdForPrincipal, updateTeacher, canManagePrincipalRole]
  );

  const handleSelectPrincipalTeacher = (teacherId: string) => {
    if (!canManagePrincipalRole) {
      showToast('প্রধান শিক্ষক রোল নির্ধারণের অনুমতি শুধুমাত্র সুপার অ্যাডমিন, প্রতিষ্ঠান অ্যাডমিন ও অধ্যক্ষের রয়েছে।', 'error');
      return;
    }
    if (!teacherId) {
      setPrincipalTeacherId('');
      return;
    }
    const chosen = teachers.find((t) => t.id === teacherId || t.teacher_id === teacherId);
    if (!chosen) return;
    setPrincipalTeacherId(chosen.id);
    setPrincipalName(chosen.name_bn || chosen.name_en || '');
    const nextDesig =
      chosen.designation ||
      principalDesignation ||
      (isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'প্রধান শিক্ষক / অধ্যক্ষ');
    setPrincipalDesignation(nextDesig);
    if (chosen.photo_url) {
      setPrincipalPhoto(chosen.photo_url);
    }
    showToast(
      `অ্যাপের শিক্ষক "${chosen.name_bn}"-কে প্রধান শিক্ষক হিসেবে নির্বাচন করা হয়েছে। স্থায়ী করতে "সেটিংস পরিবর্তন সংরক্ষণ করুন" বাটনে ক্লিক করুন।`,
      'info'
    );
  };

  const handleUseExistingAppPrincipal = async () => {
    if (!appPrincipalTeacher) return;
    const nextName = appPrincipalTeacher.name_bn || appPrincipalTeacher.name_en || '';
    const nextDesig =
      appPrincipalTeacher.designation ||
      principalDesignation ||
      (isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'প্রধান শিক্ষক / অধ্যক্ষ');
    const nextPhoto = appPrincipalTeacher.photo_url || principalPhoto || '';

    setPrincipalTeacherIdRaw(appPrincipalTeacher.id);
    setPrincipalNameRaw(nextName);
    setPrincipalDesignationRaw(nextDesig);
    if (nextPhoto) setPrincipalPhotoRaw(nextPhoto);
    markFieldsClean(['principal_teacher_id', 'principal_name', 'principal_designation', 'principal_photo']);

    const saved = await updateInstitutionConfig({
      principal_teacher_id: appPrincipalTeacher.id,
      principal_name: nextName,
      principal_designation: nextDesig,
      ...(nextPhoto ? { principal_photo: nextPhoto } : {}),
    });
    if (saved) {
      invalidateSettingsBundleCache(tenantIdForPrincipal);
      showToast(
        `ওয়েবসাইট ও সেটিংস সফলভাবে অ্যাপের প্রধান শিক্ষক "${nextName}"-এর প্রোফাইলের সাথে যুক্ত করা হয়েছে।`,
        'success'
      );
    }
  };

  const handleCreateAndLinkPrincipalProfile = async (extra?: {
    name_en?: string;
    mobile?: string;
    email?: string;
  }) => {
    if (!canManagePrincipalRole) {
      showToast('প্রধান শিক্ষক প্রোফাইল ও রোল তৈরির অনুমতি শুধুমাত্র প্রধান অ্যাডমিনের রয়েছে।', 'error');
      return;
    }
    const cleanName = principalName.trim();
    if (!cleanName) {
      showToast('প্রোফাইল তৈরি করার আগে প্রধান শিক্ষকের বাংলা নাম লিখুন।', 'error');
      return;
    }
    const cleanMobile = (extra?.mobile ?? '').trim();
    if (cleanMobile && !PHONE_RE.test(cleanMobile)) {
      showToast('প্রধান শিক্ষকের সঠিক মোবাইল নম্বর দিন।', 'error');
      return;
    }
    const cleanEmail = (extra?.email ?? '').trim();
    if (cleanEmail && !EMAIL_RE.test(cleanEmail)) {
      showToast('প্রধান শিক্ষকের সঠিক ইমেইল ঠিকানা দিন।', 'error');
      return;
    }
    setIsCreatingPrincipalProfile(true);
    try {
      const safePhoto = await sanitizeAssetUrl(principalPhoto, 'photo');
      const finalDesignation =
        principalDesignation.trim() || (isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'প্রধান শিক্ষক / অধ্যক্ষ');
      const created = await addTeacher({
        institution_id: tenantIdForPrincipal,
        name_bn: cleanName,
        name_en: extra?.name_en?.trim() || cleanName,
        designation: finalDesignation,
        department: isMadrasa ? 'প্রশাসন ও কিতাব' : 'প্রশাসন',
        qualification: isMadrasa ? 'দাওরায়ে হাদিস / কামিল' : 'স্নাতকোত্তর ও বি.এড',
        experience_years: 10,
        joining_date: getLocalIsoDate(),
        salary_amount: 35000,
        mobile: cleanMobile || phone.trim() || institution.phone || '01700000000',
        email: cleanEmail || email.trim() || institution.email || '',
        gender: 'Male',
        status: 'active',
        role: 'principal',
        roles: ['principal', 'teacher', 'exam_controller', 'admission_officer'],
        permissions: [
          'students_manage',
          'admissions_manage',
          'attendance_mark',
          'marks_entry',
          'result_publish',
          'fees_view',
          'documents_issue',
          'sms_send',
        ],
        photo_url: safePhoto || '',
        assigned_classes: [],
        assigned_subjects: [],
      });
      if (!created) return;

      reconcileSinglePrincipal(created.id);
      setPrincipalTeacherIdRaw(created.id);
      markFieldsClean(['principal_teacher_id', 'principal_name', 'principal_designation', 'principal_photo']);

      await updateInstitutionConfig({
        principal_teacher_id: created.id,
        principal_name: cleanName,
        principal_designation: finalDesignation,
        ...(safePhoto ? { principal_photo: safePhoto } : {}),
      });
      invalidateSettingsBundleCache(tenantIdForPrincipal);
      showToast(
        `"${cleanName}"-এর সম্পূর্ণ প্রোফাইল (${created.teacher_id}) অ্যাপের শিক্ষক তালিকায় তৈরি ও ওয়েবসাইটের সাথে যুক্ত হয়েছে!`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'প্রধান শিক্ষকের প্রোফাইল তৈরি করতে ত্রুটি হয়েছে।', 'error');
    } finally {
      setIsCreatingPrincipalProfile(false);
    }
  };

  const validateDirtyFields = (): { ok: boolean; errors: Record<string, string>; focusTab?: SettingsTabId } => {
    const errors: Record<string, string> = {};
    let focusTab: SettingsTabId | undefined;

    if (!nameBn.trim()) {
      errors.name_bn = 'প্রতিষ্ঠানের বাংলা নাম খালি রাখা যাবে না।';
      focusTab = focusTab || 'profile';
    }
    if (dirtyFieldsRef.current.has('code') && !code.trim()) {
      errors.code = 'প্রতিষ্ঠান কোড খালি রাখা যাবে না।';
      focusTab = focusTab || 'profile';
    }
    if ((dirtyFieldsRef.current.has('address_bn') || activeTab === 'profile') && !addressBn.trim()) {
      errors.address_bn = 'প্রতিষ্ঠানের পূর্ণ ঠিকানা (বাংলায়) খালি রাখা যাবে না।';
      focusTab = focusTab || 'profile';
    }
    if (establishedYear.trim() && !YEAR_RE.test(establishedYear.trim())) {
      errors.established_year = 'স্থাপিত সাল অবশ্যই ৪ অঙ্কের হতে হবে (যেমন: ১৯৯৫ বা 1995)।';
      focusTab = focusTab || 'profile';
    }
    if ((dirtyFieldsRef.current.has('phone') || activeTab === 'profile') && !phone.trim()) {
      errors.phone = 'অফিসিয়াল মোবাইল / হটলাইন নম্বর খালি রাখা যাবে না।';
      focusTab = focusTab || 'profile';
    } else if (phone.trim() && !PHONE_RE.test(phone.trim())) {
      errors.phone = 'সঠিক মোবাইল বা টেলিফোন নম্বর দিন।';
      focusTab = focusTab || 'profile';
    }
    if (email.trim() && !EMAIL_RE.test(email.trim())) {
      errors.email = 'সঠিক ইমেইল ঠিকানা লিখুন (যেমন: info@madrasa.edu.bd)।';
      focusTab = focusTab || 'profile';
    }
    if (website.trim() && !isSafeWebsiteValue(website)) {
      errors.website = 'বৈধ ও নিরাপদ ওয়েবসাইট লিংক দিন (https://...)।';
      focusTab = focusTab || 'profile';
    }
    if ((dirtyFieldsRef.current.has('principal_name') || activeTab === 'principal') && !principalName.trim()) {
      errors.principal_name = 'প্রতিষ্ঠান প্রধানের নাম খালি রাখা যাবে না।';
      focusTab = focusTab || 'principal';
    }
    if (
      (dirtyFieldsRef.current.has('principal_designation') || activeTab === 'principal') &&
      !principalDesignation.trim()
    ) {
      errors.principal_designation = 'প্রতিষ্ঠান প্রধানের পদবী খালি রাখা যাবে না।';
      focusTab = focusTab || 'principal';
    }
    if (!currentSession.trim()) {
      errors.current_session = 'সক্রিয় শিক্ষাবর্ষ (সেশন) খালি রাখা যাবে না।';
      focusTab = focusTab || 'session';
    }
    if (dirtyFieldsRef.current.has('primary_color') && !HEX_RE.test(primaryColor.trim())) {
      errors.primary_color = 'সঠিক হেক্স কালার কোড দিন (যেমন: #047857)।';
      focusTab = focusTab || 'theme';
    }
    if (dirtyFieldsRef.current.has('secondary_color') && !HEX_RE.test(secondaryColor.trim())) {
      errors.secondary_color = 'সঠিক হেক্স কালার কোড দিন (যেমন: #0f172a)।';
      focusTab = focusTab || 'theme';
    }
    if (dirtyFieldsRef.current.has('accent_color') && !HEX_RE.test(accentColor.trim())) {
      errors.accent_color = 'সঠিক হেক্স কালার কোড দিন (যেমন: #d97706)।';
      focusTab = focusTab || 'theme';
    }
    if (dirtyFieldsRef.current.has('id_card_template') && !VALID_ID_CARD_TEMPLATES.has(idCardTemplate)) {
      errors.id_card_template = 'সঠিক শিক্ষার্থী আইডি কার্ড টেম্পলেট নির্বাচন করুন।';
      focusTab = focusTab || 'theme';
    }
    if (
      dirtyFieldsRef.current.has('teacher_id_card_template') &&
      !VALID_ID_CARD_TEMPLATES.has(teacherIdCardTemplate)
    ) {
      errors.teacher_id_card_template = 'সঠিক শিক্ষক আইডি কার্ড টেম্পলেট নির্বাচন করুন।';
      focusTab = focusTab || 'theme';
    }
    if (
      dirtyFieldsRef.current.has('staff_id_card_template') &&
      !VALID_ID_CARD_TEMPLATES.has(staffIdCardTemplate)
    ) {
      errors.staff_id_card_template = 'সঠিক কর্মচারী আইডি কার্ড টেম্পলেট নির্বাচন করুন।';
      focusTab = focusTab || 'theme';
    }

    return { ok: Object.keys(errors).length === 0, errors, focusTab };
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const dirtySet = dirtyFieldsRef.current;
    const hasPaymentDrafts = Object.values(editingPaymentDrafts).some(
      (d) => d && Object.keys(d).length > 0
    );
    const hasSmsDrafts = Object.values(editingSMSDrafts).some(
      (d) => d && Object.keys(d).length > 0
    );
    const hasGatewayDrafts = hasPaymentDrafts || hasSmsDrafts;

    if (dirtySet.size === 0 && !hasGatewayDrafts) {
      showToast('সংরক্ষণের মতো কোনো নতুন পরিবর্তন নেই।', 'info');
      return;
    }

    const validation = validateDirtyFields();
    if (!validation.ok) {
      setValidationErrors(validation.errors);
      const firstErr = Object.values(validation.errors)[0] || 'অনুগ্রহ করে সঠিক তথ্য দিন।';
      if (validation.focusTab && validation.focusTab !== activeTab) {
        setActiveTab(validation.focusTab);
      }
      showToast(firstErr, 'error');
      return;
    }
    setValidationErrors({});
    setIsSaving(true);

    try {
      const targetInstId = institution.id || 'inst-001';
      const nowIso = new Date().toISOString();

      // Only sanitize/recompress asset URLs that were actually modified
      const [safeLogoUrl, safeSealUrl, safeSignatureUrl, safePrincipalPhoto] = await Promise.all([
        dirtySet.has('logo_url') ? sanitizeAssetUrl(logoUrl, 'logo') : Promise.resolve(logoUrl),
        dirtySet.has('seal_url') ? sanitizeAssetUrl(sealUrl, 'seal') : Promise.resolve(sealUrl),
        dirtySet.has('signature_url') ? sanitizeAssetUrl(signatureUrl, 'sig') : Promise.resolve(signatureUrl),
        dirtySet.has('principal_photo') ? sanitizeAssetUrl(principalPhoto, 'photo') : Promise.resolve(principalPhoto),
      ]);

      if (dirtySet.has('logo_url') && safeLogoUrl !== logoUrl) setLogoUrlRaw(safeLogoUrl);
      if (dirtySet.has('seal_url') && safeSealUrl !== sealUrl) setSealUrlRaw(safeSealUrl);
      if (dirtySet.has('signature_url') && safeSignatureUrl !== signatureUrl) setSignatureUrlRaw(safeSignatureUrl);
      if (dirtySet.has('principal_photo') && safePrincipalPhoto !== principalPhoto) {
        setPrincipalPhotoRaw(safePrincipalPhoto);
      }

      const safePrimary = isSafeHexColor(primaryColor, '#047857');
      const safeSecondary = isSafeHexColor(secondaryColor, '#0f172a');
      const safeAccent = isSafeHexColor(accentColor, '#d97706');

      // Build minimal delta payload containing ONLY dirty institution fields
      const deltaData: Partial<Institution> & { updated_at?: string } = {
        id: institution.id,
        updated_at: nowIso,
      };
      if (dirtySet.has('name_bn')) deltaData.name_bn = nameBn.trim();
      if (dirtySet.has('name_en')) deltaData.name_en = nameEn.trim();
      if (dirtySet.has('name_ar')) deltaData.name_ar = nameAr.trim();
      if (dirtySet.has('code')) deltaData.code = code.trim();
      if (dirtySet.has('eiin_or_reg_no')) deltaData.eiin_or_reg_no = eiinOrRegNo.trim();
      if (dirtySet.has('category')) deltaData.category = category;
      if (dirtySet.has('type')) deltaData.type = type;
      if (dirtySet.has('established_year')) deltaData.established_year = establishedYear.trim();
      if (dirtySet.has('address_bn')) deltaData.address_bn = addressBn.trim();
      if (dirtySet.has('address_en')) deltaData.address_en = addressEn.trim();
      if (dirtySet.has('phone')) deltaData.phone = phone.trim();
      if (dirtySet.has('email')) deltaData.email = email.trim();
      if (dirtySet.has('website')) deltaData.website = website.trim();
      if (dirtySet.has('footer_text')) {
        deltaData.footer_text =
          footerText.trim() || `© ${currentSession || new Date().getFullYear()} ${nameBn.trim()}। সর্বস্বত্ব সংরক্ষিত।`;
      }
      if (dirtySet.has('logo_url')) deltaData.logo_url = safeLogoUrl;
      if (dirtySet.has('seal_url')) deltaData.seal_url = safeSealUrl;
      if (dirtySet.has('signature_url')) deltaData.signature_url = safeSignatureUrl;
      if (dirtySet.has('principal_teacher_id')) {
        deltaData.principal_teacher_id = (linkedPrincipalTeacher?.id || principalTeacherId || '').trim();
      }
      if (dirtySet.has('principal_name')) deltaData.principal_name = principalName.trim();
      if (dirtySet.has('principal_designation')) deltaData.principal_designation = principalDesignation.trim();
      if (dirtySet.has('principal_photo')) deltaData.principal_photo = safePrincipalPhoto;
      if (dirtySet.has('principal_speech')) deltaData.principal_speech = principalSpeech.trim();
      if (dirtySet.has('current_session')) deltaData.current_session = currentSession.trim();
      if (dirtySet.has('hijri_session')) deltaData.hijri_session = hijriSession.trim();
      if (dirtySet.has('semester_mode')) deltaData.semester_mode = semesterMode;
      if (dirtySet.has('primary_color')) {
        deltaData.theme_color = safePrimary;
        deltaData.theme_color_primary = safePrimary;
        deltaData.primary_brand_color = safePrimary;
      }
      if (dirtySet.has('secondary_color')) deltaData.secondary_color = safeSecondary;
      if (dirtySet.has('accent_color')) deltaData.accent_color = safeAccent;
      if (dirtySet.has('brand_typography')) deltaData.brand_typography = brandTypography;
      if (dirtySet.has('id_card_template')) deltaData.id_card_template = idCardTemplate;
      if (dirtySet.has('teacher_id_card_template')) {
        deltaData.teacher_id_card_template = teacherIdCardTemplate;
      }
      if (dirtySet.has('staff_id_card_template')) {
        deltaData.staff_id_card_template = staffIdCardTemplate;
      }
      if (dirtySet.has('id_card_use_brand_colors')) {
        deltaData.id_card_use_brand_colors = Boolean(idCardUseBrandColors);
      }

      const shouldSyncSemesterExams =
        (dirtySet.has('semester_mode') && semesterMode !== (institution.semester_mode || '2-semester')) ||
        (dirtySet.has('current_session') &&
          currentSession.trim() !== (institution.current_session || '').trim());

      // Save institution delta only if at least one institution field changed
      let instSaved = true;
      if (dirtySet.size > 0) {
        instSaved = await updateInstitutionConfig(deltaData);
      }

      // Sync principal teacher profile & reconcile single principal role when principal fields changed
      const principalDirty =
        dirtySet.has('principal_teacher_id') ||
        dirtySet.has('principal_name') ||
        dirtySet.has('principal_designation') ||
        dirtySet.has('principal_photo');
      if (principalDirty && canManagePrincipalRole) {
        const explicitlyClearedLink =
          dirtySet.has('principal_teacher_id') && !principalTeacherId.trim();
        const resolvedPrincipalTeacherId = (
          linkedPrincipalTeacher?.id ||
          principalTeacherId ||
          (!explicitlyClearedLink ? appPrincipalTeacher?.id || '' : '')
        ).trim();
        if (resolvedPrincipalTeacherId && teachers.some((t) => t.id === resolvedPrincipalTeacherId)) {
          const chosenTch = teachers.find((t) => t.id === resolvedPrincipalTeacherId);
          if (chosenTch) {
            if (principalTeacherId !== chosenTch.id) setPrincipalTeacherIdRaw(chosenTch.id);
            const nextRoles = Array.isArray(chosenTch.roles) ? [...chosenTch.roles] : ['teacher'];
            if (!nextRoles.includes('principal')) nextRoles.unshift('principal');
            const needsRoleOrFieldUpdate =
              chosenTch.role !== 'principal' ||
              chosenTch.name_bn !== principalName.trim() ||
              (principalDesignation.trim() && chosenTch.designation !== principalDesignation.trim()) ||
              (safePrincipalPhoto && chosenTch.photo_url !== safePrincipalPhoto);
            if (needsRoleOrFieldUpdate) {
              updateTeacher(chosenTch.id, {
                name_bn: principalName.trim() || chosenTch.name_bn,
                designation: principalDesignation.trim() || chosenTch.designation,
                ...(safePrincipalPhoto ? { photo_url: safePrincipalPhoto } : {}),
                role: 'principal',
                roles: nextRoles as any,
              });
            }
            reconcileSinglePrincipal(chosenTch.id);
          }
        }
      }

      if (shouldSyncSemesterExams) {
        syncExamsForSemesterMode(semesterMode, currentSession.trim());
      }

      // Sync website config ONLY when primary_color or principal_speech actually changed
      let websiteOk = true;
      const shouldSyncWebsite =
        Boolean(websiteConfig && updateWebsiteConfig) &&
        (dirtySet.has('primary_color') || dirtySet.has('principal_speech'));
      if (shouldSyncWebsite && websiteConfig && updateWebsiteConfig) {
        const res = await updateWebsiteConfig(
          {
            ...websiteConfig,
            institution_id: targetInstId,
            primary_color: safePrimary,
            principal_message_bn: principalSpeech.trim() || websiteConfig.principal_message_bn,
          },
          { silent: true }
        );
        if (res === false) websiteOk = false;
      }

      // Flush pending gateway drafts once per drafted provider (no duplicate PUT writes)
      let gatewaysOk = true;
      const savedPaymentProviders: string[] = [];
      const savedSmsProviders: string[] = [];
      if (hasGatewayDrafts) {
        for (const [provider, changes] of Object.entries(editingPaymentDrafts)) {
          if (changes && Object.keys(changes).length > 0) {
            const ok = await updatePaymentGateway(provider, changes, targetInstId);
            if (ok === false) {
              gatewaysOk = false;
            } else {
              savedPaymentProviders.push(provider);
            }
          }
        }
        if (isSuperAdmin) {
          for (const [provider, changes] of Object.entries(editingSMSDrafts)) {
            if (changes && Object.keys(changes).length > 0) {
              const ok = await updateSMSGateway(provider, changes, targetInstId);
              if (ok === false) {
                gatewaysOk = false;
              } else {
                savedSmsProviders.push(provider);
              }
            }
          }
        }
      }

      if (savedPaymentProviders.length > 0) {
        setEditingPaymentDrafts((prev) => {
          const next = { ...prev };
          savedPaymentProviders.forEach((p) => delete next[p]);
          return next;
        });
      }
      if (savedSmsProviders.length > 0) {
        setEditingSMSDrafts((prev) => {
          const next = { ...prev };
          savedSmsProviders.forEach((p) => delete next[p]);
          return next;
        });
      }

      invalidateSettingsBundleCache(targetInstId);

      const hasServerFailure = !instSaved || !websiteOk || !gatewaysOk;
      setIsSaving(false);
      if (hasServerFailure) {
        if (instSaved) {
          showToast(
            'ওয়েবসাইট বা গেটওয়ে সেটিংস সংরক্ষণ করা যায়নি। অনুগ্রহ করে তথ্য যাচাই করে আবার চেষ্টা করুন। [কোড: SYNC_ERR]',
            'error'
          );
        }
        return;
      }

      dirtyFieldsRef.current.clear();
      bumpDirty();
      setSaveSuccess(true);
      if (dirtySet.size > 0 || !hasGatewayDrafts) {
        showToast('পরিবর্তিত সকল সেটিংস সরাসরি সার্ভার ডাটাবেসে স্থায়ীভাবে সংরক্ষণ করা হয়েছে!', 'success');
      }
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.warn('Error saving settings to server:', err);
      setIsSaving(false);
      showToast('সেটিংস সার্ভারে সংরক্ষণ করতে নেটওয়ার্ক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', 'error');
    }
  };

  return {
    institution,
    showToast,
    getPublicLink,
    copyPublicLink,
    setCurrentView,
    activeTab,
    setActiveTab,
    nameBn, setNameBn,
    nameEn, setNameEn,
    nameAr, setNameAr,
    code, setCode,
    eiinOrRegNo, setEiinOrRegNo,
    category, setCategory,
    isMadrasa,
    type, setType,
    establishedYear, setEstablishedYear,
    addressBn, setAddressBn,
    addressEn, setAddressEn,
    phone, setPhone,
    email, setEmail,
    website, setWebsite,
    footerText, setFooterText,
    logoUrl, setLogoUrl,
    sealUrl, setSealUrl,
    signatureUrl, setSignatureUrl,
    principalTeacherId, setPrincipalTeacherId,
    principalName, setPrincipalName,
    principalDesignation, setPrincipalDesignation,
    principalPhoto, setPrincipalPhoto,
    principalSpeech, setPrincipalSpeech,
    teachers,
    linkedPrincipalTeacher,
    appPrincipalTeacher,
    canManagePrincipalRole,
    isCreatingPrincipalProfile,
    handleSelectPrincipalTeacher,
    handleUseExistingAppPrincipal,
    handleCreateAndLinkPrincipalProfile,
    currentSession, setCurrentSession,
    hijriSession, setHijriSession,
    semesterMode, setSemesterMode,
    primaryColor, setPrimaryColor,
    secondaryColor, setSecondaryColor,
    accentColor, setAccentColor,
    brandTypography, setBrandTypography,
    idCardTemplate, setIdCardTemplate,
    teacherIdCardTemplate, setTeacherIdCardTemplate,
    staffIdCardTemplate, setStaffIdCardTemplate,
    idCardUseBrandColors, setIdCardUseBrandColors,
    editingPaymentDrafts,
    setEditingPaymentDrafts,
    editingSMSDrafts,
    setEditingSMSDrafts,
    markFieldsClean,
    hasUnsavedChanges,
    dirtyCount,
    validationErrors,
    clearValidationError,
    isSaving,
    saveSuccess,
    uploadingAsset,
    assetMetaInfo,
    formatDataUrlKb,
    handleFileUpload,
    handleClearAsset,
    handleApplyPresetTheme,
    handleSave,
  };
};

