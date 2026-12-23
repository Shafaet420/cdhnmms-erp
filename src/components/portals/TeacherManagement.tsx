import React, { useState, useEffect } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { IssuedDocument, Teacher, Staff } from '../../types';
import { PayrollManagementTab } from './PayrollManagementTab';
import { TeacherProxyEnginePortal } from './TeacherProxyEnginePortal';
import { TeacherDirectoryTab } from './teacher-management/TeacherDirectoryTab';
import { StaffDirectoryTab } from './teacher-management/StaffDirectoryTab';
import { AddTeacherStaffModal } from './teacher-management/AddTeacherStaffModal';
import { EditTeacherModal } from './teacher-management/EditTeacherModal';
import { EditStaffModal } from './teacher-management/EditStaffModal';
import { TeacherDocumentsModals } from './teacher-management/TeacherDocumentsModals';
import { DeleteConfirmModal } from '../common/DeleteConfirmModal';
import {
  canDeleteTarget,
  getLocalIsoDate,
  hasStaffManagementAuthority,
  hasSensitiveHrAuthority,
  hasPayrollViewAuthority,
} from '../../utils/deletePermissions';
import { Users, Plus, Search, DollarSign } from 'lucide-react';

export const TeacherManagement: React.FC = () => {
  const {
    issueDocument,
    showToast,
    currentView,
    institution,
    activeInstitutionId,
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
  } = useERP();
  const { teachers, staffList, classes, subjects, addTeacher, updateTeacher, deleteTeacher, addStaff, updateStaff, deleteStaff } = useAcademic();
  const isMadrasa = !institution.category || ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(institution.category);
  const [activeTab, setActiveTab] = useState<'teachers' | 'staff' | 'payroll' | 'proxy'>(currentView === 'payroll' ? 'payroll' : 'teachers');

  useEffect(() => {
    if (currentView === 'payroll') {
      setActiveTab('payroll');
    }
  }, [currentView]);

  const [modalType, setModalType] = useState<'teacher' | 'staff'>('teacher');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [selectedTeacherForCert, setSelectedTeacherForCert] = useState<Teacher | null>(null);
  const [selectedTeacherCertDoc, setSelectedTeacherCertDoc] = useState<IssuedDocument | null>(null);
  const [selectedTeacherForIdCard, setSelectedTeacherForIdCard] = useState<Teacher | null>(null);
  const [selectedStaffForIdCard, setSelectedStaffForIdCard] = useState<Staff | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<
    { type: 'teacher'; record: Teacher } | { type: 'staff'; record: Staff } | null
  >(null);

  const actorContext = {
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    activeInstitutionId: activeInstitutionId || institution.id || 'inst-001',
  };

  const canManageHR = hasStaffManagementAuthority(actorContext);
  const canViewSensitiveHR = hasSensitiveHrAuthority(actorContext);
  const canViewPayrollTab = hasPayrollViewAuthority(actorContext);

  const actorIdentifiers = new Set<string>(
    [
      currentUserDetails?.id,
      (currentUserDetails as any)?.username,
      currentUserDetails?.mobile,
      (currentUserDetails as any)?.email,
    ]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase())
  );

  useEffect(() => {
    if (activeTab === 'payroll' && !canViewPayrollTab) {
      setActiveTab('teachers');
    } else if (activeTab === 'proxy' && !canManageHR) {
      setActiveTab('teachers');
    }
  }, [activeTab, canViewPayrollTab, canManageHR]);

  const deleteActor = actorContext;

  const canDeleteTeacher = (t: Teacher) =>
    canDeleteTarget(deleteActor, {
      id: t.id,
      teacher_id: t.teacher_id,
      email: t.email,
      role: t.role || 'teacher',
      roles: t.roles,
      institution_id: t.institution_id,
      type: 'teacher',
    }).allowed;

  const canDeleteStaff = (s: Staff) =>
    canDeleteTarget(deleteActor, {
      id: s.id,
      employee_id: s.employee_id,
      email: s.email,
      role: s.role || 'office_staff',
      roles: s.roles,
      institution_id: s.institution_id,
      type: 'staff',
    }).allowed;

  const normalizedQuery = (searchQuery || '').trim().toLowerCase();

  const filteredTeachers = teachers.filter(
    (t) =>
      !normalizedQuery ||
      (t.name_bn || '').toLowerCase().includes(normalizedQuery) ||
      (t.name_en || '').toLowerCase().includes(normalizedQuery) ||
      (t.teacher_id || '').toLowerCase().includes(normalizedQuery) ||
      (t.legacy_teacher_id || '').toLowerCase().includes(normalizedQuery) ||
      (t.mobile || '').toLowerCase().includes(normalizedQuery) ||
      (t.designation || '').toLowerCase().includes(normalizedQuery) ||
      (t.qualification || '').toLowerCase().includes(normalizedQuery) ||
      (t.department || '').toLowerCase().includes(normalizedQuery)
  );

  const filteredStaff = staffList.filter(
    (s) =>
      !normalizedQuery ||
      (s.name_bn || '').toLowerCase().includes(normalizedQuery) ||
      (s.name_en || '').toLowerCase().includes(normalizedQuery) ||
      (s.employee_id || '').toLowerCase().includes(normalizedQuery) ||
      (s.legacy_employee_id || '').toLowerCase().includes(normalizedQuery) ||
      (s.mobile || '').toLowerCase().includes(normalizedQuery) ||
      (s.designation || '').toLowerCase().includes(normalizedQuery) ||
      (s.department || '').toLowerCase().includes(normalizedQuery)
  );

  const handleGenerateExperienceCert = async (teacher: Teacher) => {
    const todayIso = getLocalIsoDate();
    const certSerial = `${institution.code || 'INST'}-EXP-${institution.current_session || todayIso.slice(0, 4)}-${teacher.teacher_id}`;
    setSelectedTeacherCertDoc(null);
    setSelectedTeacherForCert(teacher);
    const docRes = await issueDocument({
      institution_id: teacher.institution_id,
      document_type: 'Experience Certificate',
      recipient_id: teacher.teacher_id,
      recipient_name: teacher.name_bn,
      class_or_designation: teacher.designation,
      serial_no: certSerial,
      issue_date: todayIso,
      status: 'Valid',
      meta_payload: {
        department: teacher.department,
        experience_years: `${teacher.experience_years} বছর`,
        joining_date: teacher.joining_date,
        conduct: 'অত্যন্ত নিষ্ঠাবান ও দক্ষ',
      },
      digital_signature_present: true,
    });
    if (docRes?.document) {
      setSelectedTeacherCertDoc(docRes.document);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              শিক্ষক ও কর্মকর্তা-কর্মচারী ব্যবস্থাপনা (Faculty & Staff)
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            মোট {isMadrasa ? 'উস্তাদ ও শিক্ষক' : 'শিক্ষক'}: <strong className="text-emerald-600">{teachers.length} জন</strong> | অফিস স্টাফ: <strong>{staffList.length} জন</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full min-w-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-700 rounded-xl overflow-x-auto no-scrollbar max-w-full">
            <button
              onClick={() => setActiveTab('teachers')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'teachers'
                  ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {isMadrasa ? 'শিক্ষক / উস্তাদবৃন্দ' : 'শিক্ষকবৃন্দ'} ({teachers.length})
            </button>
            <button
              onClick={() => setActiveTab('staff')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'staff'
                  ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              কর্মকর্তা ও স্টাফ ({staffList.length})
            </button>
            {canViewPayrollTab && (
              <button
                onClick={() => setActiveTab('payroll')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeTab === 'payroll'
                    ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <DollarSign className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>বেতন ও পে-স্লিপ</span>
              </button>
            )}
            {canManageHR && (
              <button
                onClick={() => setActiveTab('proxy')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'proxy'
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-indigo-600 dark:text-indigo-300'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>বিকল্প ক্লাস ইঞ্জিন</span>
              </button>
            )}
          </div>

          {canManageHR && activeTab !== 'payroll' && activeTab !== 'proxy' && (
            <button
              onClick={() => {
                setModalType(activeTab === 'teachers' ? 'teacher' : 'staff');
                setShowAddModal(true);
              }}
              className="px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{activeTab === 'teachers' ? 'নতুন শিক্ষক যোগ' : 'নতুন স্টাফ যোগ'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Search Bar for teachers and staff tabs */}
      {activeTab !== 'payroll' && activeTab !== 'proxy' && (
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs flex items-center gap-3">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="শিক্ষক বা স্টাফের নাম, পদবী, মোবাইল অথবা আইডি দিয়ে খুঁজুন..."
            className="w-full text-xs sm:text-sm bg-transparent border-0 focus:outline-hidden text-slate-900 dark:text-white placeholder-slate-400"
          />
        </div>
      )}

      {/* 3. Payroll Tab */}
      {activeTab === 'payroll' && canViewPayrollTab && <PayrollManagementTab />}

      {/* 4. Proxy Engine Tab */}
      {activeTab === 'proxy' && canManageHR && <TeacherProxyEnginePortal />}

      {/* Teachers Grid */}
      {activeTab === 'teachers' && (
        <TeacherDirectoryTab
          teachers={filteredTeachers}
          canManageHR={canManageHR}
          canViewSensitiveHR={canViewSensitiveHR}
          actorIdentifiers={actorIdentifiers}
          onEdit={setEditingTeacher}
          canDeleteTeacher={canDeleteTeacher}
          onDelete={(tch) => setDeleteTarget({ type: 'teacher', record: tch })}
          onSelectIdCard={setSelectedTeacherForIdCard}
          onGenerateCert={handleGenerateExperienceCert}
        />
      )}

      {/* Staff Table */}
      {activeTab === 'staff' && (
        <StaffDirectoryTab
          staffList={filteredStaff}
          canManageHR={canManageHR}
          canViewSensitiveHR={canViewSensitiveHR}
          actorIdentifiers={actorIdentifiers}
          onEdit={setEditingStaff}
          canDeleteStaff={canDeleteStaff}
          onDelete={(stf) => setDeleteTarget({ type: 'staff', record: stf })}
          onSelectIdCard={setSelectedStaffForIdCard}
        />
      )}

      {/* Add Teacher / Staff Modal */}
      {showAddModal && canManageHR && (
        <AddTeacherStaffModal
          modalType={modalType}
          onChangeModalType={setModalType}
          isMadrasa={isMadrasa}
          institution={institution}
          activeInstitutionId={activeInstitutionId}
          classes={classes}
          subjects={subjects}
          canEditSensitiveHr={canViewSensitiveHR}
          onAddTeacher={addTeacher}
          onAddStaff={addStaff}
          showToast={showToast}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {/* Experience Certificate & ID Card Modals */}
      <TeacherDocumentsModals
        institution={institution}
        selectedTeacherForCert={selectedTeacherForCert}
        selectedTeacherCertDoc={selectedTeacherCertDoc}
        selectedTeacherForIdCard={selectedTeacherForIdCard}
        selectedStaffForIdCard={selectedStaffForIdCard}
        onCloseCert={() => {
          setSelectedTeacherForCert(null);
          setSelectedTeacherCertDoc(null);
        }}
        onCloseIdCard={() => setSelectedTeacherForIdCard(null)}
        onCloseStaffIdCard={() => setSelectedStaffForIdCard(null)}
      />

      {/* Edit Teacher Modal */}
      {editingTeacher && canManageHR && (
        <EditTeacherModal
          teacher={editingTeacher}
          isMadrasa={isMadrasa}
          canEditSensitiveHr={canViewSensitiveHR}
          onSave={updateTeacher}
          showToast={showToast}
          onClose={() => setEditingTeacher(null)}
        />
      )}

      {/* Edit Staff Modal */}
      {editingStaff && canManageHR && (
        <EditStaffModal
          staff={editingStaff}
          canEditSensitiveHr={canViewSensitiveHR}
          onSave={updateStaff}
          showToast={showToast}
          onClose={() => setEditingStaff(null)}
        />
      )}

      {/* Confirm Soft-Delete Modal (Teacher / Staff) */}
      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget?.type === 'teacher' ? 'শিক্ষক প্রোফাইল ডিলিট নিশ্চিতকরণ' : 'স্টাফ প্রোফাইল ডিলিট নিশ্চিতকরণ'}
        entityLabel={deleteTarget?.type === 'teacher' ? 'শিক্ষক / ফ্যাকাল্টি প্রোফাইল' : 'কর্মকর্তা / অফিস স্টাফ প্রোফাইল'}
        targetName={deleteTarget?.record?.name_bn || deleteTarget?.record?.name_en || ''}
        targetId={
          deleteTarget?.type === 'teacher'
            ? deleteTarget.record.teacher_id
            : deleteTarget?.record?.employee_id
        }
        targetSubtitle={
          deleteTarget
            ? `${deleteTarget.record.designation || ''}${deleteTarget.record.department ? ` · ${deleteTarget.record.department}` : ''}`
            : ''
        }
        onClose={() => setDeleteTarget(null)}
        onConfirm={async ({ reason }) => {
          if (!deleteTarget) return;
          if (deleteTarget.type === 'teacher') {
            await deleteTeacher(deleteTarget.record.id, reason || undefined);
          } else {
            await deleteStaff(deleteTarget.record.id, reason || undefined);
          }
        }}
      />
    </div>
  );
};
