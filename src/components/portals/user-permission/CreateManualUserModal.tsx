import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Send, UserPlus, X } from 'lucide-react';
import { UserRole } from '../../../types';
import { ROLE_METAS, generateRandom6DigitPin } from './rbacMetadata';
import { getLocalIsoDate, TOP_ADMIN_ROLES } from '../../../utils/deletePermissions';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';
import {
  formatDynamicInstitutionCode3,
  generateDynamicStudentId,
  generateDynamicTeacherId,
  generateDynamicStaffId,
  normalizeStudentIdYear,
} from '../../../utils/studentIdGenerator';

interface CreateManualUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  institution: any;
  activeInstitutionId?: string;
  isSuperAdmin: boolean;
  hasTopAdminAuthority?: boolean;
  isMadrasa: boolean;
  teachers: any[];
  staffList: any[];
  students: any[];
  classes: any[];
  subjects: any[];
  customUsers: any[];
  addTeacher: (payload: any) => Promise<any> | any;
  addStaff: (payload: any) => Promise<any> | any;
  addStudent: (payload: any) => Promise<any> | any;
  addCustomUser: (payload: any) => any;
  resetUserPassword: (
    userId: string,
    pass: string,
    opts?: { silent?: boolean; institutionId?: string; displayId?: string; email?: string }
  ) => Promise<boolean> | void;
  sendSMSNotification: (
    mobile: string,
    name: string,
    category: any,
    msg: string,
    options?: { institution_id?: string; silent?: boolean }
  ) => Promise<any> | void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const CreateManualUserModal: React.FC<CreateManualUserModalProps> = ({
  isOpen,
  onClose,
  institution,
  activeInstitutionId,
  isSuperAdmin,
  hasTopAdminAuthority,
  isMadrasa,
  teachers,
  staffList,
  students,
  classes,
  subjects,
  customUsers,
  addTeacher,
  addStaff,
  addStudent,
  addCustomUser,
  resetUserPassword,
  sendSMSNotification,
  showToast,
}) => {
  const canAssignTopAdmin = hasTopAdminAuthority ?? isSuperAdmin;
  const [createType, setCreateType] = useState<'teacher' | 'staff' | 'student' | 'system'>('teacher');
  const [createNameBn, setCreateNameBn] = useState<string>('');
  const [createNameEn, setCreateNameEn] = useState<string>('');
  const [createUsername, setCreateUsername] = useState<string>('');
  const [createMobile, setCreateMobile] = useState<string>('');
  const [createEmail, setCreateEmail] = useState<string>('');
  const [createDesignation, setCreateDesignation] = useState<string>('');
  const [createPrimaryRole, setCreatePrimaryRole] = useState<UserRole>('teacher');
  const [createRoles, setCreateRoles] = useState<UserRole[]>(['teacher']);
  const [createPassword, setCreatePassword] = useState<string>(() => generateRandom6DigitPin());
  const [showCreatePassword, setShowCreatePassword] = useState<boolean>(true);
  const [createStatus, setCreateStatus] = useState<string>('active');
  const [createPermissions, setCreatePermissions] = useState<string[]>([]);
  const [sendSMSOnCreate, setSendSMSOnCreate] = useState<boolean>(true);
  const { isSubmitting, runWithLock } = useSubmitLock();

  const [suggestedUsername, setSuggestedUsername] = useState<string>('');
  const targetInstId = isSuperAdmin ? activeInstitutionId || institution.id || 'inst-001' : institution.id || 'inst-001';
  const sessionYear = normalizeStudentIdYear(institution?.current_session);

  const computeSuggestedUsername = (type: 'teacher' | 'staff' | 'student' | 'system') => {
    if (type === 'teacher') {
      return generateDynamicTeacherId({
        existingTeachers: teachers.filter((t) => (t.institution_id || 'inst-001') === targetInstId),
        tenantId: targetInstId,
        sessionOrYear: sessionYear,
      });
    }
    if (type === 'staff') {
      return generateDynamicStaffId({
        existingStaff: staffList.filter((s) => (s.institution_id || 'inst-001') === targetInstId),
        tenantId: targetInstId,
        sessionOrYear: sessionYear,
      });
    }
    if (type === 'student') {
      return generateDynamicStudentId({
        existingStudents: students.filter((st) => (st.institution_id || 'inst-001') === targetInstId),
        tenantId: targetInstId,
        sessionOrYear: sessionYear,
      });
    }
    return `USR-${sessionYear}-${String((customUsers?.length || 0) + 1).padStart(3, '0')}`;
  };

  useEffect(() => {
    if (isOpen) {
      const nextSuggested = computeSuggestedUsername('teacher');
      setCreateType('teacher');
      setCreateNameBn('');
      setCreateNameEn('');
      setCreateUsername(nextSuggested);
      setSuggestedUsername(nextSuggested);
      setCreateMobile('017');
      setCreateEmail('');
      setCreateDesignation('সহকারী শিক্ষক');
      setCreatePrimaryRole('teacher');
      setCreateRoles(['teacher']);
      setCreatePassword(generateRandom6DigitPin());
      setShowCreatePassword(true);
      setCreateStatus('active');
      setCreatePermissions(ROLE_METAS.teacher.defaultPermissions);
      setSendSMSOnCreate(true);
    }
  }, [isOpen, targetInstId]);

  if (!isOpen) return null;

  const handleTypeChange = (type: 'teacher' | 'staff' | 'student' | 'system') => {
    setCreateType(type);
    const nextSuggested = computeSuggestedUsername(type);
    setCreateUsername(nextSuggested);
    setSuggestedUsername(nextSuggested);
    if (type === 'teacher') {
      setCreateDesignation('সহকারী শিক্ষক');
      setCreatePrimaryRole('teacher');
      setCreateRoles(['teacher']);
      setCreatePermissions(ROLE_METAS.teacher.defaultPermissions);
    } else if (type === 'staff') {
      setCreateDesignation('অফিস সহকারী');
      setCreatePrimaryRole('office_staff');
      setCreateRoles(['office_staff']);
      setCreatePermissions(ROLE_METAS.office_staff.defaultPermissions);
    } else if (type === 'student') {
      setCreateDesignation(classes[0]?.name_bn ? `${classes[0].name_bn} শিক্ষার্থী` : 'নিয়মিত শিক্ষার্থী');
      setCreatePrimaryRole('student');
      setCreateRoles(['student']);
      setCreatePermissions(ROLE_METAS.student.defaultPermissions);
    } else {
      const defaultSysRole: UserRole = isSuperAdmin
        ? 'super_admin'
        : canAssignTopAdmin
        ? 'institution_admin'
        : 'office_staff';
      setCreateDesignation(
        isSuperAdmin ? 'সিস্টেম সুপার অ্যাডমিন' : canAssignTopAdmin ? 'প্রতিষ্ঠান অ্যাডমিন' : 'সিস্টেম অপারেটর'
      );
      setCreatePrimaryRole(defaultSysRole);
      setCreateRoles([defaultSysRole]);
      setCreatePermissions(ROLE_METAS[defaultSysRole]?.defaultPermissions || ROLE_METAS.office_staff.defaultPermissions);
    }
  };

  const handleSubmitManualUser = async () => {
    if (isSubmitting) return;
    if (!createNameBn.trim()) {
      showToast('অনুগ্রহ করে ব্যবহারকারীর নাম প্রদান করুন।', 'error');
      return;
    }
    if (!createMobile.trim() || createMobile.length < 11) {
      showToast('অনুগ্রহ করে সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।', 'error');
      return;
    }

    const username = createUsername.trim() || computeSuggestedUsername(createType);
    const isAutoSuggestedId = username === suggestedUsername;
    const normalizedUsername = username.toLowerCase();
    const isDuplicateUser =
      teachers.some(
        (t) =>
          (t.teacher_id || '').toLowerCase() === normalizedUsername ||
          (t.legacy_teacher_id || '').toLowerCase() === normalizedUsername
      ) ||
      staffList.some(
        (s) =>
          (s.employee_id || s.id || '').toLowerCase() === normalizedUsername ||
          (s.legacy_employee_id || '').toLowerCase() === normalizedUsername
      ) ||
      students.some(
        (st) =>
          (st.student_id || '').toLowerCase() === normalizedUsername ||
          (st.legacy_student_id || '').toLowerCase() === normalizedUsername
      ) ||
      (customUsers || []).some((cu) => (cu.username || '').toLowerCase() === normalizedUsername);

    if (isDuplicateUser) {
      showToast(`ইউজার আইডি '${username}' ইতিমধ্যে ব্যবহৃত হয়েছে। অনুগ্রহ করে ভিন্ন ইউজার আইডি দিন।`, 'error');
      return;
    }

    const pass = createPassword.trim() || generateRandom6DigitPin();
    const localToday = getLocalIsoDate();
    const resolvedRoles = createRoles.length > 0 ? createRoles : [createPrimaryRole];
    const resolvedPrimaryRole = resolvedRoles.includes(createPrimaryRole) ? createPrimaryRole : resolvedRoles[0];
    const trimmedEmail = createEmail.trim();

    await runWithLock(async () => {
      let created: any = true;
      if (createType === 'teacher') {
        created = await addTeacher({
          institution_id: targetInstId,
          ...(isAutoSuggestedId ? {} : { teacher_id: username }),
          name_bn: createNameBn.trim(),
          name_en: (createNameEn || createNameBn).trim(),
          mobile: createMobile.trim(),
          email: trimmedEmail,
          designation: createDesignation || 'শিক্ষক',
          role: resolvedPrimaryRole,
          roles: resolvedRoles,
          permissions: createPermissions,
          status: createStatus as any,
          password: pass,
          qualification: isMadrasa ? 'দাওরায়ে হাদিস / স্নাতক' : 'স্নাতক / স্নাতকোত্তর',
          joining_date: localToday,
          session_id: sessionYear,
          assigned_classes: [classes[0]?.id || 'cls-01'],
          assigned_subjects: [subjects?.[0]?.name_bn || (isMadrasa ? 'সহীহ কুরআন ও তাজবীদ' : 'বাংলা ও ইংরেজি')],
          _skip_sms: !sendSMSOnCreate,
        });
      } else if (createType === 'staff') {
        created = await addStaff({
          institution_id: targetInstId,
          ...(isAutoSuggestedId ? {} : { employee_id: username }),
          name_bn: createNameBn.trim(),
          name_en: (createNameEn || createNameBn).trim(),
          mobile: createMobile.trim(),
          email: trimmedEmail,
          designation: createDesignation || 'অফিস সহকারী',
          role: resolvedPrimaryRole,
          roles: resolvedRoles,
          permissions: createPermissions,
          status: createStatus as any,
          password: pass,
          department: 'সাধারণ প্রশাসন',
          salary_amount: 15000,
          joining_date: localToday,
          session_id: sessionYear,
          _skip_sms: !sendSMSOnCreate,
        });
      } else if (createType === 'student') {
        created = await addStudent({
          institution_id: targetInstId,
          ...(isAutoSuggestedId ? {} : { student_id: username }),
          name_bn: createNameBn.trim(),
          name_en: (createNameEn || createNameBn).trim(),
          mobile: createMobile.trim(),
          email: trimmedEmail,
          role: resolvedPrimaryRole,
          roles: resolvedRoles,
          permissions: createPermissions,
          status: createStatus as any,
          password: pass,
          admission_no: `ADM-${Date.now().toString().slice(-4)}`,
          roll_no: String(students.length + 1).padStart(2, '0'),
          class_id: classes[0]?.id || 'cls-01',
          session_id: sessionYear,
          _skip_sms: !sendSMSOnCreate,
        });
      } else {
        created = addCustomUser({
          username,
          name: createNameBn.trim(),
          email: trimmedEmail,
          mobile: createMobile.trim(),
          role: resolvedPrimaryRole,
          roles: resolvedRoles,
          permissions: createPermissions,
          status: createStatus as any,
          institution_id: targetInstId,
          initialPassword: pass,
        });
      }

      if (created === null || created === false) return;

      // Non-system entities already persist PIN, send tenant-scoped SMS, and show toast inside addTeacher/addStaff/addStudent
      if (createType === 'system') {
        if (sendSMSOnCreate && createMobile.trim()) {
          void sendSMSNotification(
            createMobile.trim(),
            createNameBn.trim(),
            'Credentials',
            `${isMadrasa ? 'মুহতারাম' : 'শ্রদ্ধেয়'} ${createNameBn.trim()}, আপনার ${institution.name_bn} পোর্টাল একাউন্ট সক্রিয় করা হয়েছে। লগইন আইডি: ${username} অথবা মোবাইল নম্বর। অফিস থেকে প্রদত্ত ৬-অঙ্কের পিন দিয়ে লগইন করুন।`,
            { institution_id: targetInstId }
          );
        }
        showToast(`নতুন ব্যবহারকারী '${createNameBn.trim()}' (আইডি: ${username} • পিন: ${pass}) সফলভাবে তৈরি হয়েছে।`, 'success');
      }
      onClose();
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-indigo-800 to-indigo-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-6 h-6 text-indigo-200" />
            <div>
              <h3 className="font-bold text-base">ম্যানুয়াল নতুন ইউজার একাউন্ট তৈরি</h3>
              <p className="text-indigo-200 text-xs">প্রয়োজনীয় তথ্য, রোল ও পাসওয়ার্ড দিয়ে ইউজার রেজিস্ট্রেশন</p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1 rounded-full text-white/80 hover:bg-white/10 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs text-slate-800 dark:text-slate-200 flex-1">
          {/* User Category Selector */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              ১. ব্যবহারকারীর ধরন / ক্যাটাগরি (User Type)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'teacher', label: 'শিক্ষক', icon: '📚' },
                { id: 'staff', label: 'কর্মকর্তা / স্টাফ', icon: '🗂️' },
                { id: 'student', label: 'শিক্ষার্থী', icon: '🎓' },
                { id: 'system', label: 'সিস্টেম অ্যাডমিন', icon: '👑' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleTypeChange(t.id as any)}
                  className={`p-2.5 rounded-xl border text-center transition-all ${
                    createType === t.id
                      ? 'bg-indigo-50 border-indigo-600 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200 font-bold shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-base mb-0.5">{t.icon}</div>
                  <div>{t.label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Name Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">পূর্ণ নাম (বাংলা) *</label>
              <input
                type="text"
                value={createNameBn}
                onChange={(e) => setCreateNameBn(e.target.value)}
                placeholder="যেমন: মাওলানা হাফিজুর রহমান"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">নাম (ইংরেজি - ঐচ্ছিক)</label>
              <input
                type="text"
                value={createNameEn}
                onChange={(e) => setCreateNameEn(e.target.value)}
                placeholder="e.g. Maulana Hafizur Rahman"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Username ID & Mobile */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                লগইন ইউজার আইডি / ইউজারনেম *
              </label>
              <input
                type="text"
                value={createUsername}
                onChange={(e) => setCreateUsername(e.target.value)}
                placeholder={`e.g. TCH-${formatDynamicInstitutionCode3(targetInstId)}-${sessionYear}-001`}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono font-bold text-indigo-700 dark:text-indigo-400 outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">মোবাইল নম্বর (লগইন ও এসএমএস) *</label>
              <input
                type="text"
                value={createMobile}
                onChange={(e) => setCreateMobile(e.target.value)}
                placeholder="01712345678"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Designation & Email */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">পদবি / পদমর্যাদা</label>
              <input
                type="text"
                value={createDesignation}
                onChange={(e) => setCreateDesignation(e.target.value)}
                placeholder="যেমন: সিনিয়র শিক্ষক"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">ইমেইল (ঐচ্ছিক)</label>
              <input
                type="email"
                value={createEmail}
                onChange={(e) => setCreateEmail(e.target.value)}
                placeholder={`user@${(institution.code || 'inst').toLowerCase()}.edu.bd`}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Password Setting */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-700 dark:text-slate-300">লগইন ৬-অঙ্কের পিন / পাসওয়ার্ড</label>
              <button
                type="button"
                onClick={() => {
                  setCreatePassword(generateRandom6DigitPin());
                  setShowCreatePassword(true);
                }}
                className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline cursor-pointer"
              >
                নতুন ৬-অঙ্কের র‍্যান্ডম পিন তৈরি
              </button>
            </div>
            <div className="relative">
              <input
                type={showCreatePassword ? 'text' : 'password'}
                value={createPassword}
                onChange={(e) => setCreatePassword(e.target.value)}
                placeholder="৬-অঙ্কের পিন অথবা পাসওয়ার্ড লিখুন..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold tracking-wider outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={() => setShowCreatePassword(!showCreatePassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showCreatePassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Roles Assignment */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="block font-bold text-slate-700 dark:text-slate-300">
              রোল নির্ধারণ (Primary & Secondary Roles)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.values(ROLE_METAS)
                .filter(
                  (meta) =>
                    (isSuperAdmin || meta.role !== 'super_admin') &&
                    (canAssignTopAdmin || !TOP_ADMIN_ROLES.includes(meta.role))
                )
                .map((meta) => {
                  const isChecked = createRoles.includes(meta.role);
                  return (
                    <label
                      key={meta.role}
                      className={`p-2 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                        isChecked
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 font-bold text-indigo-900 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          let nextRoles = createRoles;
                          if (e.target.checked) {
                            nextRoles = Array.from(new Set([...createRoles, meta.role]));
                          } else if (createRoles.length > 1) {
                            nextRoles = createRoles.filter((r) => r !== meta.role);
                          }
                          setCreateRoles(nextRoles);
                          if (!nextRoles.includes(createPrimaryRole) && nextRoles.length > 0) {
                            setCreatePrimaryRole(nextRoles[0]);
                          }
                          const combinedPerms = new Set<string>();
                          nextRoles.forEach((r) => {
                            ROLE_METAS[r]?.defaultPermissions?.forEach((p) => combinedPerms.add(p));
                          });
                          setCreatePermissions(Array.from(combinedPerms));
                        }}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="truncate">
                        {meta.icon} {meta.labelBn}
                      </span>
                    </label>
                  );
                })}
            </div>
          </div>

          {/* SMS Notification Checkbox */}
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={sendSMSOnCreate}
              onChange={(e) => setSendSMSOnCreate(e.target.checked)}
              className="rounded text-emerald-600 focus:ring-emerald-500"
            />
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-medium">
              <Send className="w-3.5 h-3.5 text-emerald-600" />
              <span>তৈরি শেষে ইউজারের মোবাইলে একাউন্ট সক্রিয়করণ ও আইডি এসএমএস করুন</span>
            </div>
          </label>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50"
          >
            বাতিল
          </button>
          <ActionSubmitButton
            type="button"
            isSubmitting={isSubmitting}
            onClick={handleSubmitManualUser}
            label="ইউজার একাউন্ট তৈরি করুন"
            loadingLabel="তৈরি হচ্ছে..."
            icon={<UserPlus className="w-4 h-4" />}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md"
          />
        </div>
      </div>
    </div>
  );
};
