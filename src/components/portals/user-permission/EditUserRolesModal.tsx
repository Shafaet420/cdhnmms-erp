import React, { useEffect, useState } from 'react';
import {
  CheckSquare,
  Key,
  Layers,
  Save,
  ShieldCheck,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { UserRole } from '../../../types';
import { PERMISSION_GROUPS, ROLE_METAS } from './rbacMetadata';
import { TOP_ADMIN_ROLES } from '../../../utils/deletePermissions';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface EditUserRolesModalProps {
  selectedUser: any | null;
  onClose: () => void;
  isSuperAdmin: boolean;
  hasTopAdminAuthority?: boolean;
  isSelf?: boolean;
  institution: any;
  currentUserRole: UserRole;
  updateTeacher: (id: string, payload: any) => Promise<any> | any;
  updateStaff: (id: string, payload: any) => Promise<any> | any;
  updateStudent: (id: string, payload: any) => Promise<any> | any;
  updateCustomUser: (id: string, payload: any) => void;
  addAuditLog: (...args: any[]) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const EditUserRolesModal: React.FC<EditUserRolesModalProps> = ({
  selectedUser,
  onClose,
  isSuperAdmin,
  hasTopAdminAuthority,
  isSelf = false,
  institution,
  currentUserRole,
  updateTeacher,
  updateStaff,
  updateStudent,
  updateCustomUser,
  addAuditLog,
  showToast,
}) => {
  const canAssignTopAdmin = hasTopAdminAuthority ?? isSuperAdmin;
  const [modalPrimaryRole, setModalPrimaryRole] = useState<UserRole>('teacher');
  const [modalRoles, setModalRoles] = useState<UserRole[]>([]);
  const [modalPermissions, setModalPermissions] = useState<string[]>([]);
  const [modalStatus, setModalStatus] = useState<string>('active');
  const { isSubmitting, runWithLock } = useSubmitLock();

  const STUDENT_ONLY_ROLES: UserRole[] = ['student', 'guardian'];

  const isRoleAllowedForEntity = (roleKey: UserRole, entityType?: string): boolean => {
    const resolvedType = entityType || selectedUser?.type;
    if (resolvedType === 'student') {
      return STUDENT_ONLY_ROLES.includes(roleKey);
    }
    if (resolvedType === 'teacher' || resolvedType === 'staff') {
      return !STUDENT_ONLY_ROLES.includes(roleKey);
    }
    return true;
  };

  useEffect(() => {
    if (selectedUser) {
      const defaultPrimary: UserRole =
        selectedUser.type === 'teacher' ? 'teacher' : selectedUser.type === 'staff' ? 'office_staff' : 'student';
      const rawRoles: UserRole[] =
        selectedUser.roles && selectedUser.roles.length > 0
          ? [...selectedUser.roles]
          : [selectedUser.role || defaultPrimary];
      const compatibleRoles = rawRoles.filter((r) => isRoleAllowedForEntity(r, selectedUser.type));
      const safeRoles = compatibleRoles.length > 0 ? compatibleRoles : [defaultPrimary];
      const rawPrimary: UserRole = selectedUser.role || safeRoles[0];
      const safePrimary = isRoleAllowedForEntity(rawPrimary, selectedUser.type) && safeRoles.includes(rawPrimary)
        ? rawPrimary
        : safeRoles[0];

      setModalPrimaryRole(safePrimary);
      setModalRoles(safeRoles);
      setModalPermissions(selectedUser.permissions && selectedUser.permissions.length > 0 ? [...selectedUser.permissions] : []);
      setModalStatus(selectedUser.status || 'active');
    }
  }, [selectedUser?.id]);

  if (!selectedUser) return null;

  const handleToggleRoleInModal = (roleKey: UserRole) => {
    if (!isRoleAllowedForEntity(roleKey)) {
      showToast(
        selectedUser.type === 'student'
          ? 'শিক্ষার্থী অ্যাকাউন্টে প্রশাসনিক বা শিক্ষক রোল যুক্ত করা যাবে না।'
          : 'শিক্ষক বা স্টাফ অ্যাকাউন্টে শিক্ষার্থী বা অভিভাবক রোল যুক্ত করা যাবে না।',
        'warning'
      );
      return;
    }
    if (roleKey === 'super_admin' && !isSuperAdmin) {
      showToast('সুপার অ্যাডমিন রোল শুধুমাত্র সুপার অ্যাডমিন কর্তৃক প্রদান করা যায়।', 'warning');
      return;
    }
    if (TOP_ADMIN_ROLES.includes(roleKey) && !canAssignTopAdmin) {
      showToast('প্রতিষ্ঠান অ্যাডমিন বা মুহতামিম/অধ্যক্ষ রোল শুধুমাত্র প্রধান অ্যাডমিন প্রদান করতে পারেন।', 'warning');
      return;
    }
    let nextRoles: UserRole[];
    if (modalRoles.includes(roleKey)) {
      if (modalRoles.length === 1) {
        showToast('কমপক্ষে একটি রোল সক্রিয় থাকতে হবে', 'warning');
        return;
      }
      nextRoles = modalRoles.filter((r) => r !== roleKey);
      if (modalPrimaryRole === roleKey && nextRoles.length > 0) {
        setModalPrimaryRole(nextRoles[0]);
      }
    } else {
      nextRoles = [...modalRoles, roleKey];
    }
    setModalRoles(nextRoles);
  };

  const handleTogglePermission = (permKey: string) => {
    if (modalPermissions.includes(permKey)) {
      setModalPermissions(modalPermissions.filter((k) => k !== permKey));
    } else {
      setModalPermissions([...modalPermissions, permKey]);
    }
  };

  const handleAutoFillFromRoles = () => {
    const combined = new Set<string>();
    modalRoles.forEach((r) => {
      const meta = ROLE_METAS[r];
      if (meta) {
        meta.defaultPermissions.forEach((p) => combined.add(p));
      }
    });
    setModalPermissions(Array.from(combined));
    showToast('নির্বাচিত রোলসমূহের ভিত্তিতে স্বয়ংক্রিয় পারমিশন যুক্ত হয়েছে', 'info');
  };

  const handleSelectAllPermissions = () => {
    const all = new Set<string>();
    PERMISSION_GROUPS.forEach((g) => {
      g.permissions.forEach((p) => all.add(p.key));
    });
    setModalPermissions(Array.from(all));
    showToast('সকল মডিউল পারমিশন নির্বাচন করা হয়েছে', 'success');
  };

  const handleClearPermissions = () => {
    setModalPermissions([]);
    showToast('সব পারমিশন অপসারণ করা হয়েছে', 'info');
  };

  const handleSaveModal = async () => {
    if (isSubmitting) return;
    if (isSelf && modalStatus.toLowerCase() !== 'active') {
      showToast('নিরাপত্তার কারণে নিজের একাউন্ট নিজেই স্থগিত করা যাবে না।', 'error');
      return;
    }
    const sanitizedRoles = modalRoles.filter(
      (r) =>
        isRoleAllowedForEntity(r) &&
        (isSuperAdmin || r !== 'super_admin') &&
        (canAssignTopAdmin || !TOP_ADMIN_ROLES.includes(r))
    );
    if (sanitizedRoles.length === 0) {
      showToast('কমপক্ষে একটি অনুমোদিত রোল নির্বাচন করুন।', 'error');
      return;
    }
    const sanitizedPrimary = sanitizedRoles.includes(modalPrimaryRole)
      ? modalPrimaryRole
      : sanitizedRoles[0];

    const payload = {
      role: sanitizedPrimary,
      roles: sanitizedRoles,
      permissions: modalPermissions,
      status: modalStatus as any,
    };

    await runWithLock(async () => {
      let ok: any = true;
      if (selectedUser.type === 'teacher') {
        ok = await updateTeacher(selectedUser.id, payload);
      } else if (selectedUser.type === 'staff') {
        ok = await updateStaff(selectedUser.id, payload);
      } else if (selectedUser.type === 'student') {
        ok = await updateStudent(selectedUser.id, payload);
      } else if (selectedUser.type === 'custom') {
        updateCustomUser(selectedUser.id, payload);
      }

      if (ok === false) return;

      addAuditLog(
        'UPDATE',
        'USER_RBAC_PERMISSION',
        selectedUser.displayId,
        `ইউজার ${selectedUser.name} (${selectedUser.displayId})-কে একাধিক রোল [${modalRoles.join(', ')}] ও ${modalPermissions.length}টি কাস্টম পারমিশন প্রদান করা হয়েছে।`,
        {
          user_name: isSuperAdmin ? 'Super Admin' : institution.name_bn || 'Admin',
          user_role: currentUserRole,
          new_state: JSON.stringify({
            primary: modalPrimaryRole,
            roles: modalRoles,
            permissionsCount: modalPermissions.length,
          }),
        }
      );

      showToast(`ইউজার ${selectedUser.name}-এর রোল ও পারমিশন সফলভাবে হালনাগাদ করা হয়েছে`, 'success');
      onClose();
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="p-6 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-indigo-900 to-indigo-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/10 rounded-xl border border-white/20">
              <Key className="w-6 h-6 text-indigo-200" />
            </div>
            <div>
              <h3 className="text-lg font-bold">ইউজার রোল ও পারমিশন কনফিগারেশন</h3>
              <p className="text-indigo-200 text-xs mt-0.5">
                {selectedUser.name} | আইডি: {selectedUser.displayId} ({selectedUser.designation})
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-2 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-800 dark:text-slate-200">
          {/* SECTION 1: Multiple Roles Assignment */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                  ১. একাধিক রোল অর্পণ (Assign Multiple Roles)
                </h4>
              </div>
              <span className="text-xs text-slate-500">
                নির্বাচিত: <span className="font-bold text-indigo-600">{modalRoles.length}টি রোল</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              একজন ইউজারকে প্রয়োজনীয় এক বা একাধিক ভূমিকা সিলেক্ট করুন। শিক্ষক একই সাথে পরীক্ষা নিয়ন্ত্রক বা ভর্তি কর্মকর্তা হতে পারেন।
            </p>

            {/* Role Toggle Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
              {Object.values(ROLE_METAS)
                .filter(
                  (meta) =>
                    isRoleAllowedForEntity(meta.role) &&
                    (isSuperAdmin || meta.role !== 'super_admin') &&
                    (canAssignTopAdmin || !TOP_ADMIN_ROLES.includes(meta.role) || modalRoles.includes(meta.role))
                )
                .map((meta) => {
                  const isSelected = modalRoles.includes(meta.role);
                  const isPrimary = modalPrimaryRole === meta.role;

                  return (
                    <div
                      key={meta.role}
                      onClick={() => handleToggleRoleInModal(meta.role)}
                      className={`p-3 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between gap-2 ${
                        isSelected
                          ? `${meta.badgeBg} border-indigo-400 dark:border-indigo-600 shadow-xs ring-1 ring-indigo-400/50`
                          : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{meta.icon}</span>
                          <div>
                            <p className={`font-bold text-xs ${isSelected ? meta.badgeText : 'text-slate-700 dark:text-slate-200'}`}>
                              {meta.labelBn}
                            </p>
                            <p className="text-[10px] text-slate-400">{meta.labelEn}</p>
                          </div>
                        </div>
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
                        )}
                      </div>

                      {isSelected && (
                        <div className="pt-2 border-t border-indigo-200/50 dark:border-indigo-800/40 flex items-center justify-between text-[11px]">
                          <span className="text-slate-500 dark:text-slate-400">প্রাইমারি রোল:</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setModalPrimaryRole(meta.role);
                            }}
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] transition-all ${
                              isPrimary
                                ? 'bg-indigo-600 text-white shadow-2xs'
                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-100'
                            }`}
                          >
                            {isPrimary ? '★ মুখ্য রোল' : 'মুখ্য করুন'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>

          {/* SECTION 2: Granular Permissions Matrix */}
          <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <span>২. মডিউলভিত্তিক সুনির্দিষ্ট পারমিশন (Granular Permissions)</span>
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  ব্যবহারকারী ঠিক কোন কোন পেজ ও বাটনের কাজ করতে পারবেন তা নির্ধারণ করুন।
                </p>
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleAutoFillFromRoles}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>রোল অনুসারে অটো-ফিল</span>
                </button>
                <button
                  type="button"
                  onClick={handleSelectAllPermissions}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 transition-colors"
                >
                  সব নির্বাচন
                </button>
                <button
                  type="button"
                  onClick={handleClearPermissions}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                >
                  ক্লিয়ার
                </button>
              </div>
            </div>

            {/* Permissions Category Grids */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {PERMISSION_GROUPS.map((group) => {
                const GroupIcon = group.icon;
                const groupPermKeys = group.permissions.map((p) => p.key);
                const selectedInGroup = groupPermKeys.filter((k) => modalPermissions.includes(k)).length;
                const isAllInGroupSelected = selectedInGroup === groupPermKeys.length;

                return (
                  <div
                    key={group.id}
                    className="bg-slate-50/80 dark:bg-slate-800/40 rounded-2xl p-4 border border-slate-200 dark:border-slate-700/80 space-y-3"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-indigo-100 dark:bg-indigo-950/60 rounded-lg text-indigo-700 dark:text-indigo-300">
                          <GroupIcon className="w-4 h-4" />
                        </div>
                        <span className="font-bold text-xs text-slate-900 dark:text-white">{group.titleBn}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (isAllInGroupSelected) {
                            setModalPermissions(modalPermissions.filter((k) => !groupPermKeys.includes(k)));
                          } else {
                            const next = new Set([...modalPermissions, ...groupPermKeys]);
                            setModalPermissions(Array.from(next));
                          }
                        }}
                        className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        {isAllInGroupSelected ? 'সব বন্ধ' : 'সব দিন'}
                      </button>
                    </div>

                    <div className="space-y-2">
                      {group.permissions.map((perm) => {
                        const isChecked = modalPermissions.includes(perm.key);
                        return (
                          <label
                            key={perm.key}
                            className={`flex items-start gap-2.5 p-2 rounded-xl cursor-pointer transition-colors ${
                              isChecked
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-700/50 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleTogglePermission(perm.key)}
                              className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500"
                            />
                            <div className="text-xs">
                              <p className="font-bold">{perm.labelBn}</p>
                              <p className="text-[10px] text-slate-400">{perm.desc}</p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* SECTION 3: Account Status */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <h4 className="font-bold text-sm text-slate-900 dark:text-white">৩. একাউন্ট অবস্থা (Account Status)</h4>
            <div className="flex gap-4">
              <label
                onClick={() => setModalStatus('active')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl border cursor-pointer text-xs font-bold transition-all ${
                  modalStatus === 'active' || modalStatus === 'Active'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700 shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-600 border-slate-200 dark:border-slate-700'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                সক্রিয় (Active)
              </label>

              <label
                onClick={() => {
                  if (isSelf) {
                    showToast('নিরাপত্তার কারণে নিজের একাউন্ট নিজেই স্থগিত করা যাবে না।', 'warning');
                    return;
                  }
                  setModalStatus('inactive');
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-bold transition-all ${
                  isSelf
                    ? 'opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700'
                    : modalStatus === 'inactive' || modalStatus === 'Inactive'
                    ? 'cursor-pointer bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-700 shadow-xs'
                    : 'cursor-pointer bg-white dark:bg-slate-800 text-slate-600 border-slate-200 dark:border-slate-700'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                স্থগিত (Suspended / Inactive)
              </label>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-between">
          <span className="text-xs text-slate-500">
            নির্বাচিত: <span className="font-bold text-indigo-600">{modalRoles.length}টি রোল</span>,{' '}
            <span className="font-bold text-emerald-600">{modalPermissions.length}টি পারমিশন</span>
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              type="button"
              isSubmitting={isSubmitting}
              onClick={handleSaveModal}
              label="সংরক্ষণ ও প্রয়োগ করুন"
              loadingLabel="সংরক্ষণ হচ্ছে..."
              icon={<Save className="w-4 h-4" />}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
