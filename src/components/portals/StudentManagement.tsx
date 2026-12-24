import React, { useState, useEffect, useRef } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import { IssuedDocument, Student } from '../../types';
import {
  computeNextRollForClass,
  exportStudentsToCSV,
  exportStudentsToPDF,
  getDefaultStudentPhoto,
  getStudentUnpaidDues,
  NewStudentFormState,
  toBnDigits,
  toEnDigits,
} from './student-management/studentManagementHelpers';
import { StudentDirectoryHeaderAndTable } from './student-management/StudentDirectoryHeaderAndTable';
import { StudentDocumentModals } from './student-management/StudentDocumentModals';
import { StudentEditModal } from './student-management/StudentEditModal';
import { StudentAddModal } from './student-management/StudentAddModal';
import {
  normalizeBdMobile,
  isValidBdMobile,
  isFutureDate,
  normalizeDigitsOnly,
  isValidBirthRegNo,
} from '../../utils/numberValidation';
import { DeleteConfirmModal } from '../common/DeleteConfirmModal';
import { canDeleteTarget, getLocalIsoDate, hasStaffManagementAuthority } from '../../utils/deletePermissions';
import { sortStudentsList, StudentSortMode } from '../../utils/studentSort';

export const StudentManagement: React.FC = () => {
  const {
    issueDocument,
    showToast,
    institution,
    activeInstitutionId,
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
  } = useERP();
  const {
    students,
    classes,
    departments,
    guardians,
    addStudent,
    updateStudent,
    issueStudentTC,
    deleteStudent,
  } = useAcademic();
  const { invoices, feeStructures = [], collectFeePayment } = useFinance();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('all');
  const [sortBy, setSortBy] = useState<StudentSortMode>('roll');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(25);
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSavingStudent, setIsSavingStudent] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [showIdCardModal, setShowIdCardModal] = useState(false);
  const [viewingTCStudent, setViewingTCStudent] = useState<Student | null>(null);
  const [viewingTCDoc, setViewingTCDoc] = useState<IssuedDocument | null>(null);
  const [tcConfirmTarget, setTcConfirmTarget] = useState<Student | null>(null);
  const [tcReason, setTcReason] = useState('অভিভাবকের আবেদনক্রমে');
  const [postAdmissionFeeDue, setPostAdmissionFeeDue] = useState(false);
  const [deleteTargetStudent, setDeleteTargetStudent] = useState<Student | null>(null);

  const canManageStudents = hasStaffManagementAuthority({
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    activeInstitutionId: activeInstitutionId || institution.id || 'inst-001',
  });

  const canDeleteStudent = (std: Student): boolean =>
    canDeleteTarget(
      {
        currentUserDetails,
        currentUserRole,
        currentUserRoles,
        activeInstitutionId: activeInstitutionId || institution.id || 'inst-001',
      },
      {
        id: std.id,
        student_id: std.student_id,
        email: std.email,
        role: 'student',
        institution_id: std.institution_id || activeInstitutionId || institution.id || 'inst-001',
        type: 'student',
      }
    ).allowed;

  const buildDefaultFormData = (): NewStudentFormState => ({
    name_bn: '',
    name_en: '',
    name_ar: '',
    gender: 'Male',
    dob: '2019-01-01',
    blood_group: 'A+',
    religion: 'Islam',
    birth_registration_number: '',
    nationality: 'Bangladeshi',
    mobile: '',
    present_address: institution.address_bn || institution.address || 'বাংলাদেশ',
    permanent_address: institution.address_bn || institution.address || 'বাংলাদেশ',
    admission_date: new Date().toISOString().split('T')[0],
    class_id: classes[0]?.id || '',
    section_id: classes[0]?.sections?.[0] || 'ক',
    roll_no: '',
    shift: 'Morning',
    father_name: '',
    mother_name: '',
    guardian_mobile: '',
  });

  const [formData, setFormData] = useState<NewStudentFormState>(buildDefaultFormData);

  const prevDefaultAddrRef = useRef<string>(institution.address_bn || institution.address || 'বাংলাদেশ');
  const lastInstIdRef = useRef<string>(institution.id || '');

  useEffect(() => {
    const nextDefaultAddr = institution.address_bn || institution.address || 'বাংলাদেশ';
    const instChanged = lastInstIdRef.current !== (institution.id || '');
    if (instChanged) {
      lastInstIdRef.current = institution.id || '';
    }

    setFormData((prev) => {
      const nextClassId = classes.some((c) => c.id === prev.class_id) ? prev.class_id : classes[0]?.id || '';
      const shouldUpdatePresent =
        instChanged || (!showAddModal && (!prev.present_address.trim() || prev.present_address === prevDefaultAddrRef.current));
      const shouldUpdatePermanent =
        instChanged || (!showAddModal && (!prev.permanent_address.trim() || prev.permanent_address === prevDefaultAddrRef.current));

      if (
        nextClassId === prev.class_id &&
        !shouldUpdatePresent &&
        !shouldUpdatePermanent
      ) {
        return prev;
      }

      return {
        ...prev,
        class_id: nextClassId,
        present_address: shouldUpdatePresent ? nextDefaultAddr : prev.present_address,
        permanent_address: shouldUpdatePermanent ? nextDefaultAddr : prev.permanent_address,
      };
    });
    prevDefaultAddrRef.current = nextDefaultAddr;
  }, [institution.id, institution.address_bn, institution.address, classes, showAddModal]);

  useEffect(() => {
    if (selectedClassFilter !== 'all' && !classes.some((c) => c.id === selectedClassFilter)) {
      setSelectedClassFilter('all');
    }
  }, [classes, selectedClassFilter]);

  const filteredStudents = sortStudentsList(
    students.filter((s) => {
      const q = (searchQuery || '').trim().toLowerCase();
      const matchesClass = selectedClassFilter === 'all' || s.class_id === selectedClassFilter;
      if (!matchesClass) return false;
      if (!q) return true;

      const qBn = toBnDigits(q);
      const qEn = toEnDigits(q);

      return (
        (s.name_bn || '').toLowerCase().includes(q) ||
        (s.name_en || '').toLowerCase().includes(q) ||
        (s.student_id || '').toLowerCase().includes(q) ||
        (s.legacy_student_id || '').toLowerCase().includes(q) ||
        (s.roll_no || '').includes(q) ||
        (s.roll_no || '').includes(qBn) ||
        toEnDigits(s.roll_no || '').includes(qEn) ||
        (s.mobile || '').includes(q) ||
        (s.guardian_mobile || '').includes(q)
      );
    }),
    sortBy
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedClassFilter, sortBy, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedStudents = filteredStudents.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleOpenProfile = (student: Student) => {
    setViewingStudent(student);
    setShowProfileModal(true);
  };

  const handleOpenIdCard = (student: Student) => {
    setViewingStudent(student);
    setShowIdCardModal(true);
  };

  const handleSaveNewStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageStudents) {
      showToast('নতুন শিক্ষার্থী নিবন্ধনের অনুমতি আপনার নেই।', 'error');
      return;
    }
    if (isSavingStudent) return;
    if (!formData.name_bn.trim() || !formData.guardian_mobile.trim()) {
      showToast('অনুগ্রহ করে শিক্ষার্থীর নাম ও অভিভাবকের মোবাইল নম্বর দিন', 'warning');
      return;
    }

    const normalizedMobile = normalizeBdMobile(formData.guardian_mobile);
    if (!isValidBdMobile(normalizedMobile)) {
      showToast('অনুগ্রহ করে সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX বা ০১৭XXXXXXXX)', 'warning');
      return;
    }

    const rawBrn = (formData.birth_registration_number || '').trim();
    const normalizedBrn = rawBrn ? normalizeDigitsOnly(rawBrn) : '';
    if (rawBrn && !isValidBirthRegNo(normalizedBrn)) {
      showToast('জন্ম নিবন্ধন নম্বর দিলে অবশ্যই সঠিক ১৭ ডিজিটের হতে হবে।', 'warning');
      return;
    }

    if (formData.dob && isFutureDate(formData.dob)) {
      showToast('জন্ম তারিখ ভবিষ্যতের কোনো তারিখ হতে পারবে না।', 'warning');
      return;
    }

    const hasManualRoll = Boolean(formData.roll_no && formData.roll_no.trim());
    const finalRoll = hasManualRoll
      ? formData.roll_no.trim()
      : computeNextRollForClass(students, formData.class_id, formData.section_id || 'ক');

    if (hasManualRoll) {
      const normalizedNewRoll = toEnDigits(finalRoll).replace(/^0+/, '') || finalRoll;
      const duplicateRoll = students.some(
        (s) =>
          s.status !== 'transferred' &&
          s.class_id === formData.class_id &&
          (s.section_id || 'ক') === (formData.section_id || 'ক') &&
          (toEnDigits(String(s.roll_no || '')).replace(/^0+/, '') || s.roll_no) === normalizedNewRoll
      );
      if (duplicateRoll) {
        showToast(`রোল নম্বর "${finalRoll}" ইতিমধ্যে এই শ্রেণি ও শাখায় ব্যবহৃত হয়েছে!`, 'error');
        return;
      }
    }

    setIsSavingStudent(true);
    try {
      const resolvedInstId = activeInstitutionId || institution.id || 'inst-001';
      const newStd = await addStudent({
        institution_id: resolvedInstId,
        admission_no: `ADM-${String(new Date().getFullYear()).slice(-2)}-${Math.floor(100 + Math.random() * 900)}`,
        roll_no: finalRoll,
        _auto_roll: !hasManualRoll,
        name_bn: formData.name_bn.trim(),
        name_en: (formData.name_en || formData.name_bn).trim(),
        name_ar: formData.name_ar,
        photo_url: getDefaultStudentPhoto(formData.gender).replace('w=200', 'w=150'),
        gender: formData.gender,
        dob: formData.dob,
        blood_group: formData.blood_group,
        religion: formData.religion,
        birth_registration_number: normalizedBrn,
        nationality: formData.nationality,
        mobile: normalizedMobile,
        guardian_mobile: normalizedMobile,
        father_name: formData.father_name.trim(),
        mother_name: formData.mother_name.trim(),
        present_address: formData.present_address.trim(),
        permanent_address: formData.permanent_address.trim(),
        admission_date: formData.admission_date,
        status: 'active',
        session_id: institution.current_session || String(new Date().getFullYear()),
        class_id: formData.class_id,
        section_id: formData.section_id,
        shift: formData.shift,
      });

      if (newStd) {
        if (postAdmissionFeeDue) {
          const selectedCls = classes.find((c) => c.id === formData.class_id);
          const isAdmissionFeeHead = (fs: any) =>
            fs &&
            fs.is_active !== false &&
            (fs.fee_type === 'Admission' ||
              /ভর্তি|admission/i.test(String(fs.fee_name_bn || fs.fee_name_en || '')));
          const tenantStructures = (feeStructures || []).filter(
            (fs: any) => (fs.institution_id || 'inst-001') === resolvedInstId
          );
          const matchedAdmStruct =
            tenantStructures.find((fs: any) => fs.class_id === formData.class_id && isAdmissionFeeHead(fs)) ||
            tenantStructures.find((fs: any) => (fs.class_id === 'all' || !fs.class_id) && isAdmissionFeeHead(fs));
          const admFeeAmt = Math.max(
            0,
            Number(matchedAdmStruct?.amount ?? selectedCls?.admission_fee ?? 0) || 0
          );
          if (admFeeAmt > 0) {
            const year = new Date().getFullYear();
            const activeSession = institution.current_session || String(year);
            collectFeePayment({
              institution_id: resolvedInstId,
              invoice_no: `ADM-INV-${newStd.student_id}`,
              student_id: newStd.student_id,
              student_name: newStd.name_bn,
              class_id: newStd.class_id,
              total_amount: admFeeAmt,
              paid_amount: 0,
              due_amount: admFeeAmt,
              status: 'Unpaid',
              month: `ভর্তি ফি ${activeSession}`,
              year: Number(activeSession) || year,
              payment_method: 'বকেয়া (ফি লেজার)',
              payment_date: new Date().toISOString().split('T')[0],
              collected_by: 'ভর্তি শাখা (বকেয়া লেজার)',
              items: [
                {
                  head_id: matchedAdmStruct?.id || 'ft-adm',
                  head_name: matchedAdmStruct?.fee_name_bn || 'ভর্তি ফি',
                  amount: admFeeAmt,
                },
              ],
              qr_token: `QR-REC-ADM-${newStd.student_id}-VERIFIED`,
            });
          } else {
            showToast(
              'এই শ্রেণির জন্য কোনো ভর্তি ফি নির্ধারিত নেই — অনুগ্রহ করে ফি চার্টে ভর্তি ফি যুক্ত করে লেজার তৈরি করুন।',
              'warning'
            );
          }
        }
        setFormData(buildDefaultFormData());
        setPostAdmissionFeeDue(false);
        setShowAddModal(false);
      }
    } finally {
      setIsSavingStudent(false);
    }
  };

  const handleIssueTC = async (
    student: Student,
    reasonText: string = 'অভিভাবকের আবেদনক্রমে',
    acknowledgedDues: boolean = false
  ) => {
    if (!canManageStudents) {
      showToast('ছাড়পত্র (TC) ইস্যু করার অনুমতি আপনার নেই।', 'error');
      return;
    }
    const finalReason = reasonText.trim() || 'অভিভাবকের আবেদনক্রমে';
    const unpaidDue = getStudentUnpaidDues(invoices, student);
    const duesStatusText =
      unpaidDue > 0 ? `বকেয়া রয়েছে (৳${unpaidDue.toLocaleString('bn-BD')})` : 'হ্যাঁ (পরিশোধিত)';
    const classObj = classes.find((c) => c.id === student.class_id);
    const viewingGuardian = (guardians || []).find((g) => g.id === student.guardian_id);
    const className = classObj?.name_bn || student.class_id;

    const ok = await issueStudentTC(student.id, {
      reason: finalReason,
      unpaidDueAmount: unpaidDue,
      acknowledgedDues: unpaidDue > 0 ? Boolean(acknowledgedDues) : true,
    });
    if (!ok) return;

    setTcReason(finalReason);

    const todayIso = getLocalIsoDate();
    const tcSerial = `${institution.code || 'INST'}-TC-${todayIso.slice(0, 4)}-${student.student_id || Date.now().toString().slice(-4)}`;

    const docRes = await issueDocument({
      institution_id: student.institution_id || activeInstitutionId || institution.id || 'inst-001',
      document_type: 'Transfer Certificate',
      recipient_id: student.student_id,
      recipient_name: student.name_bn,
      class_or_designation: className,
      serial_no: tcSerial,
      issue_date: todayIso,
      status: 'Valid',
      meta_payload: {
        reason: finalReason,
        conduct: 'উত্তম ও চরিত্রবান',
        cleared_dues: duesStatusText,
        father_name: student.father_name || viewingGuardian?.father_name_bn || 'তথ্য নেই',
        mother_name: student.mother_name || viewingGuardian?.mother_name_bn || 'তথ্য নেই',
        class_name: className,
        roll_no: student.roll_no || '০১',
        address: student.present_address || institution.address_bn || institution.address || 'প্রযোজ্য নয়',
        mobile: student.guardian_mobile || student.mobile || '',
      },
      digital_signature_present: true,
    });
    setViewingTCDoc(docRes?.document || null);
    setViewingTCStudent({ ...student, status: 'transferred' });
    if (unpaidDue > 0) {
      showToast(
        `${student.name_bn}-এর ৳${unpaidDue.toLocaleString('bn-BD')} বকেয়া উল্লেখসহ ছাড়পত্র (TC) প্রস্তুত হয়েছে।`,
        'warning'
      );
    } else {
      showToast(`${student.name_bn} এর জন্য স্থানান্তরের ছাড়পত্র (TC) প্রস্তুত হয়েছে এবং স্ট্যাটাস আপডেট হয়েছে।`, 'success');
    }
  };

  return (
    <div id="student-list-print-area" className="space-y-6 animate-in fade-in duration-300">
      <StudentDirectoryHeaderAndTable
        institution={institution}
        totalStudentsCount={students.length}
        filteredStudentsCount={filteredStudents.length}
        paginatedStudents={paginatedStudents}
        classes={classes}
        departments={departments}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedClassFilter={selectedClassFilter}
        setSelectedClassFilter={setSelectedClassFilter}
        sortBy={sortBy}
        setSortBy={setSortBy}
        safePage={safePage}
        totalPages={totalPages}
        pageSize={pageSize}
        setPageSize={setPageSize}
        setCurrentPage={setCurrentPage}
        onExportCSV={() => exportStudentsToCSV(filteredStudents, classes, showToast)}
        onExportPDF={() => exportStudentsToPDF(filteredStudents, classes, showToast)}
        onOpenAddModal={() => setShowAddModal(true)}
        onOpenProfile={handleOpenProfile}
        onOpenEdit={(std) => {
          setEditingStudent(std);
          setShowEditModal(true);
        }}
        onOpenIdCard={handleOpenIdCard}
        onOpenTCConfirm={(std) => {
          setTcReason('অভিভাবকের আবেদনক্রমে');
          setTcConfirmTarget(std);
        }}
        canManageStudents={canManageStudents}
        canDeleteStudent={canDeleteStudent}
        onDeleteStudent={(std) => setDeleteTargetStudent(std)}
      />

      <StudentDocumentModals
        institution={institution}
        classes={classes}
        guardians={guardians}
        invoices={invoices}
        viewingStudent={viewingStudent}
        showProfileModal={showProfileModal}
        setShowProfileModal={setShowProfileModal}
        showIdCardModal={showIdCardModal}
        setShowIdCardModal={setShowIdCardModal}
        viewingTCStudent={viewingTCStudent}
        viewingTCDoc={viewingTCDoc}
        setViewingTCStudent={(std) => {
          setViewingTCStudent(std);
          if (!std) setViewingTCDoc(null);
        }}
        tcConfirmTarget={tcConfirmTarget}
        setTcConfirmTarget={setTcConfirmTarget}
        tcReason={tcReason}
        setTcReason={setTcReason}
        canManageStudents={canManageStudents}
        onOpenIdCard={handleOpenIdCard}
        onRequestTCConfirm={(std) => {
          setShowProfileModal(false);
          setTcReason('অভিভাবকের আবেদনক্রমে');
          setTcConfirmTarget(std);
        }}
        onIssueTC={handleIssueTC}
      />

      <StudentEditModal
        showEditModal={showEditModal}
        editingStudent={editingStudent}
        setEditingStudent={setEditingStudent}
        setShowEditModal={setShowEditModal}
        classes={classes}
        students={students}
        updateStudent={updateStudent}
        showToast={showToast}
      />

      <StudentAddModal
        showAddModal={showAddModal}
        setShowAddModal={setShowAddModal}
        formData={formData}
        setFormData={setFormData}
        classes={classes}
        students={students}
        isSavingStudent={isSavingStudent}
        postAdmissionFeeDue={postAdmissionFeeDue}
        setPostAdmissionFeeDue={setPostAdmissionFeeDue}
        onSaveNewStudent={handleSaveNewStudent}
      />

      <DeleteConfirmModal
        isOpen={Boolean(deleteTargetStudent)}
        title="শিক্ষার্থী প্রোফাইল ডিলিট নিশ্চিত করুন"
        targetName={deleteTargetStudent?.name_bn || ''}
        targetId={deleteTargetStudent?.student_id}
        targetSubtitle={
          deleteTargetStudent
            ? `${classes.find((c) => c.id === deleteTargetStudent.class_id)?.name_bn || deleteTargetStudent.class_id || ''} · রোল: ${deleteTargetStudent.roll_no || ''}`
            : undefined
        }
        entityLabel="শিক্ষার্থী প্রোফাইল ও পোর্টাল লগইন"
        onClose={() => setDeleteTargetStudent(null)}
        onConfirm={async ({ reason }) => {
          if (deleteTargetStudent) {
            await deleteStudent(deleteTargetStudent.id, reason);
          }
        }}
      />
    </div>
  );
};
