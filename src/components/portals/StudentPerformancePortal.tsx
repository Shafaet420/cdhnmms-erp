import React, { useState, useMemo } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { StudentPerformance } from '../../types';
import { fetchWithAuthRetry } from '../../utils/safeStorage';
import {
  captureVideoThumbnailToDataUrl,
  optimizeCmsImageToDataUrl,
  validateVideoFileWithMagicBytes,
} from '../../utils/fileCompression';
import { isSafeClientUrl } from '../../utils/urlSanitizer';
import { extractYouTubeId, getSamplePresets } from './student-performance/studentPerformanceHelpers';
import { PerformanceHeaderAndFilters } from './student-performance/PerformanceHeaderAndFilters';
import { PerformanceGalleryGrid } from './student-performance/PerformanceGalleryGrid';
import { PerformanceUploadModal } from './student-performance/PerformanceUploadModal';
import { PerformanceMediaPreviewModals } from './student-performance/PerformanceMediaPreviewModals';

export const StudentPerformancePortal: React.FC = () => {
  const {
    institution,
    showToast,
    currentUserDetails,
    currentUserRole,
    currentUserRoles = [],
    setCurrentView,
    setSelectedStudentId,
  } = useERP();
  const {
    students: rawStudents,
    classes: rawClasses,
    teachers: rawTeachers,
    studentPerformances: rawStudentPerformances,
    addStudentPerformance,
    updateStudentPerformance,
    deleteStudentPerformance,
    likeStudentPerformance,
  } = useAcademic();

  const activeInstId = institution?.id || 'inst-001';

  const PERFORMANCE_ADMIN_ROLES = [
    'super_admin',
    'institution_admin',
    'principal',
    'vice_principal',
    'madrasa_admin',
    'nurani_admin',
    'hifz_admin',
    'school_admin',
    'cadet_admin',
    'coaching_admin',
    'branch_admin',
  ];
  const PERFORMANCE_MANAGER_ROLES = [
    ...PERFORMANCE_ADMIN_ROLES,
    'teacher',
    'office_staff',
  ];
  const effectivePerfRoles = [currentUserRole, ...(Array.isArray(currentUserRoles) ? currentUserRoles : [])].map((r) =>
    String(r || '')
  );
  const canApprovePublic = Boolean(
    currentUserDetails && effectivePerfRoles.some((r) => PERFORMANCE_ADMIN_ROLES.includes(r))
  );
  const canManagePerformance = Boolean(
    currentUserDetails && effectivePerfRoles.some((r) => PERFORMANCE_MANAGER_ROLES.includes(r))
  );

  const students = useMemo(
    () => (rawStudents || []).filter((s) => !s.institution_id || s.institution_id === activeInstId),
    [rawStudents, activeInstId]
  );

  const classes = useMemo(
    () => (rawClasses || []).filter((c) => !c.institution_id || c.institution_id === activeInstId),
    [rawClasses, activeInstId]
  );

  const teachers = useMemo(
    () => (rawTeachers || []).filter((t) => !t.institution_id || t.institution_id === activeInstId),
    [rawTeachers, activeInstId]
  );

  const studentPerformances = useMemo(
    () =>
      (rawStudentPerformances || []).filter(
        (p) => (p.institution_id || 'inst-001') === activeInstId
      ),
    [rawStudentPerformances, activeInstId]
  );

  const isMadrasa =
    !institution.category ||
    [
      'Qaumi_Madrasa',
      'Alia_Madrasa',
      'Noorani_Hafizia',
      'madrasa_nurani',
      'madrasa_qawmi',
      'madrasa_hifz',
      'islamic_academy',
    ].includes(institution.category);

  // Filters & Search
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedStudentFilter, setSelectedStudentFilter] = useState<string>('all');
  const [selectedMediaType, setSelectedMediaType] = useState<'all' | 'photo' | 'video'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals (tracked by ID so likes/edits stay live while open)
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<StudentPerformance | null>(null);
  const [activeVideoModalId, setActiveVideoModalId] = useState<string | null>(null);
  const [activePhotoModalId, setActivePhotoModalId] = useState<string | null>(null);

  const activeVideoModal = useMemo(
    () => (activeVideoModalId ? studentPerformances.find((p) => p.id === activeVideoModalId) || null : null),
    [studentPerformances, activeVideoModalId]
  );
  const activePhotoModal = useMemo(
    () => (activePhotoModalId ? studentPerformances.find((p) => p.id === activePhotoModalId) || null : null),
    [studentPerformances, activePhotoModalId]
  );

  // Form State
  const [formClassId, setFormClassId] = useState<string>('');
  const [formStudentIds, setFormStudentIds] = useState<string[]>([]);
  const [formTitle, setFormTitle] = useState<string>('');
  const [formCategory, setFormCategory] = useState<StudentPerformance['category']>(isMadrasa ? 'Qiraat' : 'Academic');
  const [formMediaType, setFormMediaType] = useState<'photo' | 'video'>('photo');
  const [formMediaUrl, setFormMediaUrl] = useState<string>('');
  const [formThumbnailUrl, setFormThumbnailUrl] = useState<string>('');
  const [formDate, setFormDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [formBadge, setFormBadge] = useState<StudentPerformance['appreciation_badge']>('Outstanding');
  const [formScore, setFormScore] = useState<string>('95');
  const [formRemarks, setFormRemarks] = useState<string>('');
  const [formTeacherName, setFormTeacherName] = useState<string>(
    currentUserDetails?.name || teachers[0]?.name_bn || institution.principal_name || 'শ্রেণি শিক্ষক'
  );
  const [studentSearchInForm, setStudentSearchInForm] = useState<string>('');
  const [isUploadingVideo, setIsUploadingVideo] = useState<boolean>(false);
  const [uploadedVideoInfo, setUploadedVideoInfo] = useState<string>('');
  const [formIsPublic, setFormIsPublic] = useState<boolean>(canApprovePublic);

  const handleVideoUrlInput = (url: string) => {
    setFormMediaUrl(url);
    setUploadedVideoInfo('');
    const ytId = extractYouTubeId(url);
    if (ytId) {
      setFormThumbnailUrl(`https://img.youtube.com/vi/${ytId}/hqdefault.jpg`);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const optimized = await optimizeCmsImageToDataUrl(file, {
        maxWidth: 1080,
        maxHeight: 840,
        maxTargetBytes: 200 * 1024,
      });
      setFormMediaUrl(optimized.dataUrl);
      if (formMediaType === 'photo') {
        setFormThumbnailUrl(optimized.dataUrl);
      }
      showToast(`ছবি অটো-অপটিমাইজ (${optimized.kbFormatted}) হয়ে সফলভাবে লোড হয়েছে!`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'বৈধ JPG, PNG বা WebP ছবি নির্বাচন করুন।', 'error');
    }
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const check = await validateVideoFileWithMagicBytes(file);
    if (check.ok === false) {
      showToast(check.error, 'error');
      return;
    }

    setIsUploadingVideo(true);
    try {
      const targetInstId = institution.id || 'inst-001';
      const [uploadRes, capturedThumb] = await Promise.all([
        fetchWithAuthRetry(
          '/api/student-performances/upload-video',
          {
            method: 'POST',
            headers: {
              'Content-Type': check.mimeType,
            },
            body: file,
          },
          targetInstId
        ),
        captureVideoThumbnailToDataUrl(file),
      ]);

      if (!uploadRes.ok) {
        let errMsg = 'ভিডিও আপলোড করতে সমস্যা হয়েছে। অনুগ্রহ করে ২৫ MB-এর নিচে MP4/WebM ভিডিও দিন।';
        try {
          const errJson = await uploadRes.json();
          if (errJson?.error) errMsg = String(errJson.error);
        } catch {
          // keep default message
        }
        showToast(errMsg, 'error');
        return;
      }

      const payload = await uploadRes.json();
      const videoUrl = payload?.data?.url;
      if (!videoUrl) {
        showToast('সার্ভার থেকে ভিডিও URL পাওয়া যায়নি।', 'error');
        return;
      }

      setFormMediaType('video');
      setFormMediaUrl(videoUrl);
      if (capturedThumb) {
        setFormThumbnailUrl(capturedThumb);
      } else {
        setFormThumbnailUrl('');
      }
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      setUploadedVideoInfo(`${file.name} (${sizeMb} MB • সার্ভার স্ট্রিমিং সংযুক্ত)`);
      showToast(`ভিডিও (${sizeMb} MB) নিরাপদভাবে সার্ভারে আপলোড হয়েছে!`, 'success');
    } catch {
      showToast('নেটওয়ার্ক ত্রুটির কারণে ভিডিও আপলোড করা যায়নি। পুনরায় চেষ্টা করুন।', 'error');
    } finally {
      setIsUploadingVideo(false);
    }
  };

  const openNewUploadModal = (preselectedStudentId?: string) => {
    setEditingItem(null);
    setFormTitle('');
    setFormCategory(isMadrasa ? 'Qiraat' : 'Academic');
    setFormMediaType('photo');
    setFormMediaUrl('https://images.unsplash.com/photo-1585036156171-384164a8c675?w=1000&auto=format&fit=crop&q=80');
    setFormThumbnailUrl('https://images.unsplash.com/photo-1585036156171-384164a8c675?w=500&auto=format&fit=crop&q=80');
    setFormDate(new Date().toISOString().split('T')[0]);
    setFormBadge('Outstanding');
    setFormScore('95');
    setFormRemarks(
      isMadrasa
        ? 'মাশাআল্লাহ! অত্যন্ত চমৎকার পারফরম্যান্স প্রদর্শন করেছে।'
        : 'অত্যন্ত চমৎকার ও প্রশংসনীয় পারফরম্যান্স প্রদর্শন করেছে।'
    );
    setFormTeacherName(currentUserDetails?.name || teachers[0]?.name_bn || institution.principal_name || 'শ্রেণি শিক্ষক');

    if (preselectedStudentId) {
      const std = students.find((s) => s.id === preselectedStudentId || s.student_id === preselectedStudentId);
      if (std) {
        setFormClassId(std.class_id || '');
        setFormStudentIds([std.id]);
      }
    } else {
      setFormClassId(classes[0]?.id || '');
      setFormStudentIds(students[0] ? [students[0].id] : []);
    }
    setStudentSearchInForm('');
    setUploadedVideoInfo('');
    setFormIsPublic(canApprovePublic);
    setIsUploadModalOpen(true);
  };

  const openEditModal = (item: StudentPerformance) => {
    setEditingItem(item);
    setFormClassId(item.class_id || '');
    setFormStudentIds(item.student_ids || []);
    setFormTitle(item.title);
    setFormCategory(item.category);
    setFormMediaType(item.media_type);
    setFormMediaUrl(item.media_url);
    setFormThumbnailUrl(item.thumbnail_url || item.media_url);
    setFormDate(item.performance_date);
    setFormBadge(item.appreciation_badge || 'Outstanding');
    setFormScore(item.score ? String(item.score) : '90');
    setFormRemarks(item.remarks || '');
    setFormTeacherName(item.uploaded_by_name || currentUserDetails?.name || '');
    setStudentSearchInForm('');
    setUploadedVideoInfo('');
    setFormIsPublic(
      item.is_public === true && String(item.approval_status || '').toLowerCase() === 'approved'
    );
    setIsUploadModalOpen(true);
  };

  const handleTogglePublicApproval = (perf: StudentPerformance) => {
    if (!canApprovePublic) {
      showToast('পাবলিক অনুমোদন পরিবর্তনের অনুমতি শুধুমাত্র প্রতিষ্ঠান প্রশাসকের।', 'warning');
      return;
    }
    const currentlyApproved =
      perf.is_public === true && String(perf.approval_status || '').toLowerCase() === 'approved';
    const nextPublic = !currentlyApproved;
    updateStudentPerformance(perf.id, {
      is_public: nextPublic,
      approval_status: nextPublic ? 'Approved' : 'Pending',
    });
  };

  const handleToggleStudentSelection = (studentId: string) => {
    setFormStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const handleSavePerformance = (e: React.FormEvent) => {
    e.preventDefault();

    if (formStudentIds.length === 0) {
      showToast('অনুগ্রহ করে অন্তত একজন শিক্ষার্থী নির্বাচন করুন।', 'warning');
      return;
    }
    if (!formTitle.trim()) {
      showToast('পারফরম্যান্সের শিরোনাম প্রদান করুন।', 'warning');
      return;
    }
    const cleanMediaUrl = formMediaUrl.trim();
    if (!cleanMediaUrl || !isSafeClientUrl(cleanMediaUrl, false)) {
      showToast('বৈধ ও নিরাপদ ছবি বা ভিডিও ফাইল/লিঙ্ক (https:// বা আপলোড) প্রদান করুন।', 'warning');
      return;
    }
    const cleanThumbUrl = formThumbnailUrl.trim();
    if (cleanThumbUrl && !isSafeClientUrl(cleanThumbUrl, true)) {
      showToast('থাম্বনেইল লিঙ্কটি নিরাপদ নয়। অনুগ্রহ করে বৈধ লিঙ্ক দিন।', 'warning');
      return;
    }

    const parsedScore = formScore.trim() !== '' ? Number(formScore) : undefined;
    const clampedScore =
      parsedScore !== undefined && Number.isFinite(parsedScore)
        ? Math.max(0, Math.min(100, Math.round(parsedScore)))
        : undefined;

    const selectedStudentObjects = students.filter((s) => formStudentIds.includes(s.id));
    if (selectedStudentObjects.length === 0) {
      showToast('নির্বাচিত শিক্ষার্থী এই প্রতিষ্ঠানের তালিকায় পাওয়া যায়নি।', 'warning');
      return;
    }
    const validStudentIds = selectedStudentObjects.map((s) => s.id);
    const studentNames = selectedStudentObjects.map((s) => s.name_bn);
    const targetClass =
      classes.find((c) => c.id === formClassId) ||
      classes.find((c) => c.id === selectedStudentObjects[0]?.class_id);

    const payload = {
      institution_id: activeInstId,
      student_ids: validStudentIds,
      student_names: studentNames,
      class_id: targetClass?.id || formClassId,
      class_name: targetClass?.name_bn || classes[0]?.name_bn || 'প্রযোজ্য শ্রেণি',
      title: formTitle.trim(),
      category: formCategory,
      media_type: formMediaType,
      media_url: cleanMediaUrl,
      thumbnail_url: cleanThumbUrl || (formMediaType === 'photo' ? cleanMediaUrl : ''),
      performance_date: formDate,
      appreciation_badge: formBadge,
      score: clampedScore,
      remarks: formRemarks.trim(),
      uploaded_by_id:
        currentUserDetails?.id || teachers[0]?.teacher_id || teachers[0]?.id || 'staff',
      uploaded_by_name: formTeacherName.trim(),
      is_public: canApprovePublic ? formIsPublic : false,
      approval_status: (canApprovePublic && formIsPublic ? 'Approved' : 'Pending') as 'Approved' | 'Pending',
    };

    if (editingItem) {
      updateStudentPerformance(editingItem.id, payload);
    } else {
      addStudentPerformance(payload);
    }

    setIsUploadModalOpen(false);
  };

  const filteredPerformances = useMemo(() => {
    return studentPerformances.filter((item) => {
      if (selectedClassId !== 'all') {
        const hasStudentInClass = students.some(
          (s) => s.class_id === selectedClassId && item.student_ids.includes(s.id)
        );
        if (item.class_id !== selectedClassId && !hasStudentInClass) return false;
      }

      if (selectedStudentFilter !== 'all' && !item.student_ids.includes(selectedStudentFilter)) {
        return false;
      }

      if (selectedMediaType !== 'all' && item.media_type !== selectedMediaType) {
        return false;
      }

      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const titleMatch = item.title.toLowerCase().includes(q);
        const remarksMatch = (item.remarks || '').toLowerCase().includes(q);
        const namesMatch = (item.student_names || []).some((n) => n.toLowerCase().includes(q));
        const matchedStudents = students.filter(
          (s) =>
            item.student_ids.includes(s.id) &&
            (s.name_bn.toLowerCase().includes(q) ||
              s.name_en.toLowerCase().includes(q) ||
              s.roll_no.includes(q) ||
              s.student_id.toLowerCase().includes(q))
        );
        if (!titleMatch && !remarksMatch && !namesMatch && matchedStudents.length === 0) {
          return false;
        }
      }

      return true;
    });
  }, [
    studentPerformances,
    selectedClassId,
    selectedStudentFilter,
    selectedMediaType,
    selectedCategory,
    searchQuery,
    students,
  ]);

  const studentsForModal = useMemo(() => {
    let list = students.filter((s) => s.status !== 'transferred');
    if (formClassId && formClassId !== 'all') {
      list = list.filter((s) => s.class_id === formClassId);
    }
    if (studentSearchInForm.trim()) {
      const q = studentSearchInForm.toLowerCase().trim();
      list = list.filter(
        (s) =>
          (s.name_bn || '').toLowerCase().includes(q) ||
          (s.name_en || '').toLowerCase().includes(q) ||
          (s.roll_no || '').includes(q) ||
          (s.student_id || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [students, formClassId, studentSearchInForm]);

  const samplePresets = useMemo(() => getSamplePresets(isMadrasa), [isMadrasa]);

  return (
    <div className="space-y-6 font-bangla animate-in fade-in duration-300">
      <PerformanceHeaderAndFilters
        isMadrasa={isMadrasa}
        canManagePerformance={canManagePerformance}
        studentPerformances={studentPerformances}
        classes={classes}
        students={students}
        selectedClassId={selectedClassId}
        setSelectedClassId={setSelectedClassId}
        selectedStudentFilter={selectedStudentFilter}
        setSelectedStudentFilter={setSelectedStudentFilter}
        selectedMediaType={selectedMediaType}
        setSelectedMediaType={setSelectedMediaType}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onOpenNewUpload={() => openNewUploadModal()}
        onOpenStudentPortal={() => setCurrentView('student_portal')}
      />

      <PerformanceGalleryGrid
        filteredPerformances={filteredPerformances}
        students={students}
        canManagePerformance={canManagePerformance}
        canApprovePublic={canApprovePublic}
        canDeletePerformance={canApprovePublic}
        onOpenNewUpload={() => openNewUploadModal()}
        onSelectVideo={(item) => setActiveVideoModalId(item.id)}
        onSelectPhoto={(item) => setActivePhotoModalId(item.id)}
        onNavigateToStudent={(stdId) => {
          setSelectedStudentId(stdId);
          setCurrentView('student_portal');
        }}
        onLikePerformance={likeStudentPerformance}
        onEditPerformance={openEditModal}
        onDeletePerformance={deleteStudentPerformance}
        onTogglePublicApproval={canApprovePublic ? handleTogglePublicApproval : undefined}
      />

      <PerformanceUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        editingItem={editingItem}
        isMadrasa={isMadrasa}
        classes={classes}
        studentsForModal={studentsForModal}
        samplePresets={samplePresets}
        formClassId={formClassId}
        setFormClassId={setFormClassId}
        formStudentIds={formStudentIds}
        onToggleStudentSelection={handleToggleStudentSelection}
        studentSearchInForm={studentSearchInForm}
        setStudentSearchInForm={setStudentSearchInForm}
        formTitle={formTitle}
        setFormTitle={setFormTitle}
        formCategory={formCategory}
        setFormCategory={setFormCategory}
        formMediaType={formMediaType}
        setFormMediaType={setFormMediaType}
        formMediaUrl={formMediaUrl}
        setFormMediaUrl={setFormMediaUrl}
        formThumbnailUrl={formThumbnailUrl}
        setFormThumbnailUrl={setFormThumbnailUrl}
        formDate={formDate}
        setFormDate={setFormDate}
        formBadge={formBadge}
        setFormBadge={setFormBadge}
        formScore={formScore}
        setFormScore={setFormScore}
        formRemarks={formRemarks}
        setFormRemarks={setFormRemarks}
        formTeacherName={formTeacherName}
        setFormTeacherName={setFormTeacherName}
        formIsPublic={formIsPublic}
        setFormIsPublic={setFormIsPublic}
        canApprovePublic={canApprovePublic}
        onFileUpload={handleFileUpload}
        onVideoFileUpload={handleVideoFileUpload}
        isUploadingVideo={isUploadingVideo}
        uploadedVideoInfo={uploadedVideoInfo}
        onVideoUrlInput={handleVideoUrlInput}
        onSavePerformance={handleSavePerformance}
      />

      <PerformanceMediaPreviewModals
        activeVideoModal={activeVideoModal}
        onCloseVideo={() => setActiveVideoModalId(null)}
        activePhotoModal={activePhotoModal}
        onClosePhoto={() => setActivePhotoModalId(null)}
      />
    </div>
  );
};
