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
}

export function buildUserHeaderNotifications({
  portalNotifications,
  currentUserRole,
  currentUserDetails,
  pendingAdmissionsCount,
  dueInvoicesCount,
  upcomingEvents,
}: BuildNotificationsParams): HeaderNotificationItem[] {
  const list: HeaderNotificationItem[] = [];

  const isStudentOrGuardian = currentUserRole === 'student' || currentUserRole === 'guardian';
  const isTeacher = currentUserRole === 'teacher';
  const isAdmin = !isStudentOrGuardian && !isTeacher;

  // 1. Process real-time portal notifications
  (portalNotifications || []).forEach((pn) => {
    let shouldInclude = false;

    if (isStudentOrGuardian) {
      if (pn.target_portal === 'student_guardian' || pn.target_portal === 'all') {
        const studentId = (currentUserDetails as any)?.student_id || currentUserDetails?.id;
        if (!pn.recipient_id || !studentId || pn.recipient_id === studentId) {
          shouldInclude = true;
        }
      }
    } else if (isTeacher) {
      if (pn.target_portal === 'teacher' || pn.target_portal === 'all') {
        const teacherId = (currentUserDetails as any)?.teacher_id || currentUserDetails?.id;
        if (!pn.recipient_id || !teacherId || pn.recipient_id === teacherId) {
          shouldInclude = true;
        }
      }
    } else {
      if (pn.target_portal === 'admin' || pn.target_portal === 'all') {
        shouldInclude = true;
      }
    }

    if (shouldInclude) {
      let actionView = 'dashboard';
      if (pn.type === 'notice') actionView = 'notices';
      else if (pn.type === 'attendance_punch' || pn.type === 'attendance_absent' || pn.type === 'attendance_submission') {
        actionView = isStudentOrGuardian ? 'student_portal' : isTeacher ? 'teacher_portal' : 'attendance';
      } else if (pn.type === 'system') {
        actionView = isStudentOrGuardian ? 'student_portal' : isTeacher ? 'teacher_portal' : 'dashboard';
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
    if (pendingAdmissionsCount > 0) {
      list.push({
        id: 'sys-alert-admissions',
        title: `${pendingAdmissionsCount} টি নতুন ভর্তি আবেদন অপেক্ষমাণ`,
        message: 'যাচাই ও চূড়ান্ত অনুমোদনের জন্য নতুন ভর্তি আবেদনসমূহ পর্যালোচনা করুন।',
        type: 'admission',
        timeDisplay: 'জরুরি অ্যাকশন',
        is_read: false,
        actionView: 'admissions',
      });
    }

    if (dueInvoicesCount > 0 && (currentUserRole === 'accountant' || currentUserRole === 'institution_admin' || currentUserRole === 'principal' || currentUserRole === 'super_admin')) {
      list.push({
        id: 'sys-alert-fees',
        title: `${dueInvoicesCount} জন শিক্ষার্থীর ফি বকেয়া রয়েছে`,
        message: 'চলতি সেশনের ফি আদায় ও রসিদ হালনাগাদ যাচাই করুন।',
        type: 'fee',
        timeDisplay: 'হিসাবরক্ষণ',
        is_read: false,
        actionView: 'fees',
      });
    }
  }

  // 3. Upcoming institutional events
  upcomingEvents.slice(0, 2).forEach((event) => {
    list.push({
      id: `sys-event-${event.id}`,
      title: `আসন্ন আয়োজন: ${event.title}`,
      message: `তারিখ: ${event.date} • বিস্তারিত ইভেন্ট ক্যালেন্ডারে দেখুন`,
      type: 'notice',
      timeDisplay: event.date,
      is_read: false,
      actionView: 'public_website',
    });
  });

  return list;
}
