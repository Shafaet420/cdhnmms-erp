import React, { useState } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import {
  MessageSquare,
  Send,
  Users,
  CheckCircle2,
  Clock,
  Sparkles,
  Smartphone,
  AlertTriangle,
} from 'lucide-react';

import { WhatsAppBotPortal } from './WhatsAppBotPortal';
import { TeacherGuardianChatHub } from '../common/TeacherGuardianChatHub';
import { AccessDeniedShield } from '../common/AccessDeniedShield';
import { ActionSubmitButton, useSubmitLock } from '../common/SubmitActionControls';

const SUB_ADMIN_ROLES = [
  'institution_admin',
  'principal',
  'vice_principal',
  'madrasa_admin',
  'nurani_admin',
  'hifz_admin',
  'school_admin',
  'cadet_admin',
  'coaching_admin',
  'branch_admin',
];
const COMMUNICATION_ALLOWED_ROLES = [
  'super_admin',
  ...SUB_ADMIN_ROLES,
  'teacher',
  'office_staff',
  'accountant',
  'admission_officer',
];
const SMS_BROADCAST_ROLES = [
  'super_admin',
  ...SUB_ADMIN_ROLES,
  'office_staff',
  'accountant',
  'admission_officer',
];
const WHATSAPP_BOT_ROLES = [
  'super_admin',
  ...SUB_ADMIN_ROLES,
  'office_staff',
  'accountant',
  'admission_officer',
];

export const CommunicationPortal: React.FC = () => {
  const {
    institution,
    smsLogs,
    dispatchServerSMS,
    dispatchServerSMSBatch,
    tenantMessagingSummary,
    showToast,
    currentUserRole,
    currentUserRoles = [],
    currentUserDetails,
  } = useERP();
  const { students, teachers, staffList = [] } = useAcademic();

  const activeRole = String(currentUserRole || '').trim().toLowerCase();
  const isSuperAdmin = Boolean(
    currentUserDetails &&
      (activeRole === 'super_admin' ||
        (currentUserDetails.type === 'admin' && currentUserDetails.id === 'admin'))
  );
  const canAccessCommunication = Boolean(
    currentUserDetails && (isSuperAdmin || COMMUNICATION_ALLOWED_ROLES.includes(activeRole))
  );
  const canBroadcastSms = Boolean(isSuperAdmin || SMS_BROADCAST_ROLES.includes(activeRole));
  const canManageWhatsApp = Boolean(isSuperAdmin || WHATSAPP_BOT_ROLES.includes(activeRole));

  const smsQuota = tenantMessagingSummary?.quota;
  const isSmsConfigured = Boolean(tenantMessagingSummary?.sms_configured);
  const globalSmsOn = tenantMessagingSummary?.global_sms_enabled ?? false;
  const isSmsActive = Boolean(isSmsConfigured && globalSmsOn && (smsQuota?.sms_enabled ?? false));
  const totalSmsCredits = Number(smsQuota?.sms_remaining ?? 0);
  const { isSubmitting: isSendingBulk, runWithLock } = useSubmitLock();

  const activeStudents = (students || []).filter((s) => s.status !== 'transferred');
  const activeTeachers = (teachers || []).filter((t) => t.status !== 'inactive' && t.status !== 'resigned');
  const activeStaff = (staffList || []).filter((st) => st.status !== 'inactive');

  const [activeTab, setActiveTab] = useState<'sms' | 'whatsapp' | 'chat'>('chat');
  const [recipientGroup, setRecipientGroup] = useState<'all_students' | 'all_teachers' | 'custom'>('all_students');
  const [customMobile, setCustomMobile] = useState('');
  const [smsText, setSmsText] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('none');

  const templates = [
    {
      id: 'fee_reminder',
      title: 'মাসিক ফি বকেয়া পরিশোধের তাগিদ',
      text: `আসসালামু আলাইকুম, ${institution.name_bn}-এর চলতি মাসের বেতন ও ফি আগামী ১০ তারিখের মধ্যে পরিশোধ করার জন্য অনুরোধ করা হলো।`,
    },
    {
      id: 'exam_routine',
      title: '১ম সাময়িক পরীক্ষার সময়সূচি বিজ্ঞপ্তি',
      text: `আসসালামু আলাইকুম, আগামী ১৫ তারিখ থেকে ${institution.name_bn}-এর ১ম সাময়িক পরীক্ষা শুরু হবে। সকল শিক্ষার্থীকে প্রবেশপত্র সংগ্রহ করতে বলা হচ্ছে।`,
    },
    {
      id: 'admission_interview',
      title: 'ভর্তি সাক্ষাৎকার ও ফি জমাদানের নোটিশ',
      text: `${institution.name_bn}: নতুন ভর্তিচ্ছু শিক্ষার্থীদের মৌখিক সাক্ষাৎকার ও ভর্তি ফি জমাদান কার্যক্রম চলছে। নির্ধারিত সময়ে অফিসে যোগাযোগ করুন।`,
    },
    {
      id: 'urgent_closure',
      title: 'জরুরি ছুটি সংক্রান্ত বার্তা',
      text: `আসসালামু আলাইকুম, বিশেষ কারণে আগামীকাল ${institution.name_bn}-এর সকল শ্রেণির পাঠদান স্থগিত থাকবে।`,
    },
  ];

  const handleApplyTemplate = (tmplId: string) => {
    setSelectedTemplate(tmplId);
    const tmpl = templates.find((t) => t.id === tmplId);
    if (tmpl) setSmsText(tmpl.text);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canBroadcastSms) {
      showToast('বাল্ক এসএমএস পাঠানোর অনুমতি আপনার নেই।', 'error');
      return;
    }
    if (!isSmsConfigured) {
      showToast('মাস্টার SMS গেটওয়ে এখনো কনফিগার করা হয়নি। সুপার এডমিন প্যানেল থেকে API সেট করুন।', 'warning');
      return;
    }
    if (!isSmsActive) {
      showToast('আপনার প্রতিষ্ঠানের বাল্ক SMS সার্ভিস বর্তমানে সুপার এডমিন কর্তৃক বন্ধ রয়েছে।', 'warning');
      return;
    }
    const trimmedMsg = smsText.trim();
    if (!trimmedMsg) {
      showToast('অনুগ্রহ করে এসএমএস এর বার্তা লিখুন', 'warning');
      return;
    }

    const targets: Array<{ mobile: string; name: string; template: 'Notice' | 'General' }> = [];
    if (recipientGroup === 'all_students') {
      activeStudents.forEach((s) => {
        const mob = (s.guardian_mobile || s.mobile || '').trim();
        if (mob) targets.push({ mobile: mob, name: s.name_bn, template: 'Notice' });
      });
      if (targets.length === 0) {
        showToast('সক্রিয় কোনো শিক্ষার্থীর অভিভাবকের মোবাইল নম্বর পাওয়া যায়নি।', 'warning');
        return;
      }
    } else if (recipientGroup === 'all_teachers') {
      activeTeachers.forEach((t) => {
        if ((t.mobile || '').trim()) targets.push({ mobile: t.mobile.trim(), name: t.name_bn, template: 'Notice' });
      });
      activeStaff.forEach((st) => {
        if ((st.mobile || '').trim()) targets.push({ mobile: st.mobile.trim(), name: st.name_bn, template: 'Notice' });
      });
      if (targets.length === 0) {
        showToast('কোনো সক্রিয় শিক্ষক বা স্টাফের মোবাইল নম্বর পাওয়া যায়নি।', 'warning');
        return;
      }
    } else {
      const cleanMobile = customMobile.trim();
      if (!cleanMobile || !/^[0-9+\-\s]{7,20}$/.test(cleanMobile)) {
        showToast('অনুগ্রহ করে একটি বৈধ মোবাইল নম্বর লিখুন (যেমন: 017xxxxxxxx)।', 'warning');
        return;
      }
      targets.push({ mobile: cleanMobile, name: 'নির্ধারিত প্রাপক', template: 'General' });
    }

    const isUnicode = /[^\x00-\x7F]/.test(trimmedMsg);
    const partsPerSms = trimmedMsg.length <= (isUnicode ? 70 : 160) ? 1 : Math.ceil(trimmedMsg.length / (isUnicode ? 67 : 153));
    const estimatedUnits = targets.length * partsPerSms;
    if (estimatedUnits > totalSmsCredits) {
      showToast(
        `পর্যাপ্ত SMS ব্যালেন্স নেই (প্রয়োজন: ${estimatedUnits} টি, বাকি: ${totalSmsCredits} টি)। নতুন প্যাক নিতে সুপার এডমিনের সাথে যোগাযোগ করুন।`,
        'warning'
      );
      return;
    }

    await runWithLock(async () => {
      if (targets.length === 1) {
        const t = targets[0];
        const res = await dispatchServerSMS({
          to: t.mobile,
          recipient_name: t.name,
          template_type: t.template,
          message: trimmedMsg,
          silent: true,
        });
        if (res.success) {
          showToast(
            res.mode === 'central_sandbox'
              ? '১ টি এসএমএস স্যান্ডবক্স মোডে প্রেরিত হয়েছে (ক্রেডিট কাটা হয়নি)।'
              : '১ টি এসএমএস সফলভাবে পাঠানো হয়েছে।',
            'success'
          );
          setSmsText('');
          setSelectedTemplate('none');
        } else {
          showToast(res.error || 'এসএমএস পাঠানো যায়নি।', 'warning');
        }
      } else {
        const res = await dispatchServerSMSBatch({
          items: targets.map((t) => ({
            to: t.mobile,
            recipient_name: t.name,
            template_type: t.template,
            message: trimmedMsg,
          })),
          silent: true,
        });
        if (res.success) {
          const modeSuffix =
            res.mode === 'central_sandbox' ? ' (স্যান্ডবক্স মোড — ক্রেডিট কাটা হয়নি)' : '';
          showToast(
            `মোট ${res.sent_count} টি এসএমএস সফলভাবে পাঠানো হয়েছে${res.failed_count > 0 ? ` (${res.failed_count} টি ব্যর্থ)` : ''}${modeSuffix}।`,
            res.failed_count > 0 ? 'warning' : 'success'
          );
          setSmsText('');
          setSelectedTemplate('none');
        } else {
          showToast(res.error || 'বাল্ক এসএমএস পাঠানো যায়নি।', 'warning');
        }
      }
    });
  };

  const instSmsLogs = smsLogs.filter((log: any) => !log.institution_id || log.institution_id === institution.id);

  if (!canAccessCommunication) {
    return (
      <AccessDeniedShield
        attemptedView="communication"
        userRole={currentUserRole}
        userRoles={currentUserRoles}
      />
    );
  }

  const safeTab =
    activeTab === 'whatsapp' && !canManageWhatsApp
      ? 'chat'
      : activeTab === 'sms' && !canBroadcastSms
      ? 'chat'
      : activeTab;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              যোগাযোগ ও স্বয়ংক্রিয় নোটিফিকেশন হাব
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            বাল্ক এসএমএস গেটওয়ে এবং মেটা হোয়াটসঅ্যাপ সেলফ-সার্ভিস বট ব্যবস্থাপনা
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-700 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('chat')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                safeTab === 'chat'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              শিক্ষক-অভিভাবক চ্যাট
            </button>
            {canBroadcastSms && (
              <button
                onClick={() => setActiveTab('sms')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  safeTab === 'sms'
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                বাল্ক এসএমএস
              </button>
            )}
            {canManageWhatsApp && (
              <button
                onClick={() => setActiveTab('whatsapp')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  safeTab === 'whatsapp'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-emerald-700 dark:text-emerald-400 hover:text-emerald-800'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                হোয়াটসঅ্যাপ বট
              </button>
            )}
          </div>

          {canBroadcastSms && (
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border ${
                !isSmsActive || totalSmsCredits <= 0
                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900'
              }`}
            >
              <Smartphone
                className={`w-4 h-4 ${
                  !isSmsActive || totalSmsCredits <= 0 ? 'text-rose-600' : 'text-emerald-600'
                }`}
              />
              <span
                className={`text-xs font-bold tabular-nums ${
                  !isSmsActive || totalSmsCredits <= 0
                    ? 'text-rose-800 dark:text-rose-300'
                    : 'text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {!isSmsConfigured ? (
                  'SMS গেটওয়ে সেট নেই'
                ) : isSmsActive ? (
                  <>
                    বাকি SMS: <strong>{totalSmsCredits.toLocaleString('en-US')} টি</strong>
                  </>
                ) : (
                  'SMS সার্ভিস বন্ধ'
                )}
              </span>
            </div>
          )}
        </div>
      </div>

      {safeTab === 'chat' ? (
        <TeacherGuardianChatHub />
      ) : safeTab === 'whatsapp' ? (
        <WhatsAppBotPortal />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* SMS Sender Box */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Send className="w-4 h-4 text-indigo-600" />
            <span>এসএমএস কম্পোজ ও ব্রডকাস্ট প্রেরক</span>
          </h3>

          <form onSubmit={handleSend} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">প্রাপক নির্বাচন (Recipients) *</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setRecipientGroup('all_students')}
                  className={`p-2.5 rounded-xl font-bold border transition-all ${
                    recipientGroup === 'all_students'
                      ? 'bg-indigo-50 border-indigo-500 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900'
                  }`}
                >
                  সকল শিক্ষার্থী ({activeStudents.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRecipientGroup('all_teachers')}
                  className={`p-2.5 rounded-xl font-bold border transition-all ${
                    recipientGroup === 'all_teachers'
                      ? 'bg-indigo-50 border-indigo-500 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900'
                  }`}
                >
                  সকল শিক্ষক ও স্টাফ ({activeTeachers.length + activeStaff.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRecipientGroup('custom')}
                  className={`p-2.5 rounded-xl font-bold border transition-all ${
                    recipientGroup === 'custom'
                      ? 'bg-indigo-50 border-indigo-500 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900'
                  }`}
                >
                  নির্দিষ্ট ফোন নম্বর
                </button>
              </div>
            </div>

            {recipientGroup === 'custom' && (
              <div>
                <label className="block font-semibold mb-1">মোবাইল নম্বর লিখুন</label>
                <input
                  type="tel"
                  value={customMobile}
                  onChange={(e) => setCustomMobile(e.target.value)}
                  placeholder="017xxxxxxxx"
                  className="w-full p-2.5 rounded-xl border bg-slate-50 dark:bg-slate-900"
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold">এসএমএস বার্তা লিখুন (বাংলা/English) *</label>
                <span className="text-[10px] text-slate-400 font-mono">
                  {(() => {
                    const isUni = /[^\x00-\x7F]/.test(smsText);
                    const parts =
                      smsText.length === 0
                        ? 1
                        : smsText.length <= (isUni ? 70 : 160)
                        ? 1
                        : Math.ceil(smsText.length / (isUni ? 67 : 153));
                    return `${smsText.length} অক্ষর (${isUni ? 'Unicode' : 'ASCII'}) | ${parts} SMS`;
                  })()}
                </span>
              </div>
              <textarea
                rows={4}
                required
                value={smsText}
                onChange={(e) => setSmsText(e.target.value)}
                placeholder="এখানে আপনার বার্তা টাইপ করুন..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <p className="font-semibold mb-1 text-slate-500">প্রস্তুতকৃত রেডিমেড টেমপ্লেট:</p>
              <div className="flex flex-wrap gap-1.5">
                {templates.map((tmpl) => (
                  <button
                    key={tmpl.id}
                    type="button"
                    onClick={() => handleApplyTemplate(tmpl.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      selectedTemplate === tmpl.id
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-700 hover:bg-indigo-50 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tmpl.title}
                  </button>
                ))}
              </div>
            </div>

            {(!isSmsActive || totalSmsCredits <= 0) && (
              <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {!isSmsConfigured
                    ? 'মাস্টার SMS গেটওয়ে এখনো কনফিগার করা হয়নি। সুপার এডমিনের মাধ্যমে API যুক্ত করুন।'
                    : !isSmsActive
                    ? 'আপনার প্রতিষ্ঠানের বাল্ক SMS সার্ভিস বর্তমানে সুপার এডমিন কর্তৃক বন্ধ রয়েছে।'
                    : 'আপনার SMS ব্যালেন্স শূন্য। নতুন SMS প্যাক নিতে সুপার এডমিনের সাথে যোগাযোগ করুন।'}
                </span>
              </div>
            )}

            <ActionSubmitButton
              isSubmitting={isSendingBulk}
              disabled={!isSmsActive || totalSmsCredits <= 0}
              label="এসএমএস ব্রডকাস্ট করুন (Send Now)"
              loadingLabel="এসএমএস পাঠানো হচ্ছে..."
              icon={<Send className="w-4 h-4" />}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md cursor-pointer"
            />
          </form>
        </div>

        {/* SMS Delivery Logs */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3 flex flex-col">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2 pb-2 border-b">
            <Clock className="w-4 h-4 text-emerald-600" />
            <span>সর্বশেষ ডেলিভারি লগ (SMS Logs)</span>
          </h3>

          <div className="space-y-2.5 overflow-y-auto max-h-96 text-xs">
            {instSmsLogs.length === 0 ? (
              <div className="p-8 text-center text-slate-400 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                <Clock className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                <p className="font-semibold text-slate-600 dark:text-slate-400">কোনো প্রেরিত এসএমএস এর রেকর্ড নেই</p>
                <p className="text-[10px] text-slate-400 mt-0.5">এসএমএস পাঠালে তাৎক্ষণিক ডেলিভারি স্ট্যাটাস এখানে দেখা যাবে</p>
              </div>
            ) : (
              instSmsLogs.slice(0, 25).map((log) => {
                const isFailed = log.status === 'Failed';
                const isSandbox = log.mode === 'central_sandbox';
                const badgeClass = isFailed
                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                  : isSandbox
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
                const badgeLabel = isFailed
                  ? log.delivery_status || 'ব্যর্থ (Failed)'
                  : isSandbox
                  ? log.delivery_status || 'স্যান্ডবক্স মোড'
                  : log.delivery_status || 'ডেলিভার্ড';
                return (
                  <div key={log.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-[11px]">
                    <div className="flex items-center justify-between text-slate-400">
                      <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400">{log.recipient_mobile}</span>
                      <span>{log.sent_at}</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 font-medium mt-1">{log.message}</p>
                    <span className={`mt-1.5 inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeClass}`}>
                      {badgeLabel}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
