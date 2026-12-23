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
import {
  canDeleteTarget,
  canManageUserTarget,
  hasDeleteAuthority,
  isSelfTarget,
} from '../../utils/deletePermissions';
import { isUserAuthorizedForView } from '../../utils/examRoleGuards';
import { fetchWithAuthRetry } from '../../utils/safeStorage';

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
  const [revealedPins, setRevealedPins] = useState<Record<string, string>>({});
  const [revealingUserKey, setRevealingUserKey] = useState<string | null>(null);

  useEffect(() => {
    setSelectedInstitutionFilter((prev) => (isSuperAdmin && prev === 'all' ? 'all' : currentInstId));
  }, [currentInstId, isSuperAdmin]);

  const effectiveInstFilter = isSuperAdmin ? selectedInstitutionFilter : currentInstId;

  useEffect(() => {
    setRevealedPins({});
  }, [effectiveInstFilter]);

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

  const actorContext = useMemo(
    () => ({
      currentUserDetails,
      currentUserRole,
      currentUserRoles,
      activeInstitutionId: currentInstId,
    }),
    [currentUserDetails, currentUserRole, currentUserRoles, currentInstId]
  );

  const hasTopAdminAuthority = useMemo(() => hasDeleteAuthority(actorContext), [actorContext]);

  const toTargetDescriptor = (user: any) => ({
    id: user.id,
    username: user.username,
    displayId: user.displayId,
    email: user.email,
    role: user.role,
    roles: user.roles,
    institution_id: user.institution_id || currentInstId,
    type: user.type,
  });

  const canManageUser = (user: any): boolean => {
    return canManageUserTarget(actorContext, toTargetDescriptor(user)).allowed;
  };

  const canDeleteUser = (user: any): boolean => {
    return canDeleteTarget(actorContext, toTargetDescriptor(user)).allowed;
  };

  const isSelectedUserSelf = useMemo(() => {
    if (!selectedUser || !currentUserDetails) return false;
    return isSelfTarget(actorContext, toTargetDescriptor(selectedUser));
  }, [selectedUser, currentUserDetails, actorContext]);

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
    const check = canManageUserTarget(actorContext, toTargetDescriptor(user));
    if (!check.allowed) {
      showToast(check.reason || 'এই একাউন্ট পরিবর্তন করার অনুমতি আপনার নেই।', 'error');
      return;
    }
    setSelectedUser(user);
  };

  const handleToggleStatusQuick = async (user: any) => {
    const isCurrentlyActive = user.status === 'Active' || user.status === 'active';
    const check = canManageUserTarget(actorContext, toTargetDescriptor(user), {
      forDeactivate: isCurrentlyActive,
    });
    if (!check.allowed) {
      showToast(check.reason || 'এই একাউন্টের স্ট্যাটাস পরিবর্তন করার অনুমতি আপনার নেই।', 'error');
      return;
    }
    const newStatus = isCurrentlyActive ? 'inactive' : 'active';

    if (user.type === 'teacher') await updateTeacher(user.id, { status: newStatus });
    else if (user.type === 'staff') await updateStaff(user.id, { status: newStatus });
    else if (user.type === 'student') await updateStudent(user.id, { status: newStatus });
    else if (user.type === 'custom') updateCustomUser(user.id, { status: newStatus });

    addAuditLog(
      'UPDATE',
      'USER_STATUS',
      user.displayId || user.id,
      `ইউজার "${user.name || user.displayId}"-এর একাউন্ট ${newStatus === 'active' ? 'সক্রিয়' : 'স্থগিত'} করা হয়েছে।`,
      { severity: 'medium', compliance_tag: 'ACCOUNT_STATUS_TOGGLE' }
    );
    showToast(`একাউন্ট ${newStatus === 'active' ? 'সক্রিয়' : 'স্থগিত'} করা হয়েছে`, 'info');
  };

  const handleRevealUserPin = async (user: any): Promise<string | null> => {
    const rowKey = user.uid || `${user.type}-${user.id}-${user.displayId}`;
    const isTargetSuper = user.role === 'super_admin' || user.roles?.includes('super_admin');
    if (isTargetSuper) {
      showToast('সুপার অ্যাডমিন অ্যাকাউন্টের পাসওয়ার্ড প্রদর্শন সুরক্ষিত ও নিষিদ্ধ।', 'warning');
      return null;
    }
    const check = canManageUserTarget(actorContext, toTargetDescriptor(user));
    if (!check.allowed) {
      showToast(check.reason || 'এই অ্যাকাউন্টের পিন/পাসওয়ার্ড দেখার অনুমতি আপনার নেই।', 'error');
      return null;
    }
    const targetInst = user.institution_id || currentInstId;
    setRevealingUserKey(rowKey);
    try {
      const res = await fetchWithAuthRetry(
        '/api/auth/credentials/reveal',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetUserId: user.id,
            displayId: user.displayId,
            institution_id: targetInst,
          }),
        },
        targetInst
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data?.credential) {
        showToast(data?.error || 'বর্তমান পিন/পাসওয়ার্ড উদ্ধার করা যায়নি।', 'error');
        return null;
      }
      setRevealedPins((prev) => ({ ...prev, [rowKey]: String(data.credential) }));
      return String(data.credential);
    } catch {
      showToast('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।', 'error');
      return null;
    } finally {
      setRevealingUserKey(null);
    }
  };

  const handleHideUserPin = (user: any) => {
    const rowKey = user.uid || `${user.type}-${user.id}-${user.displayId}`;
    setRevealedPins((prev) => {
      const next = { ...prev };
      delete next[rowKey];
      return next;
    });
  };

  const handleCopyUserPin = async (pin: string, userName?: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(pin);
        showToast(`${userName ? `${userName}-এর ` : ''}পিন/পাসওয়ার্ড কপি করা হয়েছে।`, 'success');
      }
    } catch {
      showToast('কপি করা যায়নি, অনুগ্রহ করে ম্যানুয়ালি কপি করুন।', 'warning');
    }
  };

  const handleOpenPasswordResetModal = (user: any) => {
    const check = canManageUserTarget(actorContext, toTargetDescriptor(user));
    if (!check.allowed) {
      showToast(check.reason || 'এই একাউন্টের পাসওয়ার্ড রিসেট করার অনুমতি আপনার নেই।', 'error');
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
        canManageUser={canManageUser}
        canDeleteUser={canDeleteUser}
        revealedPins={revealedPins}
        revealingUserKey={revealingUserKey}
        onRevealUserPin={handleRevealUserPin}
        onHideUserPin={handleHideUserPin}
        onCopyUserPin={handleCopyUserPin}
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
        onRevealCurrentPin={handleRevealUserPin}
        onPasswordUpdated={(user, newPin) => {
          const rowKey = user.uid || `${user.type}-${user.id}-${user.displayId}`;
          setRevealedPins((prev) => (prev[rowKey] ? { ...prev, [rowKey]: newPin } : prev));
        }}
        sendSMSNotification={sendSMSNotification}
        showToast={showToast}
      />

      {/* MODAL 2: AUTO USERS CREATION & CREDENTIALS SHEET */}
      <AutoUserGeneratorModal
        isOpen={showAutoUserModal}
        onClose={() => setShowAutoUserModal(false)}
        institution={institution}
        activeInstitutionId={effectiveInstFilter === 'all' ? currentInstId : effectiveInstFilter}
        isMadrasa={isMadrasa}
        teachers={scopedTeachers}
        staffList={scopedStaff}
        students={scopedStudents}
        batchResetPasswords={batchResetPasswords}
        sendSMSNotification={sendSMSNotification}
        showToast={showToast}
      />

      {/* MODAL 3: MANUAL USER CREATION */}
      <CreateManualUserModal
        isOpen={showCreateUserModal}
        onClose={() => setShowCreateUserModal(false)}
        institution={institution}
        activeInstitutionId={effectiveInstFilter === 'all' ? currentInstId : effectiveInstFilter}
        isSuperAdmin={isSuperAdmin}
        hasTopAdminAuthority={hasTopAdminAuthority}
        isMadrasa={isMadrasa}
        teachers={scopedTeachers}
        staffList={scopedStaff}
        students={scopedStudents}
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
        hasTopAdminAuthority={hasTopAdminAuthority}
        isSelf={isSelectedUserSelf}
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
