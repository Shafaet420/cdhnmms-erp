import React, { useState, useMemo, useEffect } from 'react';
import { useERP } from '../../../context/ERPContext';
import { useAcademic } from '../../../context/AcademicContext';
import { CMSVideoItem } from '../../../types';
import { isSafeClientUrl, isSafeHexColor } from '../../../utils/urlSanitizer';
import { alignAndSortPublicTeachers } from '../../../utils/principalSyncHelpers';

import heroCampusImg from '../../../assets/images/madrasah_campus_hero_1790856913447.jpg';
import quranStudyImg from '../../../assets/images/quran_study_hall_1790856927643.jpg';
import annualEventImg from '../../../assets/images/madrasah_annual_event_1790856945662.jpg';

import {
  AcademicSubTab,
  ApplyFormState,
  HeroSlideItem,
  LayoutTheme,
  PublicWebsiteTab,
} from './types';

export const usePublicWebsiteState = () => {
  const {
    institution,
    institutions = [],
    switchInstitution,
    currentUserRole,
    currentUserRoles = [],
    currentUserDetails,
    websiteConfig,
    publicStats,
    notices,
    newsEvents,
    galleryAlbums = [],
    videoGallery = [],
    downloads = [],
    addPortalNotification,
    showToast,
    setCurrentView,
    login,
    currentLanguage,
    setCurrentLanguage: setLanguage,
    issueDocument,
    copyPublicLink,
  } = useERP();

  const {
    students,
    teachers,
    staffList,
    classes,
    departments,
    subjects,
    routines,
    admissions,
    submitAdmission,
    exams = [],
    examMarks = [],
    resultSummaries = [],
    studentPerformances = [],
    likeStudentPerformance,
  } = useAcademic();

  // Strict Super Admin verification against authentic authenticated user record
  const isSuperAdmin = Boolean(
    currentUserDetails &&
      ((Array.isArray(currentUserDetails.roles) && currentUserDetails.roles.includes('super_admin')) ||
        currentUserDetails.role === 'super_admin' ||
        (currentUserDetails.type === 'admin' && currentUserDetails.id === 'admin'))
  );

  // Navigation & cross-tab coordination state
  const [activeTab, setActiveTab] = useState<PublicWebsiteTab>('home');
  const [trackingQuery, setTrackingQuery] = useState<string>('');
  const [trackingMobile, setTrackingMobile] = useState<string>('');
  const [academicSubTab, setAcademicSubTab] = useState<AcademicSubTab>('departments');
  const [selectedAcademicDept, setSelectedAcademicDept] = useState<string>('all');
  const [teacherSearchQuery, setTeacherSearchQuery] = useState<string>('');
  const [selectedTeacherDept, setSelectedTeacherDept] = useState<string>('all');

  // Shared modal states
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [submittedAdmissionApp, setSubmittedAdmissionApp] = useState<any>(null);
  const [showAdmissionDocModal, setShowAdmissionDocModal] = useState<boolean>(false);
  const [selectedPublicNotice, setSelectedPublicNotice] = useState<any>(null);
  const [selectedTeacherModal, setSelectedTeacherModal] = useState<any>(null);
  const [selectedEventModal, setSelectedEventModal] = useState<any>(null);
  const [selectedVideoModal, setSelectedVideoModal] = useState<CMSVideoItem | null>(null);
  const [selectedPerformanceModal, setSelectedPerformanceModal] = useState<any>(null);
  const [activeAlbum, setActiveAlbum] = useState<any>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxImages, setLightboxImages] = useState<string[]>([]);

  const isMadrasa =
    !institution?.category ||
    [
      'Qaumi_Madrasa',
      'Alia_Madrasa',
      'Noorani_Hafizia',
      'madrasa_nurani',
      'madrasa_qawmi',
      'madrasa_hifz',
      'islamic_academy',
    ].includes(institution.category);

  const activeLayoutTheme: LayoutTheme =
    websiteConfig?.layout_theme ||
    (isMadrasa
      ? 'classic_islamic'
      : institution?.category === 'technical_institute' || institution?.category === 'college'
      ? 'university_portal'
      : 'modern_academy');

  // Institution-isolated derived collections
  const instClasses = useMemo(
    () => classes.filter((c) => (c.institution_id || 'inst-001') === (institution?.id || 'inst-001')),
    [classes, institution?.id]
  );
  const instDepartments = useMemo(
    () =>
      departments.filter(
        (d) => (d.institution_id || 'inst-001') === (institution?.id || 'inst-001') || d.institution_id === 'all'
      ),
    [departments, institution?.id]
  );
  const instSubjects = useMemo(
    () => subjects.filter((s) => (s.institution_id || 'inst-001') === (institution?.id || 'inst-001')),
    [subjects, institution?.id]
  );
  const instRoutines = useMemo(
    () => routines.filter((r) => (r.institution_id || 'inst-001') === (institution?.id || 'inst-001')),
    [routines, institution?.id]
  );
  const totalSeats = useMemo(
    () => instClasses.reduce((acc, c) => acc + (c.total_seats || 40), 0),
    [instClasses]
  );
  const brandColor = isSafeHexColor(
    websiteConfig?.primary_color || institution?.theme_color,
    '#047857'
  );

  // Active Teachers from Database (strictly isolated for active institution)
  const activeTeachers = useMemo(() => {
    const isAct = (t: any) => t.status === 'active' || t.status === 'Active' || !t.status;
    const currentInstId = institution?.id || 'inst-001';
    const instMatched = teachers.filter((t: any) => {
      if (!isAct(t)) return false;
      const tInst = t.institution_id ? String(t.institution_id).trim() : 'inst-001';
      return tInst === currentInstId;
    });
    const normalized = instMatched.map((t: any) => ({
      ...t,
      name_bn: t.name_bn || t.fullNameBn || t.name || t.name_en || 'সম্মানিত শিক্ষক',
      name_en: t.name_en || t.fullNameEn || t.name_bn || 'Faculty Member',
      designation:
        t.designation ||
        t.designation_bn ||
        t.title ||
        (isMadrasa ? 'সহকারী শিক্ষক / উস্তাদ' : 'সহকারী শিক্ষক'),
      qualification:
        t.qualification ||
        t.educational_qualification ||
        t.degree ||
        (isMadrasa ? 'দাওরায়ে হাদিস / কামিল (মাস্টার্স সমমান)' : 'স্নাতকোত্তর (মাস্টার্স) / বিএড'),
      department:
        t.department || t.department_bn || (isMadrasa ? 'নূরানী ও ইসলামিক স্টাডিজ' : 'সাধারণ শিক্ষা বিভাগ'),
    }));
    return alignAndSortPublicTeachers(normalized, institution, isMadrasa);
  }, [
    teachers,
    institution?.id,
    institution?.principal_teacher_id,
    institution?.principal_name,
    institution?.principal_designation,
    institution?.principal_photo,
    isMadrasa,
  ]);

  // Home Hero Banner Slides
  const activeSlides = useMemo<HeroSlideItem[]>(() => {
    const rawSlides = websiteConfig?.banner_slides || [];
    const filtered = rawSlides
      .filter((s) => s.is_active !== false)
      .map((s) => ({
        ...s,
        image_url: s.image_url && isSafeClientUrl(s.image_url, false) ? s.image_url : heroCampusImg,
      }));
    if (filtered.length > 0) return filtered;
    const sess = institution?.current_session || new Date().getFullYear().toString();
    const safeHeroBanner =
      websiteConfig?.hero_banner_image && isSafeClientUrl(websiteConfig.hero_banner_image, false)
        ? websiteConfig.hero_banner_image
        : heroCampusImg;
    return [
      {
        id: 'slide-default-1',
        image_url: safeHeroBanner,
        title_bn: institution?.name_bn || 'আদর্শ শিক্ষাপ্রতিষ্ঠান',
        subtitle_bn: isMadrasa
          ? 'কুরআনুল কারীমের নূর, সহীহ তাজবীদ ও সুদৃঢ় নৈতিকতার সাথে দ্বীনি ও আধুনিক শিক্ষার মারকাজ'
          : 'নৈতিক মূল্যবোধ, বিজ্ঞানমনস্ক চেতনা ও আধুনিক শিক্ষার সমন্বয়ে আদর্শ বিদ্যাপীঠ',
        badge: 'প্রধান ক্যাম্পাস',
        link_action: 'gallery',
        is_active: true,
      },
      {
        id: 'slide-default-2',
        image_url: quranStudyImg,
        title_bn: isMadrasa
          ? 'নতুন শিক্ষাবর্ষে নূরানী ও হিফজুল কুরআন বিভাগে ভর্তি চলছে'
          : 'নতুন শিক্ষাবর্ষে সকল শ্রেণিতে অনলাইন ভর্তি চলছে',
        subtitle_bn: isMadrasa
          ? 'অভিজ্ঞ উস্তাদদের সার্বিক তত্ত্বাবধানে সীমিত আসনে দ্রুত আবেদন সম্পন্ন করুন'
          : 'অভিজ্ঞ শিক্ষকমণ্ডলীর সার্বিক তত্ত্বাবধানে সীমিত আসনে দ্রুত আবেদন সম্পন্ন করুন',
        badge: `ভর্তি বিজ্ঞপ্তি ${sess}`,
        link_action: 'apply',
        is_active: true,
      },
      {
        id: 'slide-default-3',
        image_url: annualEventImg,
        title_bn: isMadrasa
          ? 'বার্ষিক হিফজ সমাপনী পাগড়ি প্রদান ও কেরাত প্রতিযোগিতা'
          : 'বার্ষিক ক্রীড়া, সাংস্কৃতিক ও মেধা পুরস্কার বিতরণী অনুষ্ঠান',
        subtitle_bn: isMadrasa
          ? 'দেশবরেণ্য ওলামায়ে কেরামের উপস্থিতিতে বর্ণাঢ্য আয়োজন ও সনদ বিতরণ'
          : 'কৃতি শিক্ষার্থীদের সংবর্ধনা, সনদ ও মেধা বৃত্তি প্রদান অনুষ্ঠান',
        badge: 'সাফল্য ও আয়োজন',
        link_action: 'events',
        is_active: true,
      },
    ];
  }, [
    websiteConfig?.banner_slides,
    websiteConfig?.hero_banner_image,
    institution?.name_bn,
    institution?.current_session,
    isMadrasa,
  ]);

  const createEmptyApplyForm = React.useCallback(
    (defaultClassId?: string, defaultSession?: string): ApplyFormState => ({
      name_bn: '',
      name_en: '',
      gender: '',
      dob: '',
      religion: '',
      blood_group: '',
      birth_reg_no: '',
      department_id: '',
      class_id: defaultClassId ?? '',
      session_id: defaultSession ?? institution?.current_session ?? String(new Date().getFullYear()),
      father_name: '',
      father_name_en: '',
      mother_name: '',
      mother_name_en: '',
      guardian_mobile: '',
      present_address: '',
      permanent_address: '',
      photo_url: '',
      father_nid: '',
      father_occupation: '',
      mother_nid: '',
      mother_occupation: '',
      previous_school: '',
      section: '',
      uploaded_documents: [],
    }),
    [institution?.current_session]
  );

  // Shared Online Admission Form State (pre-fillable from Academic tab)
  const [applyForm, setApplyForm] = useState<ApplyFormState>(() =>
    createEmptyApplyForm('', institution?.current_session || String(new Date().getFullYear()))
  );
  const lastAppliedInstIdRef = React.useRef<string>(institution?.id || '');

  useEffect(() => {
    const currentId = institution?.id || '';
    const instChanged = Boolean(lastAppliedInstIdRef.current && currentId && lastAppliedInstIdRef.current !== currentId);
    if (currentId) {
      lastAppliedInstIdRef.current = currentId;
    }

    if (instChanged) {
      setTrackingQuery('');
      setTrackingMobile('');
    }

    setApplyForm((prev) => {
      if (instChanged) {
        return createEmptyApplyForm(
          '',
          institution?.current_session || String(new Date().getFullYear())
        );
      }
      // Preserve user's selections on background refreshes; clear invalid class_id only if it no longer exists
      const hasValidClass = !prev.class_id || instClasses.some((c) => c.id === prev.class_id);
      const nextClassId = hasValidClass ? prev.class_id : '';
      const nextSession = prev.session_id || institution?.current_session || String(new Date().getFullYear());
      if (nextClassId === prev.class_id && nextSession === prev.session_id) {
        return prev;
      }
      return {
        ...prev,
        class_id: nextClassId,
        session_id: nextSession,
      };
    });
  }, [institution?.id, institution?.current_session, instClasses, createEmptyApplyForm]);

  const handleOpenAlbumLightbox = (album: any, images: string[], index: number) => {
    setActiveAlbum(album);
    setLightboxImages(images);
    setLightboxIndex(index);
  };

  return {
    institution,
    institutions,
    switchInstitution,
    currentUserRole,
    currentUserRoles,
    currentUserDetails,
    websiteConfig,
    publicStats,
    notices,
    newsEvents,
    galleryAlbums,
    videoGallery,
    downloads,
    addPortalNotification,
    showToast,
    setCurrentView,
    login,
    currentLanguage,
    setLanguage,
    issueDocument,
    copyPublicLink,
    students,
    teachers,
    staffList,
    classes,
    subjects,
    admissions,
    submitAdmission,
    exams,
    examMarks,
    resultSummaries,
    studentPerformances,
    likeStudentPerformance,
    isSuperAdmin,
    activeTab,
    setActiveTab,
    trackingQuery,
    setTrackingQuery,
    trackingMobile,
    setTrackingMobile,
    academicSubTab,
    setAcademicSubTab,
    selectedAcademicDept,
    setSelectedAcademicDept,
    teacherSearchQuery,
    setTeacherSearchQuery,
    selectedTeacherDept,
    setSelectedTeacherDept,
    showLoginModal,
    setShowLoginModal,
    showForgotPasswordModal,
    setShowForgotPasswordModal,
    showVerifyModal,
    setShowVerifyModal,
    submittedAdmissionApp,
    setSubmittedAdmissionApp,
    showAdmissionDocModal,
    setShowAdmissionDocModal,
    selectedPublicNotice,
    setSelectedPublicNotice,
    selectedTeacherModal,
    setSelectedTeacherModal,
    selectedEventModal,
    setSelectedEventModal,
    selectedVideoModal,
    setSelectedVideoModal,
    selectedPerformanceModal,
    setSelectedPerformanceModal,
    activeAlbum,
    lightboxIndex,
    setLightboxIndex,
    lightboxImages,
    isMadrasa,
    activeLayoutTheme,
    instClasses,
    instDepartments,
    instSubjects,
    instRoutines,
    totalSeats,
    brandColor,
    activeTeachers,
    activeSlides,
    createEmptyApplyForm,
    applyForm,
    setApplyForm,
    handleOpenAlbumLightbox,
  };
};
