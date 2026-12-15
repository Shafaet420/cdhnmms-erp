import { PortalNotification, UserRole } from '../../../types';

export interface HeaderRoleMeta {
  role: UserRole;
  labelBn: string;
  labelEn: string;
  icon: string;
}

export const HEADER_ROLES: HeaderRoleMeta[] = [
  { role: 'super_admin', labelBn: 'সুপার অ্যাডমিন (Platform)', labelEn: 'Super Admin', icon: '👑' },
  { role: 'institution_admin', labelBn: 'প্রতিষ্ঠান অ্যাডমিন', labelEn: 'Institution Admin', icon: '🏛️' },
  { role: 'principal', labelBn: 'মুহতামিম / অধ্যক্ষ', labelEn: 'Principal / Muhtamim', icon: '🎓' },
  { role: 'vice_principal', labelBn: 'সহ-অধ্যক্ষ', labelEn: 'Vice Principal', icon: '📜' },
  { role: 'admission_officer', labelBn: 'ভর্তি কর্মকর্তা', labelEn: 'Admission Officer', icon: '📝' },
  { role: 'teacher', labelBn: 'শিক্ষক / উস্তাদ', labelEn: 'Teacher / Faculty', icon: '👨‍🏫' },
  { role: 'accountant', labelBn: 'হিসাবরক্ষক', labelEn: 'Accountant', icon: '💰' },
  { role: 'exam_controller', labelBn: 'পরীক্ষা নিয়ন্ত্রক', labelEn: 'Exam Controller', icon: '📊' },
  { role: 'student', labelBn: 'শিক্ষার্থী পোর্টাল', labelEn: 'Student Portal', icon: '🎒' },
  { role: 'guardian', labelBn: 'অভিভাবক পোর্টাল', labelEn: 'Guardian Portal', icon: '👨‍👩‍👦' },
];

export interface HeaderNotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'notice' | 'attendance_punch' | 'attendance_submission' | 'attendance_absent' | 'admission' | 'fee' | 'system';
  timeDisplay: string;
  rawDate?: string;
  is_read: boolean;
  actionView: string;
  badgeText?: string;
}

interface BuildNotificationsParams {
  portalNotifications: PortalNotification[];
  currentUserRole: UserRole;
  currentUserDetails: any;
  pendingAdmissionsCount: number;
  dueInvoicesCount: number;
  upcomingEvents: Array<{ id: string; title: string; date: string }>;
  readSystemAlertIds?: Set<string>;
  dismissedSystemAlertIds?: Set<string>;
}

export function buildUserHeaderNotifications({
  portalNotifications,
  currentUserRole,
  currentUserDetails,
  pendingAdmissionsCount,
  dueInvoicesCount,
  upcomingEvents,
  readSystemAlertIds,
  dismissedSystemAlertIds,
}: BuildNotificationsParams): HeaderNotificationItem[] {
  const list: HeaderNotificationItem[] = [];

  const isStudentOrGuardian = currentUserRole === 'student' || currentUserRole === 'guardian';
  const isTeacher = currentUserRole === 'teacher';
  const isAdmin = !isStudentOrGuardian && !isTeacher;

  const currentRoleLower = String(currentUserRole || '').trim().toLowerCase();
  const callerRoleSet = new Set<string>(
    [
      currentRoleLower,
      ...(Array.isArray((currentUserDetails as any)?.roles) ? (currentUserDetails as any).roles : []),
    ]
      .map((r) => String(r || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const studentAllowedViews = new Set([
    'student_portal',
    'student_performance',
    'bangla_qr',
    'messaging',
    'dashboard',
    'notices',
    'public_website',
  ]);

  // 1. Process real-time portal notifications
  (portalNotifications || []).forEach((pn) => {
    let shouldInclude = false;
    const targetRecipientIds = Array.isArray(pn.recipient_ids) && pn.recipient_ids.length > 0
      ? pn.recipient_ids
      : null;

    if (isStudentOrGuardian) {
      if (pn.target_portal === 'student_guardian' || pn.target_portal === 'all') {
        const candidateIds = [
          (currentUserDetails as any)?.student_id,
          currentUserDetails?.id,
          ...(Array.isArray((currentUserDetails as any)?.linked_student_ids)
            ? (currentUserDetails as any).linked_student_ids
            : []),
        ]
          .map((v) => String(v || '').trim())
          .filter(Boolean);
        if (!pn.recipient_id && !targetRecipientIds) {
          shouldInclude = true;
        } else if (pn.recipient_id && candidateIds.includes(pn.recipient_id)) {
          shouldInclude = true;
        } else if (targetRecipientIds && candidateIds.some((id) => targetRecipientIds.includes(id))) {
          shouldInclude = true;
        }
      }
    } else if (isTeacher) {
      if (pn.target_portal === 'teacher' || pn.target_portal === 'all') {
        const candidateIds = [(currentUserDetails as any)?.teacher_id, currentUserDetails?.id]
          .map((v) => String(v || '').trim())
          .filter(Boolean);
        if (!pn.recipient_id && !targetRecipientIds) {
          shouldInclude = true;
        } else if (pn.recipient_id && candidateIds.includes(pn.recipient_id)) {
          shouldInclude = true;
        } else if (targetRecipientIds && candidateIds.some((id) => targetRecipientIds.includes(id))) {
          shouldInclude = true;
        }
      }
    } else {
      if (pn.target_portal === 'admin' || pn.target_portal === 'all') {
        if (Array.isArray(pn.target_roles) && pn.target_roles.length > 0) {
          const allowedTargets = pn.target_roles.map((r) => String(r || '').trim().toLowerCase());
          shouldInclude =
            callerRoleSet.has('super_admin') ||
            callerRoleSet.has('institution_admin') ||
            allowedTargets.some((r) => callerRoleSet.has(r));
        } else {
          shouldInclude = true;
        }
      }
    }

    if (shouldInclude) {
      const rawExplicitView =
        typeof (pn.meta as any)?.action_view === 'string'
          ? String((pn.meta as any).action_view).trim()
          : '';
      const explicitActionView =
        rawExplicitView === 'performance_hub'
          ? 'student_performance'
          : rawExplicitView === 'diary'
          ? 'academics'
          : rawExplicitView;

      let actionView = explicitActionView || 'dashboard';
      if (!explicitActionView) {
        if (pn.type === 'notice') actionView = isStudentOrGuardian ? 'notices' : 'notice_board';
        else if (pn.type === 'fee' || pn.category === 'fee') {
          actionView = isStudentOrGuardian ? 'student_portal' : 'fees';
        } else if (pn.type === 'admission' || pn.category === 'admission') {
          actionView = isStudentOrGuardian ? 'student_portal' : 'admissions';
        } else if (pn.type === 'attendance_punch' || pn.type === 'attendance_absent' || pn.type === 'attendance_submission') {
          actionView = isStudentOrGuardian ? 'student_portal' : isTeacher ? 'teacher_portal' : 'attendance';
        } else if (pn.category === 'diary') {
          actionView = isStudentOrGuardian ? 'student_portal' : isTeacher ? 'teacher_portal' : 'academics';
        } else if (pn.category === 'exam') {
          actionView = isStudentOrGuardian ? 'student_portal' : 'exams';
        } else if (pn.category === 'performance') {
          actionView = isStudentOrGuardian ? 'student_portal' : 'student_performance';
        } else if (pn.type === 'system') {
          actionView = isStudentOrGuardian ? 'student_portal' : isTeacher ? 'teacher_portal' : 'dashboard';
        }
      }

      if (isStudentOrGuardian && !studentAllowedViews.has(actionView)) {
        actionView = pn.type === 'notice' || actionView === 'notice_board' ? 'notices' : 'student_portal';
      }

      let timeDisplay = pn.timestamp || 'সদ্য';
      if (pn.created_at) {
        try {
          const dateObj = new Date(pn.created_at);
          if (!isNaN(dateObj.getTime())) {
            const diffMs = Date.now() - dateObj.getTime();
            const diffMins = Math.floor(diffMs / 60000);
            if (diffMins < 1) {
              timeDisplay = 'এইমাত্র';
            } else if (diffMins < 60) {
              timeDisplay = `${diffMins} মিনিট আগে`;
            } else if (diffMins < 1440) {
              const diffHours = Math.floor(diffMins / 60);
              timeDisplay = `${diffHours} ঘণ্টা আগে`;
            } else {
              timeDisplay = dateObj.toLocaleDateString('bn-BD', { month: 'short', day: 'numeric' });
            }
          }
        } catch (e) {}
      }

      list.push({
        id: pn.id,
        title: pn.title,
        message: pn.message,
        type: (pn.type === 'general' ? 'system' : pn.type) as any,
        timeDisplay,
        rawDate: pn.created_at,
        is_read: Boolean(pn.is_read),
        actionView,
        badgeText: pn.meta?.method ? String(pn.meta.method) : undefined,
      });
    }
  });

  // 2. Role-specific operational alerts
  if (isAdmin) {
    if (pendingAdmissionsCount > 0 && !dismissedSystemAlertIds?.has('sys-alert-admissions')) {
      list.push({
        id: 'sys-alert-admissions',
        title: `${pendingAdmissionsCount} টি নতুন ভর্তি আবেদন অপেক্ষমাণ`,
        message: 'যাচাই ও চূড়ান্ত অনুমোদনের জন্য নতুন ভর্তি আবেদনসমূহ পর্যালোচনা করুন।',
        type: 'admission',
        timeDisplay: 'জরুরি অ্যাকশন',
        is_read: Boolean(readSystemAlertIds?.has('sys-alert-admissions')),
        actionView: 'admissions',
      });
    }

    if (
      dueInvoicesCount > 0 &&
      !dismissedSystemAlertIds?.has('sys-alert-fees') &&
      (currentUserRole === 'accountant' ||
        currentUserRole === 'institution_admin' ||
        currentUserRole === 'principal' ||
        currentUserRole === 'super_admin')
    ) {
      list.push({
        id: 'sys-alert-fees',
        title: `${dueInvoicesCount} জন শিক্ষার্থীর ফি বকেয়া রয়েছে`,
        message: 'চলতি সেশনের ফি আদায় ও রসিদ হালনাগাদ যাচাই করুন।',
        type: 'fee',
        timeDisplay: 'হিসাবরক্ষণ',
        is_read: Boolean(readSystemAlertIds?.has('sys-alert-fees')),
        actionView: 'fees',
      });
    }
  }

  // 3. Upcoming institutional events
  upcomingEvents.slice(0, 2).forEach((event) => {
    const sysEventId = `sys-event-${event.id}`;
    if (dismissedSystemAlertIds?.has(sysEventId)) return;
    list.push({
      id: sysEventId,
      title: `আসন্ন আয়োজন: ${event.title}`,
      message: `তারিখ: ${event.date} • বিস্তারিত ইভেন্ট ক্যালেন্ডারে দেখুন`,
      type: 'notice',
      timeDisplay: event.date,
      is_read: Boolean(readSystemAlertIds?.has(sysEventId)),
      actionView: 'public_website',
    });
  });

  return list;
}
