import { getInstitutions } from '../db/institutions.ts';
import { getStudents } from '../db/students.ts';
import { getInvoices } from '../db/finance.ts';
import { getExams, getExamMarks } from '../db/exams.ts';
import { getAttendanceRecords } from '../db/attendance.ts';
import { getNotices } from '../db/cms.ts';
import {
  consumeInstitutionMessagingQuotaAtomic,
  ensureMessagingControlHydrated,
  getGlobalMessagingConfigRaw,
  recordWhatsAppDispatchLog,
  refundInstitutionMessagingQuotaAtomic,
} from '../db/messagingControl.ts';
import { createServerPortalNotification } from '../db/portalNotifications.ts';
import { dispatchLiveWhatsAppCloud, formatSmsTimestamp } from './messagingProviders.ts';

function last10Digits(raw?: unknown): string {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

interface TenantPhoneCache {
  expiresAt: number;
  byPhoneNumberId: Map<string, string>;
  byInstPhone10: Map<string, string>;
  byGuardianPhone10: Map<string, Set<string>>;
  instNameMap: Map<string, string>;
}

let phoneIndexCache: TenantPhoneCache | null = null;

async function getTenantPhoneIndex(): Promise<TenantPhoneCache> {
  const now = Date.now();
  if (phoneIndexCache && phoneIndexCache.expiresAt > now) {
    return phoneIndexCache;
  }

  const byPhoneNumberId = new Map<string, string>();
  const byInstPhone10 = new Map<string, string>();
  const byGuardianPhone10 = new Map<string, Set<string>>();
  const instNameMap = new Map<string, string>();

  const institutions = await getInstitutions().catch(() => []);
  for (const inst of institutions || []) {
    const instId = String(inst?.id || '').trim();
    if (!instId) continue;
    instNameMap.set(instId, String(inst?.name_bn || inst?.name_en || 'প্রতিষ্ঠান').trim());

    const meta = (inst as any)?.metaPayload || {};
    const waPhoneId = String((inst as any)?.whatsapp_phone_number_id || meta?.whatsapp_phone_number_id || '').trim();
    if (waPhoneId) byPhoneNumberId.set(waPhoneId, instId);

    const phones = [
      (inst as any)?.whatsapp_number,
      (inst as any)?.phone,
      meta?.whatsapp_number,
      meta?.phone,
    ]
      .map(last10Digits)
      .filter((d) => d.length >= 10);
    for (const p of phones) {
      if (!byInstPhone10.has(p)) byInstPhone10.set(p, instId);
    }

    const students = await getStudents(instId).catch(() => []);
    for (const s of students || []) {
      const p = (s as any)?.metaPayload || {};
      const nums = [
        (s as any)?.guardian_mobile,
        p?.guardian_mobile,
        (s as any)?.mobile,
        p?.mobile,
      ]
        .map(last10Digits)
        .filter((d) => d.length >= 10);
      for (const n of nums) {
        let set = byGuardianPhone10.get(n);
        if (!set) {
          set = new Set<string>();
          byGuardianPhone10.set(n, set);
        }
        set.add(instId);
      }
    }
  }

  phoneIndexCache = {
    expiresAt: now + 45_000,
    byPhoneNumberId,
    byInstPhone10,
    byGuardianPhone10,
    instNameMap,
  };
  return phoneIndexCache;
}

export async function resolveInboundWhatsAppTenantFast(params: {
  phoneNumberId: string;
  displayPhoneNumber: string;
  senderPhone: string;
}): Promise<{ tenantId: string | null; instName: string }> {
  const index = await getTenantPhoneIndex();
  const targetPhoneId = String(params.phoneNumberId || '').trim();
  const targetDisplay10 = last10Digits(params.displayPhoneNumber);
  const sender10 = last10Digits(params.senderPhone);

  let tenantId: string | null = null;
  if (targetPhoneId && index.byPhoneNumberId.has(targetPhoneId)) {
    tenantId = index.byPhoneNumberId.get(targetPhoneId) || null;
  } else if (targetDisplay10 && index.byInstPhone10.has(targetDisplay10)) {
    tenantId = index.byInstPhone10.get(targetDisplay10) || null;
  } else if (sender10.length >= 10) {
    const matched = index.byGuardianPhone10.get(sender10);
    if (matched && matched.size === 1) {
      tenantId = Array.from(matched)[0];
    }
  }

  if (!tenantId) {
    const envDefault = String(process.env.WHATSAPP_DEFAULT_TENANT_ID || '').trim();
    tenantId = envDefault || null;
  }

  return {
    tenantId,
    instName: (tenantId && index.instNameMap.get(tenantId)) || 'CDHNMS ERP',
  };
}

function detectCommand(rawText: string): 'RESULT' | 'FEES' | 'ATTENDANCE' | 'ROUTINE' | 'NOTICE' | 'MENU' | null {
  const clean = String(rawText || '').trim().toLowerCase();
  if (!clean) return null;
  if (/^(result|results|mark|marks|ফলাফল|রেজাল্ট)\b/.test(clean)) return 'RESULT';
  if (/^(fee|fees|due|dues|bill|বকেয়া|ফি|বেতন)\b/.test(clean)) return 'FEES';
  if (/^(attendance|hajira|present|absent|হাজিরা|উপস্থিতি)\b/.test(clean)) return 'ATTENDANCE';
  if (/^(routine|exam|exams|রুটিন|পরীক্ষা)\b/.test(clean)) return 'ROUTINE';
  if (/^(notice|notices|নোটিশ)\b/.test(clean)) return 'NOTICE';
  if (/^(menu|help|hi|hello|salam|assalamu|মেনু|সাহায্য|সালাম)\b/.test(clean)) return 'MENU';
  return null;
}

async function buildGuardianAutoReplyText(params: {
  tenantId: string;
  instName: string;
  senderPhone: string;
  command: NonNullable<ReturnType<typeof detectCommand>>;
}): Promise<string> {
  const { tenantId, instName, senderPhone, command } = params;
  const sender10 = last10Digits(senderPhone);

  if (command === 'MENU') {
    return (
      `আসসালামু আলাইকুম! ${instName}-এর স্মার্ট WhatsApp সেবায় স্বাগতম।\n` +
      `তথ্য জানতে নিচের যেকোনো শব্দ লিখে পাঠান:\n` +
      `• RESULT — সর্বশেষ পরীক্ষার ফলাফল\n` +
      `• FEES — বকেয়া বেতন ও ফি তথ্য\n` +
      `• ATTENDANCE — সাম্প্রতিক হাজিরা রিপোর্ট\n` +
      `• ROUTINE — আসন্ন পরীক্ষার তালিকা\n` +
      `• NOTICE — সর্বশেষ নোটিশ`
    );
  }

  if (command === 'NOTICE') {
    const notices = await getNotices(tenantId).catch(() => []);
    const recent = (notices || []).slice(0, 3);
    if (recent.length === 0) {
      return `${instName}: বর্তমানে কোনো নতুন নোটিশ প্রকাশিত নেই।`;
    }
    const lines = recent.map((n: any, idx: number) => {
      const title = String(n?.title || n?.metaPayload?.title || 'নোটিশ').trim();
      const dt = String(n?.date || n?.created_at || '').slice(0, 10);
      return `${idx + 1}. ${title}${dt ? ` (${dt})` : ''}`;
    });
    return `${instName} — সর্বশেষ নোটিশ:\n${lines.join('\n')}`;
  }

  if (command === 'ROUTINE') {
    const exams = await getExams(tenantId).catch(() => []);
    const recent = (exams || []).slice(0, 4);
    if (recent.length === 0) {
      return `${instName}: বর্তমানে কোনো পরীক্ষার রুটিন নির্ধারিত নেই।`;
    }
    const lines = recent.map((e: any, idx: number) => {
      const name = String(e?.name || e?.title || 'পরীক্ষা').trim();
      const start = String(e?.start_date || e?.startDate || '').slice(0, 10);
      return `${idx + 1}. ${name}${start ? ` — শুরু: ${start}` : ''}`;
    });
    return `${instName} — পরীক্ষার সময়সূচি:\n${lines.join('\n')}`;
  }

  // Student-scoped commands: strictly match sender mobile inside THIS institution only
  const students = await getStudents(tenantId).catch(() => []);
  const linked = (students || []).filter((s: any) => {
    const p = s?.metaPayload || {};
    return (
      (sender10.length >= 10 && last10Digits(s?.guardian_mobile || p?.guardian_mobile) === sender10) ||
      (sender10.length >= 10 && last10Digits(s?.mobile || p?.mobile) === sender10)
    );
  });

  if (linked.length === 0) {
    return (
      `${instName}: আপনার এই মোবাইল নম্বরের সাথে কোনো নিবন্ধিত শিক্ষার্থী পাওয়া যায়নি। ` +
      `অনুগ্রহ করে অফিস থেকে অভিভাবক নম্বর হালনাগাদ করুন। (সাধারণ তথ্যের জন্য NOTICE বা MENU লিখুন)`
    );
  }

  const studentIds = new Set(linked.map((s: any) => String(s?.id || '')));

  if (command === 'FEES') {
    const invoices = await getInvoices(tenantId).catch(() => []);
    const myInvoices = (invoices || []).filter((inv: any) =>
      studentIds.has(String(inv?.student_id || inv?.studentId || ''))
    );
    const lines = linked.slice(0, 3).map((s: any) => {
      const sId = String(s?.id || '');
      const sName = String(s?.name_bn || s?.name_en || s?.name || 'শিক্ষার্থী');
      const unpaid = myInvoices.filter((inv: any) => {
        const invSid = String(inv?.student_id || inv?.studentId || '');
        const st = String(inv?.status || '').toLowerCase();
        return invSid === sId && st !== 'paid';
      });
      const dueSum = unpaid.reduce(
        (sum: number, inv: any) =>
          sum + Math.max(0, Number(inv?.due_amount ?? inv?.dueAmount ?? (Number(inv?.total_amount ?? inv?.amount ?? 0) - Number(inv?.paid_amount ?? 0)))),
        0
      );
      return dueSum > 0
        ? `• ${sName}: বকেয়া ৳${dueSum.toLocaleString('bn-BD')} (${unpaid.length}টি ইনভয়েস)`
        : `• ${sName}: কোনো বকেয়া নেই (পরিশোধিত)`;
    });
    return `${instName} — ফি ও বকেয়া তথ্য:\n${lines.join('\n')}`;
  }

  if (command === 'ATTENDANCE') {
    const records = await getAttendanceRecords(tenantId).catch(() => []);
    const myRecs = (records || []).filter((r: any) =>
      studentIds.has(String(r?.student_id || r?.studentId || r?.person_id || ''))
    );
    const lines = linked.slice(0, 3).map((s: any) => {
      const sId = String(s?.id || '');
      const sName = String(s?.name_bn || s?.name_en || s?.name || 'শিক্ষার্থী');
      const sRecs = myRecs
        .filter((r: any) => String(r?.student_id || r?.studentId || r?.person_id || '') === sId)
        .slice(0, 30);
      const present = sRecs.filter((r: any) => String(r?.status || '').toLowerCase() === 'present').length;
      const absent = sRecs.filter((r: any) => String(r?.status || '').toLowerCase() === 'absent').length;
      const late = sRecs.filter((r: any) => String(r?.status || '').toLowerCase() === 'late').length;
      return sRecs.length > 0
        ? `• ${sName}: উপস্থিত ${present}, অনুপস্থিত ${absent}, বিলম্ব ${late} (মোট ${sRecs.length} দিন)`
        : `• ${sName}: সাম্প্রতিক হাজিরা রেকর্ড পাওয়া যায়নি`;
    });
    return `${instName} — হাজিরা সারসংক্ষেপ:\n${lines.join('\n')}`;
  }

  // RESULT
  const marks = await getExamMarks(tenantId).catch(() => []);
  const myMarks = (marks || []).filter((m: any) =>
    studentIds.has(String(m?.student_id || m?.studentId || ''))
  );
  const lines = linked.slice(0, 3).map((s: any) => {
    const sId = String(s?.id || '');
    const sName = String(s?.name_bn || s?.name_en || s?.name || 'শিক্ষার্থী');
    const sMarks = myMarks.filter((m: any) => String(m?.student_id || m?.studentId || '') === sId);
    if (sMarks.length === 0) return `• ${sName}: এখনো প্রকাশিত ফলাফল পাওয়া যায়নি`;
    const totalObtained = sMarks.reduce((acc: number, m: any) => acc + Number(m?.marks_obtained ?? m?.obtained_marks ?? m?.marks ?? 0), 0);
    const totalFull = sMarks.reduce((acc: number, m: any) => acc + Number(m?.full_marks ?? m?.total_marks ?? 100), 0);
    const pct = totalFull > 0 ? Math.round((totalObtained / totalFull) * 100) : 0;
    return `• ${sName}: ${sMarks.length} বিষয়ে প্রাপ্ত নম্বর ${totalObtained}/${totalFull} (${pct}%)`;
  });
  return `${instName} — পরীক্ষার ফলাফল:\n${lines.join('\n')}`;
}

export async function handleInboundWhatsAppMessage(params: {
  phoneNumberId: string;
  displayPhoneNumber: string;
  senderPhone: string;
  textBody: string;
}): Promise<void> {
  const { tenantId, instName } = await resolveInboundWhatsAppTenantFast({
    phoneNumberId: params.phoneNumberId,
    displayPhoneNumber: params.displayPhoneNumber,
    senderPhone: params.senderPhone,
  });
  if (!tenantId) return;

  const command = detectCommand(params.textBody);
  let autoReplySummary = '';

  if (command) {
    await ensureMessagingControlHydrated(false);
    const rawWa = getGlobalMessagingConfigRaw().whatsapp;
    const isLiveConfigured = Boolean(rawWa.access_token && rawWa.phone_number_id);

    if (isLiveConfigured) {
      const consumption = await consumeInstitutionMessagingQuotaAtomic(tenantId, 'whatsapp', 1).catch(
        () => ({ ok: false } as const)
      );
      if (consumption.ok) {
        let refunded = false;
        try {
          const replyText = await buildGuardianAutoReplyText({
            tenantId,
            instName,
            senderPhone: params.senderPhone,
            command,
          });
          const live = await dispatchLiveWhatsAppCloud({
            apiVersion: rawWa.api_version || 'v21.0',
            phoneNumberId: rawWa.phone_number_id,
            accessToken: rawWa.access_token,
            to: params.senderPhone,
            message: replyText,
          });
          const metaMsgId = String(live.data?.messages?.[0]?.id || '').trim() || undefined;
          if (!live.ok) {
            await refundInstitutionMessagingQuotaAtomic(tenantId, 'whatsapp', 1).catch(() => {});
            refunded = true;
            await recordWhatsAppDispatchLog({
              institution_id: tenantId,
              recipient_mobile: params.senderPhone,
              recipient_name: 'অভিভাবক (ইনবাউন্ড)',
              trigger_type: `Auto-Reply (${command})`,
              message_type: 'text',
              message_preview: replyText.slice(0, 220),
              meta_message_id: metaMsgId,
              status: 'failed',
              error_message: live.error || 'Meta API Error',
              mode: 'live_master_api',
              units_used: 0,
              refunded: true,
              sent_at: formatSmsTimestamp(),
            }).catch(() => {});
            autoReplySummary = ` [অটো-রিপ্লাই ব্যর্থ — ক্রেডিট ফেরত]`;
          } else {
            await recordWhatsAppDispatchLog({
              institution_id: tenantId,
              recipient_mobile: params.senderPhone,
              recipient_name: 'অভিভাবক (ইনবাউন্ড)',
              trigger_type: `Auto-Reply (${command})`,
              message_type: 'text',
              message_preview: replyText.slice(0, 220),
              meta_message_id: metaMsgId,
              status: 'sent',
              mode: 'live_master_api',
              units_used: 1,
              sent_at: formatSmsTimestamp(),
            }).catch(() => {});
            autoReplySummary = ` [অটো-রিপ্লাই পাঠানো হয়েছে: ${command}]`;
          }
        } catch {
          if (!refunded) {
            await refundInstitutionMessagingQuotaAtomic(tenantId, 'whatsapp', 1).catch(() => {});
          }
        }
      } else {
        autoReplySummary = ` [অটো-রিপ্লাই স্কিপ: WhatsApp বন্ধ বা কোটা শূন্য]`;
      }
    }
  }

  createServerPortalNotification(tenantId, {
    institution_id: tenantId,
    target_portal: 'admin',
    title: `WhatsApp ইনবাউন্ড বার্তা (${params.senderPhone})`,
    message: `${params.textBody}${autoReplySummary}`.slice(0, 950),
    type: 'system',
    meta: { method: 'WhatsApp Cloud Webhook', action_view: 'whatsapp_bot' },
  });
}
