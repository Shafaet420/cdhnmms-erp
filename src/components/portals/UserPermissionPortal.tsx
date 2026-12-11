import React, { useEffect, useMemo, useState } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { UserRole } from '../../types';
import { ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { buildUnifiedUserList } from './user-permission/rbacMetadata';
import { UserDirectoryTab, UserDirectoryTable } from './user-permission/UserDirectoryTable';
import { PasswordResetModal } from './user-permission/PasswordResetModal';
import { AutoUserGeneratorModal } from './user-permission/AutoUserGeneratorModal';
import { CreateManualUserModal } from './user-permission/CreateManualUserModal';
import { EditUserRolesModal } from './user-permission/EditUserRolesModal';
import { DeleteConfirmModal, DeleteModeOption } from '../common/DeleteConfirmModal';
import { AccessDeniedShield } from '../common/AccessDeniedShield';
import { canDeleteTarget } from '../../utils/deletePermissions';
import { isUserAuthorizedForView } from '../../utils/examRoleGuards';

export const UserPermissionPortal: React.FC = () => {
  const {
    showToast,
    addAuditLog,
    sendSMSNotification,
    userPasswords,
    resetUserPassword,
    batchResetPasswords,
    customUsers,
    addCustomUser,
    updateCustomUser,
    deleteCustomUser,
    revokeEntityLoginAccess,
    institution,
    institutions,
    activeInstitutionId,
    currentUserRole,
    currentUserRoles,
    currentUserDetails,
  } = useERP();

  const isSuperAdmin = Boolean(
    currentUserDetails &&
      ((Array.isArray(currentUserDetails.roles) && currentUserDetails.roles.includes('super_admin')) ||
        currentUserDetails.role === 'super_admin' ||
        (currentUserDetails.type === 'admin' && currentUserDetails.id === 'admin'))
  );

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

  const {
    teachers,
    allTeachers,
    staffList,
    allStaff,
    students,
    allStudents,
    classes,
    subjects,
    updateTeacher,
    updateStaff,
    updateStudent,
    addTeacher,
    addStaff,
    addStudent,
    deleteTeacher,
    deleteStaff,
    deleteStudent,
  } = useAcademic();

  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<UserDirectoryTab>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [showResetModal, setShowResetModal] = useState<boolean>(false);
  const [resetTargetUser, setResetTargetUser] = useState<any | null>(null);
  const [showAutoUserModal, setShowAutoUserModal] = useState<boolean>(false);
  const [showCreateUserModal, setShowCreateUserModal] = useState<boolean>(false);
  const [deleteTargetUser, setDeleteTargetUser] = useState<any | null>(null);

  const currentInstId = activeInstitutionId || institution.id || 'inst-001';
  const [selectedInstitutionFilter, setSelectedInstitutionFilter] = useState<string>(currentInstId);

  useEffect(() => {
    setSelectedInstitutionFilter((prev) => (isSuperAdmin && prev === 'all' ? 'all' : currentInstId));
  }, [currentInstId, isSuperAdmin]);

  const effectiveInstFilter = isSuperAdmin ? selectedInstitutionFilter : currentInstId;

  const scopedTeachers = useMemo(() => {
    if (!isSuperAdmin) return teachers;
    if (effectiveInstFilter === 'all') return allTeachers;
    return allTeachers.filter((t) => (t.institution_id || 'inst-001') === effectiveInstFilter);
  }, [isSuperAdmin, effectiveInstFilter, teachers, allTeachers]);

  const scopedStaff = useMemo(() => {
    if (!isSuperAdmin) return staffList;
    if (effectiveInstFilter === 'all') return allStaff;
    return allStaff.filter((s) => (s.institution_id || 'inst-001') === effectiveInstFilter);
  }, [isSuperAdmin, effectiveInstFilter, staffList, allStaff]);

  const scopedStudents = useMemo(() => {
    if (!isSuperAdmin) return students;
    if (effectiveInstFilter === 'all') return allStudents;
    return allStudents.filter((s) => (s.institution_id || 'inst-001') === effectiveInstFilter);
  }, [isSuperAdmin, effectiveInstFilter, students, allStudents]);

  const allUsers = useMemo(
    () =>
      buildUnifiedUserList({
        teachers: scopedTeachers,
        staffList: scopedStaff,
        students: scopedStudents,
        classes,
        customUsers: customUsers || [],
        isSuperAdmin,
        currentInstId: effectiveInstFilter,
        institutions: institutions || [],
      }),
    [scopedTeachers, scopedStaff, scopedStudents, classes, customUsers, isSuperAdmin, effectiveInstFilter, institutions]
  );

  const canDeleteUser = (user: any): boolean => {
    return canDeleteTarget(
      {
        currentUserDetails,
        currentUserRole,
        currentUserRoles,
        activeInstitutionId: currentInstId,
      },
      {
        id: user.id,
        username: user.username,
        displayId: user.displayId,
        email: user.email,
        role: user.role,
        roles: user.roles,
        institution_id: user.institution_id || currentInstId,
        type: user.type,
      }
    ).allowed;
  };

  const handleConfirmDeleteUser = async ({ mode, reason }: { mode: DeleteModeOption; reason: string }) => {
    if (!deleteTargetUser) return;
    if (deleteTargetUser.type === 'custom') {
      await deleteCustomUser(deleteTargetUser.id, reason);
      return;
    }

    if (mode === 'login_only') {
      const ok = await revokeEntityLoginAccess({
        entityType: deleteTargetUser.type,
        id: deleteTargetUser.id,
        displayId: deleteTargetUser.displayId,
        name: deleteTargetUser.name,
        mobile: deleteTargetUser.mobile,
        email: deleteTargetUser.email,
        institution_id: deleteTargetUser.institution_id,
        reason,
      });
      if (ok) {
        if (deleteTargetUser.type === 'teacher') {
          updateTeacher(deleteTargetUser.id, { login_disabled: true });
        } else if (deleteTargetUser.type === 'staff') {
          updateStaff(deleteTargetUser.id, { login_disabled: true });
        } else if (deleteTargetUser.type === 'student') {
          await updateStudent(deleteTargetUser.id, { login_disabled: true });
        }
      }
      return;
    }

    if (deleteTargetUser.type === 'teacher') {
      await deleteTeacher(deleteTargetUser.id, reason);
    } else if (deleteTargetUser.type === 'staff') {
      await deleteStaff(deleteTargetUser.id, reason);
    } else if (deleteTargetUser.type === 'student') {
      await deleteStudent(deleteTargetUser.id, reason);
    }
  };

  const filteredUsers = useMemo(() => {
    return allUsers.filter((u) => {
      if (activeTab === 'teachers' && u.type !== 'teacher') return false;
      if (activeTab === 'staff' && u.type !== 'staff') return false;
      if (activeTab === 'students' && u.type !== 'student') return false;
      if (activeTab === 'admins' && u.type !== 'custom' && u.role !== 'super_admin' && u.role !== 'institution_admin') {
        return false;
      }

      if (roleFilter !== 'all') {
        const hasRole = u.roles?.includes(roleFilter as UserRole) || u.role === roleFilter;
        if (!hasRole) return false;
      }

      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchesId = u.displayId?.toLowerCase().includes(query);
        const matchesName = u.name?.toLowerCase().includes(query) || u.nameEn?.toLowerCase().includes(query);
        const matchesMobile = u.mobile?.includes(query);
        return matchesId || matchesName || matchesMobile;
      }
      return true;
    });
  }, [allUsers, activeTab, roleFilter, searchTerm]);

  const handleOpenEditModal = (user: any) => {
    if ((user.role === 'super_admin' || user.roles?.includes('super_admin')) && !isSuperAdmin) {
      showToast('সুপার অ্যাডমিন একাউন্ট শুধুমাত্র সুপার অ্যাডমিন পরিবর্তন করতে পারেন।', 'error');
      return;
    }
    setSelectedUser(user);
  };

  const handleToggleStatusQuick = (user: any) => {
    if ((user.role === 'super_admin' || user.roles?.includes('super_admin')) && !isSuperAdmin) {
      showToast('সুপার অ্যাডমিন একাউন্ট স্থগিত বা সক্রিয় করার অনুমতি নেই।', 'error');
      return;
    }
    const isCurrentlyActive = user.status === 'Active' || user.status === 'active';
    const newStatus = isCurrentlyActive ? 'inactive' : 'active';

    if (user.type === 'teacher') updateTeacher(user.id, { status: newStatus });
    else if (user.type === 'staff') updateStaff(user.id, { status: newStatus });
    else if (user.type === 'student') updateStudent(user.id, { status: newStatus });
    else if (user.type === 'custom') updateCustomUser(user.id, { status: newStatus });

    showToast(`একাউন্ট ${newStatus === 'active' ? 'সক্রিয়' : 'স্থগিত'} করা হয়েছে`, 'info');
  };

  const handleOpenPasswordResetModal = (user: any) => {
    if ((user.role === 'super_admin' || user.roles?.includes('super_admin')) && !isSuperAdmin) {
      showToast('সুপার অ্যাডমিন পাসওয়ার্ড শুধুমাত্র সুপার অ্যাডমিন রিসেট করতে পারেন।', 'error');
      return;
    }
    if (user.login_disabled) {
      showToast('এই অ্যাকাউন্টের লগইন এক্সেস বাতিল করা আছে। পুনরায় চালু করতে রিসাইকেল বিন থেকে পুনরুদ্ধার করুন।', 'warning');
      return;
    }
    setResetTargetUser(user);
    setShowResetModal(true);
  };

  if (
    !isUserAuthorizedForView(
      'user_permissions',
      currentUserRole,
      currentUserRoles,
      currentUserDetails
    )
  ) {
    return (
      <AccessDeniedShield
        attemptedView="user_permissions"
        userRole={currentUserRole}
        userRoles={currentUserRoles}
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-emerald-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-8 w-64 h-64 bg-white/5 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="p-3.5 bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 shadow-inner">
              <ShieldCheck className="w-9 h-9 text-indigo-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">ইউজার, রোল ও নিরাপত্তা ম্যানেজার</h1>
                <span className="bg-emerald-500/20 text-emerald-300 text-xs font-semibold px-2.5 py-0.5 rounded-full border border-emerald-400/30">
                  Granular RBAC Engine
                </span>
              </div>
              <p className="text-indigo-200 text-sm mt-1.5 max-w-2xl leading-relaxed">
                অটো অথবা ম্যানুয়ালি ইউজার তৈরি করুন, মাল্টি-রোল ও পারমিশন নির্ধারণ করুন এবং এক ক্লিকে যেকোনো ইউজারের পাসওয়ার্ড রিসেট করুন।
              </p>
            </div>
          </div>

          {/* Quick Action Buttons in Banner */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => setShowAutoUserModal(true)}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-900 transition-all flex items-center gap-2 shadow-md hover:scale-105 active:scale-95"
            >
              <Sparkles className="w-4 h-4 text-slate-950" />
              <span>অটো ইউজার তৈরি</span>
            </button>

            <button
              onClick={() => setShowCreateUserModal(true)}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white text-indigo-900 hover:bg-indigo-50 transition-all flex items-center gap-2 shadow-md hover:scale-105 active:scale-95"
            >
              <UserPlus className="w-4 h-4 text-indigo-700" />
              <span>ম্যানুয়ালি ইউজার তৈরি</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Directory Table & Filters */}
      <UserDirectoryTable
        allUsers={allUsers}
        filteredUsers={filteredUsers}
        teachersCount={scopedTeachers.length}
        staffCount={scopedStaff.length}
        studentsCount={scopedStudents.length}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        roleFilter={roleFilter}
        setRoleFilter={setRoleFilter}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        isSuperAdmin={isSuperAdmin}
        institutions={institutions || []}
        selectedInstitutionFilter={effectiveInstFilter}
        setSelectedInstitutionFilter={setSelectedInstitutionFilter}
        userPasswords={userPasswords}
        canDeleteUser={canDeleteUser}
        onOpenPasswordReset={handleOpenPasswordResetModal}
        onOpenEditRoles={handleOpenEditModal}
        onToggleStatusQuick={handleToggleStatusQuick}
        onRequestDeleteUser={(u) => setDeleteTargetUser(u)}
      />

      {/* MODAL 1: PASSWORD RESET */}
      <PasswordResetModal
        isOpen={showResetModal}
        resetTargetUser={resetTargetUser}
        onClose={() => setShowResetModal(false)}
        institution={institution}
        isMadrasa={isMadrasa}
        resetUserPassword={resetUserPassword}
        sendSMSNotification={sendSMSNotification}
        showToast={showToast}
      />

      {/* MODAL 2: AUTO USERS CREATION & CREDENTIALS SHEET */}
      <AutoUserGeneratorModal
        isOpen={showAutoUserModal}
        onClose={() => setShowAutoUserModal(false)}
        institution={institution}
        isMadrasa={isMadrasa}
        teachers={teachers}
        staffList={staffList}
        students={students}
        batchResetPasswords={batchResetPasswords}
        sendSMSNotification={sendSMSNotification}
        showToast={showToast}
      />

      {/* MODAL 3: MANUAL USER CREATION */}
      <CreateManualUserModal
        isOpen={showCreateUserModal}
        onClose={() => setShowCreateUserModal(false)}
        institution={institution}
        activeInstitutionId={activeInstitutionId}
        isSuperAdmin={isSuperAdmin}
        isMadrasa={isMadrasa}
        teachers={teachers}
        staffList={staffList}
        students={students}
        classes={classes}
        subjects={subjects || []}
        customUsers={customUsers || []}
        addTeacher={addTeacher}
        addStaff={addStaff}
        addStudent={addStudent}
        addCustomUser={addCustomUser}
        resetUserPassword={resetUserPassword}
        sendSMSNotification={sendSMSNotification}
        showToast={showToast}
      />

      {/* MODAL 4: ROLES & PERMISSIONS GRANULAR CONFIGURATION */}
      <EditUserRolesModal
        selectedUser={selectedUser}
        onClose={() => setSelectedUser(null)}
        isSuperAdmin={isSuperAdmin}
        institution={institution}
        currentUserRole={currentUserRole}
        updateTeacher={updateTeacher}
        updateStaff={updateStaff}
        updateStudent={updateStudent}
        updateCustomUser={updateCustomUser}
        addAuditLog={addAuditLog}
        showToast={showToast}
      />

      {/* MODAL 5: SAFE DELETE CONFIRMATION (WITH DUAL-MODE CHOICE) */}
      <DeleteConfirmModal
        isOpen={Boolean(deleteTargetUser)}
        title="ইউজার / প্রোফাইল ডিলিট নিশ্চিত করুন"
        targetName={deleteTargetUser?.name || ''}
        targetId={deleteTargetUser?.displayId}
        targetSubtitle={
          deleteTargetUser?.institutionName && effectiveInstFilter === 'all'
            ? `${deleteTargetUser?.designation || ''} · ${deleteTargetUser.institutionName}`
            : deleteTargetUser?.designation
        }
        entityLabel={
          deleteTargetUser?.type === 'teacher'
            ? 'শিক্ষক অ্যাকাউন্ট ও প্রোফাইল'
            : deleteTargetUser?.type === 'staff'
            ? 'কর্মকর্তা / কর্মচারী অ্যাকাউন্ট ও প্রোফাইল'
            : deleteTargetUser?.type === 'student'
            ? 'শিক্ষার্থী অ্যাকাউন্ট ও প্রোফাইল'
            : 'সিস্টেম ইউজার অ্যাকাউন্ট'
        }
        allowLoginOnlyChoice={Boolean(deleteTargetUser && deleteTargetUser.type !== 'custom')}
        isLoginAlreadyDisabled={Boolean(deleteTargetUser?.login_disabled)}
        onClose={() => setDeleteTargetUser(null)}
        onConfirm={handleConfirmDeleteUser}
      />
    </div>
  );
};

export default UserPermissionPortal;
