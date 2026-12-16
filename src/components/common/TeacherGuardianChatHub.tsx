import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { fetchWithAuthRetry } from '../../utils/safeStorage';
import { DirectMessage, ConversationThread } from '../../types';
import { MessageSquare, Plus, RefreshCw } from 'lucide-react';
import {
  MADRASA_CHAT_CATEGORIES,
  getGuardianDetailsForThread,
  getTeacherDetailsForThread,
  getQuickPresets,
  getSubjectQuickTags,
} from './teacher-guardian-chat/chatHubHelpers';
import { ChatThreadListSidebar } from './teacher-guardian-chat/ChatThreadListSidebar';
import { ActiveChatWindow } from './teacher-guardian-chat/ActiveChatWindow';
import { NewConversationModal } from './teacher-guardian-chat/NewConversationModal';
import { getAuthorizedStudentsForViewer } from '../portals/student-guardian/studentGuardianHelpers';

interface TeacherGuardianChatHubProps {
  initialConversationId?: string;
  defaultRecipientRole?: 'teacher' | 'guardian';
  activeStudentId?: string;
  activeTeacherId?: string;
  compactMode?: boolean;
}

export const TeacherGuardianChatHub: React.FC<TeacherGuardianChatHubProps> = ({
  initialConversationId,
  defaultRecipientRole,
  activeStudentId,
  activeTeacherId,
}) => {
  const { institution, currentUserDetails, currentUserRole, showToast } = useERP();
  const { students, teachers, guardians, classes } = useAcademic();

  const [conversations, setConversations] = useState<ConversationThread[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(initialConversationId || null);
  const [activeMessages, setActiveMessages] = useState<DirectMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'unread'>('all');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');
  const [modalClassFilter, setModalClassFilter] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isStartingChat, setIsStartingChat] = useState(false);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [newChatStudentId, setNewChatStudentId] = useState('');
  const [newChatTeacherId, setNewChatTeacherId] = useState('');
  const [newChatSubject, setNewChatSubject] = useState('');
  const [newChatMessage, setNewChatMessage] = useState('');
  const [audioSimulation, setAudioSimulation] = useState(false);
  const [mobileView, setMobileView] = useState<'list' | 'chat'>(initialConversationId ? 'chat' : 'list');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const activeConvIdRef = useRef<string | null>(activeConversationId);
  activeConvIdRef.current = activeConversationId;

  const activeStudents = useMemo(
    () =>
      (students || []).filter(
        (s) =>
          s.status !== 'transferred' &&
          (!s.institution_id || s.institution_id === institution?.id)
      ),
    [students, institution?.id]
  );
  const activeTeachers = useMemo(
    () =>
      (teachers || []).filter(
        (t) =>
          t.status !== 'inactive' &&
          t.status !== 'resigned' &&
          (!t.institution_id || t.institution_id === institution?.id)
      ),
    [teachers, institution?.id]
  );

  const isTeacherOrAdmin = useMemo(() => {
    const role = (currentUserRole || '').toLowerCase();
    const isStaffSession =
      role === 'teacher' ||
      role === 'principal' ||
      role === 'vice_principal' ||
      role === 'institution_admin' ||
      role === 'super_admin' ||
      role.endsWith('_admin') ||
      role === 'office_staff' ||
      role === 'academic_admin';
    if (isStaffSession) return true;
    if (role === 'student' || role === 'guardian') return false;
    if (defaultRecipientRole === 'guardian') return true;
    if (defaultRecipientRole === 'teacher') return false;
    return false;
  }, [defaultRecipientRole, currentUserRole]);

  const isAuthenticatedChatUser = Boolean(
    currentUserDetails && currentUserRole && String(currentUserRole).toLowerCase() !== 'guest'
  );

  const currentUserId = useMemo(() => {
    const u = currentUserDetails as any;
    if (!u) return '';
    return u.id || u.teacher_id || u.student_id || u.guardian_id || u.username || '';
  }, [currentUserDetails]);

  const currentUserName = useMemo(() => {
    const u = currentUserDetails as any;
    if (!u) return 'সম্মানিত ব্যবহারকারী';
    return u.name_bn || u.name_en || u.fullNameBn || u.fullNameEn || u.username || 'ব্যবহারকারী';
  }, [currentUserDetails]);

  const authorizedGuardianStudents = useMemo(() => {
    if (isTeacherOrAdmin) return activeStudents;
    return getAuthorizedStudentsForViewer(
      activeStudents,
      currentUserDetails,
      currentUserRole,
      institution?.id
    );
  }, [isTeacherOrAdmin, activeStudents, currentUserDetails, currentUserRole, institution?.id]);

  const resolvedGuardianStudent = useMemo(() => {
    if (isTeacherOrAdmin) {
      if (activeStudentId) {
        return activeStudents.find((s) => s.id === activeStudentId || s.student_id === activeStudentId) || null;
      }
      return null;
    }
    if (activeStudentId) {
      const found = authorizedGuardianStudents.find(
        (s) => s.id === activeStudentId || s.student_id === activeStudentId
      );
      if (found) return found;
    }
    return authorizedGuardianStudents[0] || null;
  }, [isTeacherOrAdmin, activeStudentId, activeStudents, authorizedGuardianStudents]);

  useEffect(() => {
    if (!isTeacherOrAdmin && resolvedGuardianStudent) {
      setNewChatStudentId(resolvedGuardianStudent.id);
    }
    if (!isTeacherOrAdmin && !newChatTeacherId && activeTeachers.length > 0) {
      setNewChatTeacherId(activeTeachers[0].teacher_id || activeTeachers[0].id);
    }
  }, [isTeacherOrAdmin, resolvedGuardianStudent, activeTeachers, newChatTeacherId, showNewChatModal]);

  const fetchConversations = async (silent = false) => {
    if (!isAuthenticatedChatUser || !currentUserId || !institution?.id) return;
    if (!silent) setIsLoading(true);
    try {
      const params = new URLSearchParams({
        institution_id: institution.id,
        user_id: currentUserId,
        role: currentUserRole || (isTeacherOrAdmin ? 'teacher' : 'guardian'),
      });
      const res = await fetchWithAuthRetry(
        `/api/messages/conversations?${params.toString()}`,
        { method: 'GET' },
        institution.id
      );
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setConversations(json.data);
          if (!activeConvIdRef.current && json.data.length > 0) {
            setActiveConversationId(json.data[0].conversation_id);
          }
        }
      }
    } catch (err) {
      console.warn('Failed to fetch conversations:', err);
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  const markThreadAsRead = async (convId: string) => {
    if (!isAuthenticatedChatUser || !currentUserId || !institution?.id) return;
    try {
      await fetchWithAuthRetry(
        '/api/messages/read',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            conversation_id: convId,
            user_id: currentUserId,
          }),
        },
        institution.id
      );
      setConversations((prev) => prev.map((c) => (c.conversation_id === convId ? { ...c, unread_count: 0 } : c)));
    } catch (err) {
      console.warn('Failed to mark read:', err);
    }
  };

  const fetchActiveMessages = async (convId: string, _silent = false) => {
    if (!isAuthenticatedChatUser || !currentUserId || !institution?.id) return;
    try {
      const params = new URLSearchParams({
        institution_id: institution.id,
        conversation_id: convId,
        user_id: currentUserId,
        role: currentUserRole || (isTeacherOrAdmin ? 'teacher' : 'guardian'),
      });
      const res = await fetchWithAuthRetry(
        `/api/messages/thread?${params.toString()}`,
        { method: 'GET' },
        institution.id
      );
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          const sorted = [...json.data].sort(
            (a, b) => (new Date(a.created_at).getTime() || 0) - (new Date(b.created_at).getTime() || 0)
          );
          setActiveMessages(sorted);
          const hasUnreadIncoming = sorted.some(
            (m: DirectMessage) => !m.is_read && String(m.sender_id || '') !== String(currentUserId)
          );
          if (hasUnreadIncoming) {
            markThreadAsRead(convId);
          }
        }
      }
    } catch (err) {
      console.warn('Failed to fetch thread messages:', err);
    }
  };

  useEffect(() => {
    if (!isAuthenticatedChatUser || !currentUserId) return;
    fetchConversations();
    const interval = setInterval(() => {
      fetchConversations(true);
      if (activeConvIdRef.current) {
        fetchActiveMessages(activeConvIdRef.current, true);
      }
    }, 4500);
    return () => clearInterval(interval);
  }, [institution.id, currentUserId, isAuthenticatedChatUser]);

  useEffect(() => {
    if (activeConversationId && isAuthenticatedChatUser && currentUserId) {
      fetchActiveMessages(activeConversationId);
    }
  }, [activeConversationId, isAuthenticatedChatUser, currentUserId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages]);

  const activeThread = useMemo(() => {
    return conversations.find((c) => c.conversation_id === activeConversationId);
  }, [conversations, activeConversationId]);

  const availableClassNames = useMemo(() => {
    const set = new Set<string>();
    classes.forEach((c) => {
      if (c.name_bn) set.add(c.name_bn);
    });
    conversations.forEach((c) => {
      if (c.class_name) set.add(c.class_name);
    });
    return Array.from(set);
  }, [classes, conversations]);

  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      if (!isTeacherOrAdmin && resolvedGuardianStudent) {
        const hasSpecificStudent = Boolean(c.student_id && c.student_id.trim());
        const matchesStudent = hasSpecificStudent
          ? c.student_id === resolvedGuardianStudent.id ||
            c.student_id === resolvedGuardianStudent.student_id
          : c.guardian_id === currentUserId ||
            Boolean(resolvedGuardianStudent.guardian_id && c.guardian_id === resolvedGuardianStudent.guardian_id);
        if (!matchesStudent) return false;
      }
      if (filterTab === 'unread' && c.unread_count === 0) return false;
      if (isTeacherOrAdmin && selectedClassFilter !== 'all') {
        const studentObj = students.find((s) => s.student_id === c.student_id || s.id === c.student_id);
        const studentClassName =
          classes.find((cls) => cls.id === studentObj?.class_id)?.name_bn || c.class_name || '';
        if (studentClassName !== selectedClassFilter && c.class_name !== selectedClassFilter) {
          return false;
        }
      }
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      const guardianInfo = getGuardianDetailsForThread(c, students, guardians);
      const teacherInfo = getTeacherDetailsForThread(c, teachers);
      return (
        c.student_name.toLowerCase().includes(q) ||
        (c.student_roll || '').toLowerCase().includes(q) ||
        c.teacher_name.toLowerCase().includes(q) ||
        c.guardian_name.toLowerCase().includes(q) ||
        (guardianInfo.mobile || '').toLowerCase().includes(q) ||
        (teacherInfo.designation || '').toLowerCase().includes(q) ||
        (teacherInfo.department || '').toLowerCase().includes(q) ||
        (c.class_name || '').toLowerCase().includes(q) ||
        (c.last_message?.message_text || '').toLowerCase().includes(q)
      );
    });
  }, [
    conversations,
    filterTab,
    selectedClassFilter,
    isTeacherOrAdmin,
    resolvedGuardianStudent,
    currentUserId,
    searchQuery,
    students,
    classes,
    teachers,
    guardians,
  ]);

  useEffect(() => {
    if (isTeacherOrAdmin) return;
    const stillVisible =
      activeConversationId &&
      filteredConversations.some((c) => c.conversation_id === activeConversationId);
    if (!stillVisible) {
      const nextConvId = filteredConversations[0]?.conversation_id || null;
      setActiveConversationId(nextConvId);
      if (!nextConvId) {
        setActiveMessages([]);
      }
    }
  }, [isTeacherOrAdmin, filteredConversations, activeConversationId]);

  const modalFilteredStudents = useMemo(() => {
    if (!isTeacherOrAdmin) return authorizedGuardianStudents;
    if (modalClassFilter === 'all') return activeStudents;
    return activeStudents.filter((s) => {
      const clsName = classes.find((c) => c.id === s.class_id)?.name_bn || s.class_id || '';
      return s.class_id === modalClassFilter || clsName === modalClassFilter;
    });
  }, [activeStudents, authorizedGuardianStudents, classes, isTeacherOrAdmin, modalClassFilter]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isAuthenticatedChatUser || !currentUserId) {
      showToast('বার্তা পাঠাতে অনুগ্রহ করে লগইন করুন।', 'warning');
      return;
    }
    if (!inputText.trim() || isSending || !activeConversationId || !activeThread) return;

    const messageText = inputText.trim();
    setIsSending(true);

    const isCurrentUserTeacher = isTeacherOrAdmin;
    const receiverId = isCurrentUserTeacher ? activeThread.guardian_id : activeThread.teacher_id;
    const receiverName = isCurrentUserTeacher ? activeThread.guardian_name : activeThread.teacher_name;
    const receiverRole = isCurrentUserTeacher ? 'guardian' : 'teacher';

    const senderDisplayName = isCurrentUserTeacher
      ? activeThread.teacher_name || currentUserName
      : activeThread.guardian_name || currentUserName;

    const payload: Partial<DirectMessage> = {
      institution_id: institution.id,
      conversation_id: activeConversationId,
      sender_id: currentUserId,
      sender_name: senderDisplayName,
      sender_role: isCurrentUserTeacher ? ('teacher' as any) : 'guardian',
      receiver_id: receiverId,
      receiver_name: receiverName,
      receiver_role: receiverRole as any,
      student_id: activeThread.student_id,
      student_name: activeThread.student_name,
      student_roll: activeThread.student_roll,
      class_name: activeThread.class_name,
      subject: activeThread.last_message?.subject || 'শ্রেণি ও শিক্ষার্থী বিষয়ক',
      message_text: audioSimulation ? `[ভয়েস নোট] ${messageText}` : messageText,
    };

    const optimisticMsg: DirectMessage = {
      ...payload,
      id: `temp-${Date.now()}`,
      is_read: false,
      created_at: new Date().toISOString(),
    } as DirectMessage;

    setActiveMessages((prev) => [...prev, optimisticMsg]);
    setInputText('');
    setAudioSimulation(false);

    try {
      const res = await fetchWithAuthRetry(
        '/api/messages/send',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        institution.id
      );

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setActiveMessages((prev) => prev.map((m) => (m.id === optimisticMsg.id ? json.data : m)));
          fetchConversations(true);
        }
      } else {
        setActiveMessages((prev) => prev.filter((m) => m.id !== optimisticMsg.id));
        setInputText(messageText);
        let errMsg = 'বার্তা পাঠাতে ত্রুটি হয়েছে';
        try {
          const errJson = await res.json();
          if (errJson?.error) errMsg = errJson.error;
        } catch {
          // ignore parse error
        }
        showToast(errMsg, 'error');
      }
    } catch {
      setActiveMessages((prev) => prev.filter((m) => m.id !== optimisticMsg.id));
      setInputText(messageText);
      showToast('সার্ভার যোগাযোগে সমস্যা হয়েছে', 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleStartNewConversation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticatedChatUser || !currentUserId) {
      showToast('নতুন কথোপকথন শুরু করতে অনুগ্রহ করে লগইন করুন।', 'warning');
      return;
    }
    if (isStartingChat) return;
    if (!newChatMessage.trim()) {
      showToast('অনুগ্রহ করে বার্তার বিবরণ লিখুন', 'warning');
      return;
    }

    let studentObj = isTeacherOrAdmin
      ? activeStudents.find((s) => s.id === newChatStudentId || s.student_id === newChatStudentId)
      : authorizedGuardianStudents.find(
          (s) => s.id === newChatStudentId || s.student_id === newChatStudentId
        ) || resolvedGuardianStudent;

    if (!studentObj) {
      showToast(
        isTeacherOrAdmin
          ? 'অনুগ্রহ করে একজন শিক্ষার্থী নির্বাচন করুন'
          : 'আপনার অ্যাকাউন্টের সাথে কোনো শিক্ষার্থী সংযুক্ত পাওয়া যায়নি',
        'warning'
      );
      return;
    }

    let teacherObj = activeTeachers.find(
      (t) => t.id === (newChatTeacherId || activeTeacherId) || t.teacher_id === (newChatTeacherId || activeTeacherId)
    );
    if (!teacherObj && activeTeachers.length > 0) teacherObj = activeTeachers[0];

    const guardianObj = studentObj?.guardian_id ? guardians.find((g) => g.id === studentObj?.guardian_id) : undefined;
    const guardianName =
      guardianObj?.father_name_bn ||
      guardianObj?.mother_name_bn ||
      guardianObj?.local_guardian_name ||
      studentObj?.father_name ||
      'অভিভাবক';

    const guardianId = studentObj?.guardian_id || `grd-${studentObj?.student_id || '01'}`;

    const isTeacherSender = isTeacherOrAdmin;
    const senderId = currentUserId;
    const senderName = isTeacherSender ? teacherObj?.name_bn || currentUserName : guardianName || currentUserName;
    const senderRole = isTeacherSender ? 'teacher' : 'guardian';

    const receiverId = isTeacherSender ? guardianId : teacherObj?.teacher_id || teacherObj?.id || 'tch-001';
    const receiverName = isTeacherSender ? guardianName : teacherObj?.name_bn || 'শ্রেণি শিক্ষক';
    const receiverRole = isTeacherSender ? 'guardian' : 'teacher';

    const canonicalStudentId = studentObj?.student_id || studentObj?.id || 'std';
    const canonicalTeacherId = isTeacherSender
      ? teacherObj?.teacher_id || teacherObj?.id || senderId
      : receiverId;
    const existingMatchingThread = conversations.find(
      (c) =>
        (c.student_id === studentObj?.student_id || c.student_id === studentObj?.id) &&
        (c.teacher_id === canonicalTeacherId ||
          (teacherObj?.id && c.teacher_id === teacherObj.id) ||
          (teacherObj?.teacher_id && c.teacher_id === teacherObj.teacher_id))
    );
    const convId =
      existingMatchingThread?.conversation_id ||
      `conv_${canonicalTeacherId}_${canonicalStudentId}`;
    const defaultSubject = isTeacherSender ? 'পড়া ও ডায়েরি রিপোর্ট' : 'পড়া ও ডায়েরি সংক্রান্ত জিজ্ঞাসা';

    const payload: Partial<DirectMessage> = {
      institution_id: institution.id,
      conversation_id: convId,
      sender_id: senderId,
      sender_name: senderName,
      sender_role: senderRole as any,
      receiver_id: receiverId,
      receiver_name: receiverName,
      receiver_role: receiverRole as any,
      student_id: studentObj?.student_id || studentObj?.id,
      student_name: studentObj?.name_bn || 'শিক্ষার্থী',
      student_roll: studentObj?.roll_no || '০১',
      class_name:
        classes.find((c) => c.id === studentObj?.class_id)?.name_bn ||
        studentObj?.class_id ||
        classes[0]?.name_bn ||
        'প্রযোজ্য শ্রেণি',
      subject: newChatSubject || defaultSubject,
      message_text: newChatMessage.trim(),
    };

    setIsStartingChat(true);
    try {
      const res = await fetchWithAuthRetry(
        '/api/messages/send',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        institution.id
      );

      if (res.ok) {
        showToast('নতুন বার্তা সফলভাবে প্রেরণ করা হয়েছে', 'success');
        setShowNewChatModal(false);
        setNewChatMessage('');
        setNewChatSubject('');
        await fetchConversations();
        setActiveConversationId(convId);
        setMobileView('chat');
      } else {
        let errMsg = 'বার্তা পাঠাতে ব্যর্থ হয়েছে';
        try {
          const json = await res.json();
          if (json?.error) errMsg = json.error;
        } catch {
          // ignore
        }
        showToast(errMsg, 'error');
      }
    } catch {
      showToast('সার্ভার যোগাযোগে ব্যর্থতা', 'error');
    } finally {
      setIsStartingChat(false);
    }
  };

  const isMadrasa = !institution?.category || MADRASA_CHAT_CATEGORIES.includes(institution.category);
  const quickPresets = useMemo(() => getQuickPresets(isTeacherOrAdmin, isMadrasa), [isTeacherOrAdmin, isMadrasa]);
  const subjectQuickTags = useMemo(() => getSubjectQuickTags(isTeacherOrAdmin), [isTeacherOrAdmin]);

  return (
    <div className="w-full max-w-full min-w-0 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col h-[740px] max-h-[85vh]">
      {/* Top Banner / Multi-Tenant Isolation Indicator */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-3 min-w-0 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-9 h-9 rounded-xl bg-emerald-600/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
              <span className="truncate">শিক্ষক ও অভিভাবক সরাসরি বার্তা হাব</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 shrink-0">
                নিরাপদ ও মাল্টি-টেন্যান্ট
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {institution.name_bn} • শুধুমাত্র শিক্ষার্থী সংশ্লিষ্ট শিক্ষক ও অভিভাবক দেখতে পাবেন
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => fetchConversations()}
            disabled={isLoading}
            className="p-2 rounded-xl text-slate-600 hover:text-slate-900 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="রিফ্রেশ করুন"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowNewChatModal(true)}
            className="flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>নতুন কথোপকথন শুরু</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Left List + Right Chat */}
      <div className="flex-1 flex min-w-0 min-h-0 overflow-hidden">
        <ChatThreadListSidebar
          mobileView={mobileView}
          hasActiveThread={Boolean(activeThread)}
          isTeacherOrAdmin={isTeacherOrAdmin}
          defaultRecipientRole={defaultRecipientRole}
          currentUserId={currentUserId}
          conversations={conversations}
          filteredConversations={filteredConversations}
          activeConversationId={activeConversationId}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          availableClassNames={availableClassNames}
          selectedClassFilter={selectedClassFilter}
          setSelectedClassFilter={setSelectedClassFilter}
          filterTab={filterTab}
          setFilterTab={setFilterTab}
          students={students}
          teachers={teachers}
          guardians={guardians}
          onSelectThread={(convId) => {
            setActiveConversationId(convId);
            setMobileView('chat');
          }}
          onOpenNewChatModal={() => setShowNewChatModal(true)}
        />

        <ActiveChatWindow
          mobileView={mobileView}
          setMobileView={setMobileView}
          activeThread={activeThread}
          activeMessages={activeMessages}
          isTeacherOrAdmin={isTeacherOrAdmin}
          defaultRecipientRole={defaultRecipientRole}
          currentUserId={currentUserId}
          students={students}
          teachers={teachers}
          guardians={guardians}
          quickPresets={quickPresets}
          inputText={inputText}
          setInputText={setInputText}
          audioSimulation={audioSimulation}
          setAudioSimulation={setAudioSimulation}
          isSending={isSending}
          messagesEndRef={messagesEndRef}
          onSendMessage={handleSendMessage}
          onOpenNewChatModal={() => setShowNewChatModal(true)}
        />
      </div>

      {/* New Conversation Modal */}
      <NewConversationModal
        isOpen={showNewChatModal}
        isTeacherOrAdmin={isTeacherOrAdmin}
        students={isTeacherOrAdmin ? activeStudents : authorizedGuardianStudents}
        modalFilteredStudents={modalFilteredStudents}
        teachers={activeTeachers}
        classes={classes}
        resolvedGuardianStudent={resolvedGuardianStudent}
        modalClassFilter={modalClassFilter}
        setModalClassFilter={setModalClassFilter}
        newChatStudentId={newChatStudentId}
        setNewChatStudentId={setNewChatStudentId}
        newChatTeacherId={newChatTeacherId}
        setNewChatTeacherId={setNewChatTeacherId}
        newChatSubject={newChatSubject}
        setNewChatSubject={setNewChatSubject}
        newChatMessage={newChatMessage}
        setNewChatMessage={setNewChatMessage}
        subjectQuickTags={subjectQuickTags}
        onClose={() => setShowNewChatModal(false)}
        onSubmit={handleStartNewConversation}
      />
    </div>
  );
};
