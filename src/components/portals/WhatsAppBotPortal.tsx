import React, { useState, useRef, useEffect } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import {
  safeStorage,
  fetchSettingsBundle,
  fetchWithAuthRetry,
  invalidateSettingsBundleCache,
} from '../../utils/safeStorage';
import { Send, Smartphone, Sparkles, Settings, History } from 'lucide-react';
import {
  BotConfigState,
  BotTriggerItem,
  ChatMessage,
  buildDefaultBotTriggers,
  computeBotReply,
} from './whatsapp-bot/whatsappBotEngine';
import { WhatsAppSimulatorTab } from './whatsapp-bot/WhatsAppSimulatorTab';
import {
  WhatsAppBotSettingsTab,
  WhatsAppTriggersTab,
} from './whatsapp-bot/WhatsAppTriggersAndSettingsTabs';
import { WhatsAppDeliveryLogsTab } from './whatsapp-bot/WhatsAppDeliveryLogsTab';
import { AccessDeniedShield } from '../common/AccessDeniedShield';
import { isMadrasaCategory } from '../../utils/institutionCategory';

const WHATSAPP_BOT_ADMIN_ROLES = [
  'super_admin',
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

const WHATSAPP_BOT_ALLOWED_ROLES = [
  ...WHATSAPP_BOT_ADMIN_ROLES,
  'office_staff',
  'accountant',
  'admission_officer',
];

export const WhatsAppBotPortal: React.FC = () => {
  const {
    institution,
    showToast,
    notices = [],
    currentUserRole,
    currentUserRoles = [],
    currentUserDetails,
    tenantMessagingSummary,
    refreshMessagingQuota,
    applyQuotaUpdate,
    navigateToSuperAdminTab,
    setCurrentView,
  } = useERP();
  const activeRole = String(currentUserRole || '').trim().toLowerCase();
  const isSuperAdmin = Boolean(
    currentUserDetails &&
      (activeRole === 'super_admin' ||
        (currentUserDetails.type === 'admin' && currentUserDetails.id === 'admin'))
  );
  const canManageBotSettings = Boolean(
    currentUserDetails && (isSuperAdmin || WHATSAPP_BOT_ADMIN_ROLES.includes(activeRole))
  );
  const canAccessWhatsAppBot = Boolean(
    currentUserDetails && (isSuperAdmin || WHATSAPP_BOT_ALLOWED_ROLES.includes(activeRole))
  );
  const {
    students = [],
    classes = [],
    exams = [],
    subjects = [],
    routines = [],
    examMarks = [],
    attendanceRecords = [],
  } = useAcademic();
  const { invoices = [] } = useFinance();

  const isMadrasa = isMadrasaCategory(institution?.category);

  const [activeTab, setActiveTab] = useState<'simulator' | 'automated_triggers' | 'delivery_logs' | 'bot_settings'>('simulator');
  const [selectedSimStudentId, setSelectedSimStudentId] = useState<string>(students[0]?.id || '');

  // Chat Simulator State
  const [inputText, setInputText] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-01',
      sender: 'bot',
      text: `আসসালামু আলাইকুম! ${institution.name_bn}-এর অভিভাবক স্বয়ংক্রিয় হোয়াটসঅ্যাপ সেলফ-সার্ভিস সেবায় আপনাকে স্বাগতম।`,
      timestamp: '10:00 AM',
      type: 'text',
    },
    {
      id: 'msg-02',
      sender: 'bot',
      text: 'যেকোনো সেবা পেতে নিচের বাটনে চাপুন অথবা অপশন নম্বর লিখে পাঠান:\n\n১️⃣ পরীক্ষার ফলাফল ও মার্কশিট (RESULT)\n২️⃣ বকেয়া ফি ও বিকাশ পেমেন্ট (FEES)\n৩️⃣ শিক্ষার্থীর ডিজিটাল হাজিরা (ATTENDANCE)\n৪️⃣ আজকের ক্লাস রুটিন (ROUTINE)\n৫️⃣ জরুরি নোটিশ ও ছুটির বার্তা (NOTICE)\n৬️⃣ ছুটির আবেদন (LEAVE)',
      timestamp: '10:01 AM',
      type: 'menu',
    },
  ]);

  React.useEffect(() => {
    if (students.length > 0 && !students.some((s) => s.id === selectedSimStudentId)) {
      setSelectedSimStudentId(students[0].id);
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id === 'msg-01'
          ? {
              ...m,
              text: `আসসালামু আলাইকুম! ${institution.name_bn}-এর অভিভাবক স্বয়ংক্রিয় হোয়াটসঅ্যাপ সেলফ-সার্ভিস সেবায় আপনাকে স্বাগতম।`,
            }
          : m
      )
    );
  }, [institution.id, institution.name_bn, students, selectedSimStudentId]);

  const [isBotTyping, setIsBotTyping] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isBotTyping]);

  const todayStr = new Date().toISOString().split('T')[0];

  const currentInstId = institution.id || 'inst-001';
  const localBotKey = `cdhnms_whatsapp_bot_${currentInstId}`;
  const botDirtyRef = useRef(false);
  const lastBotTenantRef = useRef(currentInstId);

  const buildInitialBotConfig = (): BotConfigState => {
    const saved = safeStorage.getJSON<any>(localBotKey, null);
    return {
      isEnabled: saved?.botConfig?.isEnabled ?? true,
      phoneNumber: saved?.botConfig?.phoneNumber ?? (institution.phone || ''),
      cloudApiVersion: saved?.botConfig?.cloudApiVersion || 'v21.0',
      webhookStatus: 'যাচাই চলছে...',
      verifiedName: saved?.botConfig?.verifiedName ?? (institution.name_bn || 'শিক্ষা প্রতিষ্ঠান'),
      autoReplyDelay: saved?.botConfig?.autoReplyDelay || '১ সেকেন্ড',
      defaultLanguage: saved?.botConfig?.defaultLanguage || 'বাংলা (Bangla)',
    };
  };

  // Automated Triggers State
  const [triggers, setTriggers] = useState<BotTriggerItem[]>(() => {
    const saved = safeStorage.getJSON<any>(localBotKey, null);
    if (Array.isArray(saved?.triggers) && saved.triggers.length > 0) {
      return saved.triggers;
    }
    return buildDefaultBotTriggers({ isMadrasa, attendanceRecords, invoices, examMarks, todayStr });
  });

  // Bot Configuration State
  const [botConfig, setBotConfigRaw] = useState<BotConfigState>(buildInitialBotConfig);

  const setBotConfig: React.Dispatch<React.SetStateAction<BotConfigState>> = (updater) => {
    botDirtyRef.current = true;
    setBotConfigRaw(updater);
  };

  // Hydrate persisted WhatsApp bot config from backend settings bundle on mount / tenant switch
  useEffect(() => {
    let isMounted = true;
    const switchedTenant = lastBotTenantRef.current !== currentInstId;
    if (switchedTenant) {
      lastBotTenantRef.current = currentInstId;
      botDirtyRef.current = false;
      const savedLocal = safeStorage.getJSON<any>(`cdhnms_whatsapp_bot_${currentInstId}`, null);
      if (savedLocal?.botConfig) {
        setBotConfigRaw((prev) => ({ ...prev, ...savedLocal.botConfig }));
      } else {
        setBotConfigRaw({
          isEnabled: true,
          phoneNumber: institution.phone || '',
          cloudApiVersion: 'v21.0',
          webhookStatus: 'যাচাই চলছে...',
          verifiedName: institution.name_bn || 'শিক্ষা প্রতিষ্ঠান',
          autoReplyDelay: '১ সেকেন্ড',
          defaultLanguage: 'বাংলা (Bangla)',
        });
      }
      if (Array.isArray(savedLocal?.triggers) && savedLocal.triggers.length > 0) {
        setTriggers(savedLocal.triggers);
      } else {
        setTriggers(buildDefaultBotTriggers({ isMadrasa, attendanceRecords, invoices, examMarks, todayStr }));
      }
    }

    fetchSettingsBundle(currentInstId)
      .then((json) => {
        if (!isMounted || !json?.success || !json?.data?.whatsappBotConfig) return;
        const remote = json.data.whatsappBotConfig;
        if (remote.botConfig && !botDirtyRef.current) {
          setBotConfigRaw((prev) => ({ ...prev, ...remote.botConfig, webhookStatus: prev.webhookStatus }));
        }
        if (Array.isArray(remote.triggers) && remote.triggers.length > 0 && !botDirtyRef.current) {
          setTriggers(remote.triggers);
        }
        safeStorage.setJSON(`cdhnms_whatsapp_bot_${currentInstId}`, remote);
      })
      .catch(() => {});

    fetchWithAuthRetry('/api/whatsapp/webhook-status', { method: 'GET' }, currentInstId)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!isMounted || !json?.success || !json?.data) return;
        const info = json.data;
        const verifyConfigured = Boolean(
          info.webhook_verify_configured ?? info.webhook_verified_token_configured
        );
        const cloudConfigured = Boolean(info.cloud_api_configured ?? info.live_api_configured);
        const statusLabel =
          info.status_label ||
          (verifyConfigured
            ? cloudConfigured
              ? 'Live & Connected'
              : 'Webhook Ready (Sandbox Outbound)'
            : cloudConfigured
            ? 'Outbound Live (Webhook Verify Token Pending)'
            : 'Sandbox Mode (Master API Unconfigured)');
        setBotConfigRaw((prev) => ({
          ...prev,
          webhookStatus: statusLabel,
          cloudApiVersion: info.api_version || prev.cloudApiVersion,
        }));
      })
      .catch(() => {
        if (!isMounted) return;
        setBotConfigRaw((prev) => ({ ...prev, webhookStatus: 'সংযোগ যাচাই করা যায়নি' }));
      });

    return () => {
      isMounted = false;
    };
  }, [currentInstId]);

  // Reset sentToday cleanly when the calendar day changes (never fabricate counts from DB records)
  useEffect(() => {
    setTriggers((prev) => {
      let changed = false;
      const next = prev.map((t) => {
        if (t.sentDate && t.sentDate !== todayStr && (t.sentToday || 0) > 0) {
          changed = true;
          return { ...t, sentToday: 0, sentDate: todayStr };
        }
        return t;
      });
      return changed ? next : prev;
    });
  }, [todayStr]);

  const persistBotPayload = async (
    nextConfig: BotConfigState,
    nextTriggers: BotTriggerItem[],
    silent = false,
    previousSnapshot?: { botConfig: BotConfigState; triggers: BotTriggerItem[] }
  ) => {
    const payload = { botConfig: nextConfig, triggers: nextTriggers };
    const prior = previousSnapshot || safeStorage.getJSON<any>(localBotKey, null);
    safeStorage.setJSON(localBotKey, payload);
    botDirtyRef.current = false;
    try {
      const res = await fetchWithAuthRetry(
        '/api/settings/collections',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ whatsappBotConfig: payload }),
        },
        currentInstId
      );
      if (res.ok) {
        invalidateSettingsBundleCache(currentInstId);
        if (!silent) {
          showToast('হোয়াটসঅ্যাপ বট সেটিংস সার্ভার ডাটাবেসে স্থায়ীভাবে সংরক্ষিত হয়েছে।', 'success');
        }
      } else if (res.status >= 400 && res.status < 500) {
        let errMsg = 'হোয়াটসঅ্যাপ বট সেটিংস সংরক্ষণের অনুমতি নেই বা তথ্য অগ্রহণযোগ্য।';
        try {
          const errJson = await res.json();
          if (errJson?.error) errMsg = String(errJson.error);
        } catch {}
        if (prior?.botConfig) setBotConfigRaw(prior.botConfig);
        if (Array.isArray(prior?.triggers)) setTriggers(prior.triggers);
        if (prior) safeStorage.setJSON(localBotKey, prior);
        showToast(errMsg, 'error');
      } else if (!silent) {
        showToast('হোয়াটসঅ্যাপ বট সেটিংস স্থানীয়ভাবে সংরক্ষিত হয়েছে (সার্ভার সিঙ্ক ব্যর্থ)।', 'warning');
      }
    } catch {
      if (!silent) {
        showToast('হোয়াটসঅ্যাপ বট সেটিংস স্থানীয়ভাবে সংরক্ষিত হয়েছে।', 'info');
      }
    }
  };

  const handleSaveBotSettings = () => {
    void persistBotPayload(botConfig, triggers, false);
  };

  const handleToggleTrigger = (triggerId: string) => {
    if (!canManageBotSettings) {
      showToast('অটোমেটেড ট্রিগার পরিবর্তনের অনুমতি কেবল প্রতিষ্ঠান অ্যাডমিনের রয়েছে।', 'warning');
      return;
    }
    const target = triggers.find((t) => t.id === triggerId);
    if (!target) return;
    const prevSnapshot = { botConfig, triggers };
    const nextTriggers = triggers.map((t) =>
      t.id === triggerId ? { ...t, isActive: !t.isActive } : t
    );
    setTriggers(nextTriggers);
    void persistBotPayload(botConfig, nextTriggers, true, prevSnapshot);
    showToast(
      `"${target.name}" ${!target.isActive ? 'সক্রিয়' : 'স্থগিত'} করা হয়েছে।`,
      'info'
    );
  };

  const handleUpdateTriggerTemplate = (
    triggerId: string,
    patch: { metaTemplateName?: string; metaTemplateLang?: string }
  ) => {
    if (!canManageBotSettings) return;
    const prevSnapshot = { botConfig, triggers };
    const nextTriggers = triggers.map((t) => (t.id === triggerId ? { ...t, ...patch } : t));
    setTriggers(nextTriggers);
    void persistBotPayload(botConfig, nextTriggers, true, prevSnapshot);
  };

  const handleSendMessage = (textToSend?: string) => {
    const text = textToSend || inputText;
    if (!text.trim()) return;

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type: 'text',
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsBotTyping(true);

    setTimeout(() => {
      const botReply = computeBotReply({
        userQuery: text,
        students,
        selectedSimStudentId,
        classes,
        exams,
        subjects,
        examMarks,
        invoices,
        attendanceRecords,
        routines,
        notices,
        institutionNameBn: institution.name_bn,
        institutionSession: institution.current_session,
        institutionDomain: institution.domain,
        isMadrasa,
      });
      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        sender: 'bot',
        text: botReply.text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        type: botReply.type,
        data: botReply.data,
      };

      setMessages((prev) => [...prev, botMsg]);
      setIsBotTyping(false);
    }, 700);
  };

  const handleSimulateTrigger = async (triggerId: string) => {
    const trg = triggers.find((t) => t.id === triggerId);
    if (!trg) return;

    const studentMap = new Map(students.map((s) => [String(s.id), s]));
    const studentByCodeMap = new Map(students.map((s) => [String(s.student_id), s]));
    const resolveStudent = (sid: string) => studentMap.get(sid) || studentByCodeMap.get(sid);

    let targetStudents: typeof students = [];
    if (triggerId === 'trg-01') {
      const absentIds = new Set(
        attendanceRecords
          .filter(
            (r) =>
              r.date === todayStr &&
              r.person_type === 'student' &&
              (r.status === 'absent' || r.status === 'Absent')
          )
          .map((r) => String(r.person_id || ''))
      );
      targetStudents = students.filter(
        (s) => absentIds.has(String(s.id)) || absentIds.has(String(s.student_id))
      );
    } else if (triggerId === 'trg-02') {
      const dueStudentIds = new Set(
        invoices
          .filter((inv) => inv.status !== 'Paid' && (inv.due_amount ?? inv.total_amount ?? 0) > 0)
          .map((inv) => String(inv.student_id || ''))
      );
      targetStudents = Array.from(dueStudentIds)
        .map((sid) => resolveStudent(sid))
        .filter((s): s is (typeof students)[number] => Boolean(s));
    } else if (triggerId === 'trg-03') {
      const resultIds = new Set(examMarks.map((m) => String(m.student_id || '')));
      targetStudents = Array.from(resultIds)
        .map((sid) => resolveStudent(sid))
        .filter((s): s is (typeof students)[number] => Boolean(s));
    } else {
      targetStudents = students;
    }

    const portalBase = institution.domain ? `https://${institution.domain}` : window.location.origin;

    const batchItems = targetStudents
      .map((s) => {
        const phone = String(s.guardian_mobile || s.mobile || '').trim();
        if (phone.length < 7) return null;

        const studentDue = invoices
          .filter(
            (inv) =>
              (inv.student_id === s.student_id || inv.student_id === s.id) &&
              inv.status !== 'Paid'
          )
          .reduce((sum, inv) => sum + (inv.due_amount ?? inv.total_amount ?? 0), 0);

        const stdMarks = examMarks.filter((m) => m.student_id === s.id || m.student_id === s.student_id);
        const avgGpa =
          stdMarks.length > 0
            ? (stdMarks.reduce((acc, m) => acc + Number(m.gpa ?? 0), 0) / stdMarks.length).toFixed(2)
            : 'N/A';

        const rendered = String(trg.template || '')
          .replace(/\[নাম\]/g, s.name_bn || s.name_en || 'শিক্ষার্থী')
          .replace(/\[রোল\]/g, String(s.roll_no || s.student_id || '—'))
          .replace(/\[তারিখ\]/g, todayStr)
          .replace(/\[পরিমাণ\]/g, studentDue.toLocaleString('bn-BD'))
          .replace(/\[জিপিএ\]/g, avgGpa)
          .replace(/\[প্রতিষ্ঠান\]/g, institution.name_bn || 'প্রতিষ্ঠান')
          .replace(/\[পেমেন্ট লিংক\]/g, `${portalBase}/#/pay/${s.roll_no || s.student_id}`)
          .replace(/\[লিংক\]/g, portalBase);

        const metaTplName = String(trg.metaTemplateName || '').trim();
        const metaTplLang = String(trg.metaTemplateLang || 'bn').trim();
        const studentName = s.name_bn || s.name_en || 'শিক্ষার্থী';

        return {
          to: phone,
          recipient_name: studentName,
          trigger_type: trg.name,
          message:
            rendered.trim() ||
            `আসসালামু আলাইকুম, ${institution.name_bn}-এর পক্ষ থেকে "${trg.name}" বিজ্ঞপ্তি (${studentName})।`,
          ...(metaTplName
            ? {
                template_name: metaTplName,
                template_lang: metaTplLang,
                template_params: [
                  studentName,
                  String(s.roll_no || s.student_id || '—'),
                  institution.name_bn || 'প্রতিষ্ঠান',
                ],
              }
            : {}),
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    if (batchItems.length === 0) {
      showToast(`ℹ️ "${trg.name}" পাঠানোর জন্য বর্তমানে কোনো বৈধ প্রাপক মোবাইল নম্বর পাওয়া যায়নি।`, 'info');
      return;
    }

    const waQuota = tenantMessagingSummary?.quota;
    if (!tenantMessagingSummary?.whatsapp_configured) {
      showToast(
        'কেন্দ্রীয় WhatsApp গেটওয়ে এখনো সেট করা হয়নি। সুপার এডমিন প্যানেল থেকে API কনফিগার করুন।',
        'warning'
      );
      return;
    }
    const globalWaOn = Boolean(tenantMessagingSummary?.global_whatsapp_enabled);
    if (!globalWaOn || !waQuota?.whatsapp_enabled) {
      showToast(
        'আপনার প্রতিষ্ঠানের WhatsApp সার্ভিস বর্তমানে সুপার এডমিন কর্তৃক বন্ধ রয়েছে। চালু করতে সুপার এডমিনের সাথে যোগাযোগ করুন।',
        'warning'
      );
      return;
    }
    if (waQuota.whatsapp_remaining <= 0) {
      showToast('আপনার WhatsApp ব্যালেন্স শূন্য। নতুন প্যাক নিতে সুপার এডমিনের সাথে যোগাযোগ করুন।', 'warning');
      return;
    }

    const CHUNK_SIZE = 100;
    let deliveredCount = 0;
    let blockedOrErrorMsg = '';

    for (let i = 0; i < batchItems.length; i += CHUNK_SIZE) {
      const chunk = batchItems.slice(i, i + CHUNK_SIZE);
      try {
        const res = await fetchWithAuthRetry(
          '/api/whatsapp/notify-batch',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items: chunk }),
          },
          currentInstId
        );
        const resJson = await res.json().catch(() => null);
        if (resJson?.quota) {
          applyQuotaUpdate(resJson.quota, currentInstId);
        }
        if (res.ok && resJson?.success) {
          deliveredCount += Number(resJson.sent_count || 0);
        } else {
          blockedOrErrorMsg =
            resJson?.error ||
            'হোয়াটসঅ্যাপ সার্ভিস বন্ধ রয়েছে অথবা পর্যাপ্ত ব্যালেন্স নেই।';
          if (res.status === 402 || res.status === 403 || res.status === 503) {
            break;
          }
        }
      } catch {
        blockedOrErrorMsg = 'সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে।';
      }
    }

    if (deliveredCount === 0 && blockedOrErrorMsg) {
      showToast(blockedOrErrorMsg, 'warning');
      return;
    }

    if (deliveredCount === 0) {
      showToast(`"${trg.name}" পাঠানো যায়নি। হোয়াটসঅ্যাপ সার্ভিস ও প্রাপকের নম্বর যাচাই করুন।`, 'error');
      return;
    }

    showToast(
      `"${trg.name}" সফলভাবে ${deliveredCount} জন অভিভাবকের হোয়াটসঅ্যাপে প্রেরণ করা হয়েছে${blockedOrErrorMsg ? ` (${blockedOrErrorMsg})` : ''}!`,
      blockedOrErrorMsg ? 'warning' : 'success'
    );
    const prevSnapshot = { botConfig, triggers };
    const nextTriggers = triggers.map((t) =>
      t.id === triggerId
        ? {
            ...t,
            sentToday: (t.sentDate === todayStr ? t.sentToday || 0 : 0) + deliveredCount,
            sentDate: todayStr,
            lastRun: 'এইমাত্র',
          }
        : t
    );
    setTriggers(nextTriggers);
    void persistBotPayload(botConfig, nextTriggers, true, prevSnapshot);
  };

  if (!canAccessWhatsAppBot) {
    return (
      <AccessDeniedShield
        attemptedView="whatsapp_bot"
        userRole={currentUserRole}
        userRoles={currentUserRoles}
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-emerald-950 via-teal-900 to-slate-900 text-white p-6 rounded-2xl shadow-lg border border-emerald-500/30 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>কেন্দ্রীয় হোয়াটসঅ্যাপ ক্লাউড সার্ভিস</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {!tenantMessagingSummary?.whatsapp_configured
                  ? 'স্ট্যাটাস: গেটওয়ে সেট করা হয়নি'
                  : tenantMessagingSummary?.global_whatsapp_enabled === false ||
                    tenantMessagingSummary?.quota?.whatsapp_enabled === false
                  ? 'স্ট্যাটাস: বন্ধ (সুপার এডমিন নিয়ন্ত্রিত)'
                  : `বাকি WhatsApp ব্যালেন্স: ${Number(
                      tenantMessagingSummary?.quota?.whatsapp_remaining ?? 0
                    ).toLocaleString('en-US')} টি`}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              হোয়াটসঅ্যাপ সেলফ-সার্ভিস বট ও অভিভাবক নোটিফিকেশন
            </h1>
            <p className="text-sm text-emerald-200 mt-1 max-w-2xl">
              অভিভাবকরা ঘরে বসেই হোয়াটসঅ্যাপে রোল নম্বর লিখে ফলাফল, বকেয়া ফি, ডিজিটাল হাজিরা ও রুটিন পাবেন এবং স্বয়ংক্রিয়ভাবে অনুপস্থিতি অ্যালার্ট ও বাংলা কিউআর পেমেন্ট লিংক পৌঁছে যাবে।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setActiveTab('simulator')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'simulator'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 border border-emerald-400'
                  : 'bg-white/10 hover:bg-white/20 text-emerald-200 border border-white/10'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              লাইভ চ্যাট সিমুলেটর
            </button>
            <button
              onClick={() => setActiveTab('automated_triggers')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'automated_triggers'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 border border-emerald-400'
                  : 'bg-white/10 hover:bg-white/20 text-emerald-200 border border-white/10'
              }`}
            >
              <Send className="w-4 h-4" />
              স্বয়ংক্রিয় ট্রিগার ও ব্রডকাস্ট
            </button>
            <button
              onClick={() => setActiveTab('delivery_logs')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'delivery_logs'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 border border-emerald-400'
                  : 'bg-white/10 hover:bg-white/20 text-emerald-200 border border-white/10'
              }`}
            >
              <History className="w-4 h-4" />
              ডেলিভারি লগ
            </button>
            {canManageBotSettings && (
              <button
                onClick={() => setActiveTab('bot_settings')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'bot_settings'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 border border-emerald-400'
                    : 'bg-white/10 hover:bg-white/20 text-emerald-200 border border-white/10'
                }`}
              >
                <Settings className="w-4 h-4" />
                ব্যালেন্স ও বট সেটিংস
              </button>
            )}
          </div>
        </div>
      </div>

      {activeTab === 'simulator' && (
        <WhatsAppSimulatorTab
          students={students}
          selectedSimStudentId={selectedSimStudentId}
          setSelectedSimStudentId={setSelectedSimStudentId}
          institutionNameBn={institution.name_bn}
          botPhoneNumber={botConfig.phoneNumber || institution.phone || ''}
          autoReplyDelay={botConfig.autoReplyDelay}
          activeTriggerCount={triggers.filter((t) => t.isActive).length}
          totalTriggerCount={triggers.length}
          messages={messages}
          isBotTyping={isBotTyping}
          messagesEndRef={messagesEndRef}
          inputText={inputText}
          setInputText={setInputText}
          onSendMessage={handleSendMessage}
          onOpenPaymentGateway={() => setCurrentView('bangla_qr')}
          showToast={showToast}
        />
      )}

      {activeTab === 'automated_triggers' && (
        <WhatsAppTriggersTab
          triggers={triggers}
          canManageBotSettings={canManageBotSettings}
          onSimulateTrigger={handleSimulateTrigger}
          onToggleTrigger={handleToggleTrigger}
          onUpdateTriggerTemplate={handleUpdateTriggerTemplate}
        />
      )}

      {activeTab === 'delivery_logs' && <WhatsAppDeliveryLogsTab institutionId={currentInstId} />}

      {activeTab === 'bot_settings' && canManageBotSettings && (
        <WhatsAppBotSettingsTab
          botConfig={botConfig}
          setBotConfig={setBotConfig}
          messagingSummary={tenantMessagingSummary}
          isSuperAdmin={isSuperAdmin}
          onRefreshQuota={() => void refreshMessagingQuota(currentInstId)}
          onOpenSuperAdminConsole={isSuperAdmin ? () => navigateToSuperAdminTab('sms') : undefined}
          onSaveSettings={handleSaveBotSettings}
        />
      )}
    </div>
  );
};
