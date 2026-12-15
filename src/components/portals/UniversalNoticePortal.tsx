import React, { useState, useEffect } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { CMSNotice } from '../../types';
import {
  NOTICE_AUTHORITY_ROLES,
  MADRASA_NOTICE_CATEGORIES,
  NoticeChannelFilter,
  NoticeFormErrors,
  NoticeFormState,
  NoticePreset,
  generateNoticeMemoNo,
  buildInitialNoticeForm,
  getNoticePresets,
} from './universal-notice/universalNoticeHelpers';
import { NoticeHeaderMetricsAndFilters } from './universal-notice/NoticeHeaderMetricsAndFilters';
import { NoticeFeedList } from './universal-notice/NoticeFeedList';
import { CreateNoticeModal } from './universal-notice/CreateNoticeModal';
import { NoticeViewAndPrintModals } from './universal-notice/NoticeViewAndPrintModals';

export const UniversalNoticePortal: React.FC = () => {
  const {
    institution,
    notices,
    addNotice,
    updateNotice,
    deleteNotice,
    dispatchServerSMSBatch,
    showToast,
    currentUserRole,
    currentUserRoles = [],
    currentUserDetails,
  } = useERP();
  const { students = [] } = useAcademic();

  const canManageNotices = Boolean(
    NOTICE_AUTHORITY_ROLES.includes(currentUserRole) ||
    currentUserRoles.some((r) => NOTICE_AUTHORITY_ROLES.includes(r)) ||
    (currentUserDetails && currentUserDetails.type === 'admin')
  );

  const isMadrasa = !institution.category || MADRASA_NOTICE_CATEGORIES.includes(institution.category);
  const headTitle = isMadrasa ? 'মুহতামিম ও অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক';
  const instTypeWord = isMadrasa ? 'মাদ্রাসার' : 'প্রতিষ্ঠানের';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedChannel, setSelectedChannel] = useState<NoticeChannelFilter>('all');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedNoticeToView, setSelectedNoticeToView] = useState<CMSNotice | null>(null);
  const [selectedNoticeToPrint, setSelectedNoticeToPrint] = useState<CMSNotice | null>(null);
  const [formErrors, setFormErrors] = useState<NoticeFormErrors>({});

  const [formData, setFormData] = useState<NoticeFormState>(() =>
    buildInitialNoticeForm(institution, notices.length, headTitle)
  );

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      notice_no: generateNoticeMemoNo(institution.code, notices.length),
      signed_by: `${institution.principal_name} (${headTitle})`,
    }));
  }, [institution.id, institution.code, institution.principal_name, headTitle, notices.length]);

  const noticePresets = getNoticePresets(institution, isMadrasa, instTypeWord);

  const applyPreset = (preset: NoticePreset) => {
    setFormErrors({});
    setFormData((prev) => ({
      ...prev,
      title_bn: preset.title,
      category: preset.category,
      priority: preset.priority,
      content_bn: preset.content,
      notice_no: prev.notice_no || generateNoticeMemoNo(institution.code, notices.length),
    }));
    showToast(`"${preset.label}" টেমপ্লেট লোড হয়েছে`, 'info');
  };

  const openCreateModal = () => {
    if (!canManageNotices) {
      showToast('শুধুমাত্র কর্তৃপক্ষ ও অ্যাডমিন নতুন নোটিশ প্রকাশ করতে পারবেন', 'warning');
      return;
    }
    setFormErrors({});
    setFormData(buildInitialNoticeForm(institution, notices.length, headTitle));
    setIsCreateModalOpen(true);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageNotices) {
      showToast('শুধুমাত্র কর্তৃপক্ষ ও অ্যাডমিন নতুন নোটিশ প্রকাশ করতে পারবেন', 'warning');
      return;
    }
    const errors: NoticeFormErrors = {};

    const cleanTitle = (formData.title_bn || '').trim();
    const cleanContent = (formData.content_bn || '').trim();

    if (!cleanTitle) {
      errors.title_bn = 'অনুগ্রহ করে নোটিশের শিরোনাম লিখুন';
    }
    if (!cleanContent) {
      errors.content_bn = 'অনুগ্রহ করে নোটিশের মূল বক্তব্য বা বিবরণ লিখুন';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      showToast('অনুগ্রহ করে নোটিশের শিরোনাম ও বিস্তারিত বক্তব্য পূরণ করুন', 'warning');
      return;
    }

    setFormErrors({});

    const finalNoticeNo = (formData.notice_no || '').trim() || generateNoticeMemoNo(institution.code, notices.length);
    const finalSignedBy = (formData.signed_by || '').trim() || `${institution.principal_name} (${headTitle})`;
    const finalPublishDate = formData.publish_date || new Date().toISOString().split('T')[0];

    const activeSmsRecipients = (students || []).filter(
      (s) => s.status !== 'transferred' && Boolean((s.guardian_mobile || s.mobile || '').trim())
    );
    let actualSmsSentCount = 0;

    if (formData.send_sms_alert && activeSmsRecipients.length > 0 && dispatchServerSMSBatch) {
      const batchItems = activeSmsRecipients
        .map((s) => ({
          to: (s.guardian_mobile || s.mobile || '').trim(),
          recipient_name: s.name_bn,
          template_type: 'Notice',
          message: `${cleanTitle}: ${cleanContent.slice(0, 120)}`,
        }))
        .filter((item) => item.to.length >= 8);
      if (batchItems.length > 0) {
        const batchRes = await dispatchServerSMSBatch({ items: batchItems });
        actualSmsSentCount = batchRes.sent_count || 0;
      }
    }

    addNotice({
      title_bn: cleanTitle,
      title: cleanTitle,
      title_en: formData.title_en || cleanTitle,
      notice_no: finalNoticeNo,
      category: formData.category,
      priority: formData.priority,
      publish_date: finalPublishDate,
      effective_date: formData.effective_date || finalPublishDate,
      content_bn: cleanContent,
      content: cleanContent,
      signed_by: finalSignedBy,
      attachment_name: (formData.attachment_name || '').trim() || undefined,
      distribute_to_web: formData.distribute_to_web,
      distribute_to_student_portal: formData.distribute_to_student_portal,
      distribute_to_teacher_portal: formData.distribute_to_teacher_portal,
      distribute_to_admin_portal: formData.distribute_to_admin_portal,
      send_in_app_notification: formData.send_in_app_notification,
      send_sms_alert: formData.send_sms_alert,
      is_pinned: formData.priority === 'emergency',
      is_published: true,
      sms_sent_count: actualSmsSentCount,
    });

    setIsCreateModalOpen(false);
  };

  const togglePin = (notice: CMSNotice) => {
    if (!canManageNotices) return;
    updateNotice(notice.id, { is_pinned: !notice.is_pinned });
  };

  const filteredNotices = notices.filter((n) => {
    const titleMatch =
      (n.title_bn || n.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (n.content_bn || n.content || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (n.notice_no || '').toLowerCase().includes(searchQuery.toLowerCase());
    const categoryMatch = selectedCategory === 'all' || n.category === selectedCategory;

    let channelMatch = true;
    if (selectedChannel === 'web') channelMatch = n.distribute_to_web !== false;
    if (selectedChannel === 'student') channelMatch = n.distribute_to_student_portal !== false;
    if (selectedChannel === 'teacher') channelMatch = n.distribute_to_teacher_portal !== false;
    if (selectedChannel === 'urgent') channelMatch = n.priority === 'emergency' || n.priority === 'important';

    return titleMatch && categoryMatch && channelMatch;
  });

  const totalNotices = notices.length;
  const webNoticesCount = notices.filter((n) => n.distribute_to_web !== false).length;
  const studentNoticesCount = notices.filter((n) => n.distribute_to_student_portal !== false).length;
  const teacherNoticesCount = notices.filter((n) => n.distribute_to_teacher_portal !== false).length;
  const totalSmsSent = notices.reduce((sum, n) => sum + (n.sms_sent_count || 0), 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <NoticeHeaderMetricsAndFilters
        canManageNotices={canManageNotices}
        openCreateModal={openCreateModal}
        totalNotices={totalNotices}
        webNoticesCount={webNoticesCount}
        studentNoticesCount={studentNoticesCount}
        teacherNoticesCount={teacherNoticesCount}
        totalSmsSent={totalSmsSent}
        selectedChannel={selectedChannel}
        setSelectedChannel={setSelectedChannel}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
      />

      <NoticeFeedList
        filteredNotices={filteredNotices}
        institution={institution}
        studentsCount={students.length}
        canManageNotices={canManageNotices}
        openCreateModal={openCreateModal}
        onViewNotice={setSelectedNoticeToView}
        onPrintNotice={setSelectedNoticeToPrint}
        onTogglePin={togglePin}
        onDeleteNotice={deleteNotice}
      />

      <CreateNoticeModal
        isOpen={isCreateModalOpen}
        canManageNotices={canManageNotices}
        institution={institution}
        isMadrasa={isMadrasa}
        formData={formData}
        setFormData={setFormData}
        formErrors={formErrors}
        setFormErrors={setFormErrors}
        noticePresets={noticePresets}
        applyPreset={applyPreset}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handlePublish}
      />

      <NoticeViewAndPrintModals
        institution={institution}
        headTitle={headTitle}
        instTypeWord={instTypeWord}
        selectedNoticeToView={selectedNoticeToView}
        setSelectedNoticeToView={setSelectedNoticeToView}
        selectedNoticeToPrint={selectedNoticeToPrint}
        setSelectedNoticeToPrint={setSelectedNoticeToPrint}
        showToast={showToast}
      />
    </div>
  );
};
