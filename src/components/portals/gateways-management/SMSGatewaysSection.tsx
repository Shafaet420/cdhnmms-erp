import React, { useState, useEffect, useMemo } from 'react';
import {
  Institution,
  TenantMessagingSummary,
  InstitutionMessagingQuota,
  SMSQueueItem,
} from '../../../types';
import {
  RefreshCw,
  Send,
  ShieldCheck,
  MessageSquare,
  MessageCircle,
  Lock,
  History,
  AlertTriangle,
  ExternalLink,
  PlusCircle,
  Clock,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { InstitutionPackRequestModal } from './InstitutionPackRequestModal';

interface SMSGatewaysSectionProps {
  selectedInstitution: Institution;
  effectiveInstId: string;
  isSuperAdmin?: boolean;
  canManage?: boolean;
  messagingSummary: TenantMessagingSummary | null;
  isQuotaLoading?: boolean;
  onRefreshQuota: (instId?: string) => Promise<TenantMessagingSummary | null>;
  onDispatchTestSMS: (params: {
    to: string;
    recipient_name?: string;
    template_type?: SMSQueueItem['template_type'];
    message: string;
    institution_id?: string;
  }) => Promise<{
    success: boolean;
    error?: string;
    code?: string;
    units_used?: number;
    mode?: 'live_master_api' | 'central_sandbox';
    quota?: InstitutionMessagingQuota;
  }>;
  onOpenSuperAdminConsole?: () => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const SMSGatewaysSection: React.FC<SMSGatewaysSectionProps> = ({
  selectedInstitution,
  effectiveInstId,
  isSuperAdmin = false,
  canManage = true,
  messagingSummary,
  isQuotaLoading = false,
  onRefreshQuota,
  onDispatchTestSMS,
  onOpenSuperAdminConsole,
  showToast,
}) => {
  const [channelFilter, setChannelFilter] = useState<'all' | 'sms' | 'whatsapp'>('all');
  const [testSmsMobile, setTestSmsMobile] = useState(selectedInstitution.phone || '');
  const [testSmsMessage, setTestSmsMessage] = useState(
    `আসসালামু আলাইকুম, এটি ${selectedInstitution.name_bn}-এর পরীক্ষামূলক এসএমএস বার্তা।`
  );
  const [isSendingTestSms, setIsSendingTestSms] = useState(false);
  const [isPackModalOpen, setIsPackModalOpen] = useState(false);

  useEffect(() => {
    setTestSmsMobile(selectedInstitution.phone || '');
    setTestSmsMessage(
      `আসসালামু আলাইকুম, এটি ${selectedInstitution.name_bn}-এর পরীক্ষামূলক এসএমএস বার্তা।`
    );
    void onRefreshQuota(effectiveInstId);
  }, [effectiveInstId, selectedInstitution.phone, selectedInstitution.name_bn, onRefreshQuota]);

  const quota = messagingSummary?.quota;
  const smsConfigured = Boolean(messagingSummary?.sms_configured);
  const waConfigured = Boolean(messagingSummary?.whatsapp_configured);
  const globalSmsOn = messagingSummary?.global_sms_enabled ?? false;
  const globalWaOn = messagingSummary?.global_whatsapp_enabled ?? false;
  const smsEnabled = Boolean(smsConfigured && globalSmsOn && (quota?.sms_enabled ?? false));
  const waEnabled = Boolean(waConfigured && globalWaOn && (quota?.whatsapp_enabled ?? false));
  const smsRemaining = Number(quota?.sms_remaining ?? 0);
  const smsTotal = Number(quota?.sms_total_allocated ?? 0);
  const smsUsed = Number(quota?.sms_used ?? 0);
  const waRemaining = Number(quota?.whatsapp_remaining ?? 0);
  const waTotal = Number(quota?.whatsapp_total_allocated ?? 0);
  const waUsed = Number(quota?.whatsapp_used ?? 0);

  const ledger = useMemo(() => {
    const items = messagingSummary?.ledger || [];
    if (channelFilter === 'all') return items;
    return items.filter((entry) => entry.channel === channelFilter);
  }, [messagingSummary?.ledger, channelFilter]);

  const packRequests = messagingSummary?.pack_requests || [];
  const defaultSmsRate = Number(messagingSummary?.sms_default_rate_bdt ?? 0.35);
  const defaultWaRate = Number(messagingSummary?.whatsapp_default_rate_bdt ?? 0.65);

  const canSendTestNow = canManage && smsEnabled && smsRemaining > 0;

  const formatDateBn = (iso?: string) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('bn-BD', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const ledgerTypeLabel = (type: string) => {
    if (type === 'purchase') return 'প্যাক ক্রয়';
    if (type === 'allocation') return 'ফ্রি বরাদ্দ';
    if (type === 'deduction') return 'কোটা কর্তন';
    return 'সমন্বয়';
  };

  const handleSendTestSMS = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) {
      showToast('টেস্ট এসএমএস পাঠানোর অনুমতি শুধুমাত্র প্রশাসকের।', 'error');
      return;
    }
    if (!smsConfigured) {
      showToast('মাস্টার SMS গেটওয়ে এখনো কনফিগার করা হয়নি। সুপার এডমিন প্যানেল থেকে API সেট করুন।', 'warning');
      return;
    }
    if (!smsEnabled) {
      showToast('আপনার প্রতিষ্ঠানের জন্য SMS সার্ভিস বর্তমানে সুপার এডমিন কর্তৃক বন্ধ রয়েছে।', 'warning');
      return;
    }
    if (smsRemaining <= 0) {
      showToast('পর্যাপ্ত SMS ব্যালেন্স নেই। নতুন প্যাক নিতে সুপার এডমিনের সাথে যোগাযোগ করুন।', 'warning');
      return;
    }
    const cleanMobile = testSmsMobile.trim();
    const cleanMsg = testSmsMessage.trim();
    if (!cleanMobile || !/^[0-9+\-\s]{7,20}$/.test(cleanMobile)) {
      showToast('অনুগ্রহ করে একটি বৈধ মোবাইল নম্বর প্রদান করুন।', 'warning');
      return;
    }
    if (!cleanMsg) {
      showToast('অনুগ্রহ করে টেস্ট এসএমএস বার্তা লিখুন।', 'warning');
      return;
    }
    setIsSendingTestSms(true);
    try {
      const res = await onDispatchTestSMS({
        to: cleanMobile,
        recipient_name: 'টেস্ট গ্রাহক',
        template_type: 'General',
        message: cleanMsg,
        institution_id: effectiveInstId,
      });
      if (res.success) {
        const usedUnits = Math.max(1, Number(res.units_used ?? 1));
        showToast(
          `${cleanMobile} নম্বরে টেস্ট এসএমএস পাঠানো হয়েছে (${usedUnits} ক্রেডিট ব্যবহৃত)।`,
          'success'
        );
      }
    } finally {
      setIsSendingTestSms(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Centralized Policy Notice */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              কেন্দ্রীয় বাল্ক SMS ও WhatsApp ব্যালেন্স (শুধুমাত্র দেখার জন্য)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              সকল প্রতিষ্ঠানের SMS ও WhatsApp API কেন্দ্রীয়ভাবে সুপার এডমিন পরিচালনা করেন। এখান থেকে আপনার প্রতিষ্ঠানের অবশিষ্ট ব্যালেন্স এবং সুপার এডমিন থেকে নেওয়া/কেনা প্যাকের হিসাব দেখতে পারবেন।
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void onRefreshQuota(effectiveInstId)}
            disabled={isQuotaLoading}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isQuotaLoading ? 'animate-spin' : ''}`} />
            ব্যালেন্স রিফ্রেশ
          </button>
          {canManage && !isSuperAdmin && (
            <button
              type="button"
              onClick={() => setIsPackModalOpen(true)}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              নতুন প্যাক রিকোয়েস্ট
            </button>
          )}
          {isSuperAdmin && onOpenSuperAdminConsole && (
            <button
              type="button"
              onClick={onOpenSuperAdminConsole}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              সুপার এডমিন API ও কোটা কন্ট্রোল
            </button>
          )}
        </div>
      </div>

      {/* 4-Column Read-Only Balance Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>বর্তমান বাকি SMS</span>
            <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {smsRemaining.toLocaleString('en-US')}
          </div>
          <div className="mt-1.5 text-[11px] font-semibold">
            {!smsConfigured ? (
              <span className="text-slate-500 dark:text-slate-400">গেটওয়ে সেট করা হয়নি</span>
            ) : !globalSmsOn ? (
              <span className="text-rose-600 dark:text-rose-400">কেন্দ্রীয় সার্ভিস বন্ধ</span>
            ) : !quota?.sms_enabled ? (
              <span className="text-rose-600 dark:text-rose-400">সুপার এডমিন কর্তৃক বন্ধ</span>
            ) : smsRemaining <= 0 ? (
              <span className="text-amber-600 dark:text-amber-400">ব্যালেন্স শেষ — রিচার্জ প্রয়োজন</span>
            ) : (
              <span className="text-emerald-700 dark:text-emerald-400">সার্ভিস সচল আছে</span>
            )}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>মোট কেনা / বরাদ্দ SMS</span>
            <ShieldCheck className="w-4 h-4 text-slate-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {smsTotal.toLocaleString('en-US')}
          </div>
          <p className="mt-1.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            মোট ব্যবহৃত: {smsUsed.toLocaleString('en-US')} টি
          </p>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>বর্তমান বাকি WhatsApp</span>
            <MessageCircle className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {waRemaining.toLocaleString('en-US')}
          </div>
          <div className="mt-1.5 text-[11px] font-semibold">
            {!waConfigured ? (
              <span className="text-slate-500 dark:text-slate-400">গেটওয়ে সেট করা হয়নি</span>
            ) : !globalWaOn ? (
              <span className="text-rose-600 dark:text-rose-400">কেন্দ্রীয় সার্ভিস বন্ধ</span>
            ) : !quota?.whatsapp_enabled ? (
              <span className="text-slate-500 dark:text-slate-400">সুপার এডমিন কর্তৃক বন্ধ</span>
            ) : waRemaining <= 0 ? (
              <span className="text-amber-600 dark:text-amber-400">ব্যালেন্স শেষ</span>
            ) : (
              <span className="text-teal-700 dark:text-teal-400">সার্ভিস সচল আছে</span>
            )}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>মোট কেনা / বরাদ্দ WhatsApp</span>
            <ShieldCheck className="w-4 h-4 text-slate-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {waTotal.toLocaleString('en-US')}
          </div>
          <p className="mt-1.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            মোট ব্যবহৃত: {waUsed.toLocaleString('en-US')} টি
          </p>
        </div>
      </div>

      {/* Institution Pack Recharge Requests Status */}
      {packRequests.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              আমার প্যাক রিচার্জ রিকোয়েস্টসমূহ ({packRequests.length})
            </h3>
            {canManage && !isSuperAdmin && (
              <button
                type="button"
                onClick={() => setIsPackModalOpen(true)}
                className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                + নতুন রিকোয়েস্ট
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {packRequests.slice(0, 10).map((req) => (
              <div key={req.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold uppercase text-slate-800 dark:text-slate-200">{req.channel}</span>
                    <span className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {req.quantity.toLocaleString('en-US')} টি
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      (৳ {req.total_price_bdt.toLocaleString('en-US', { minimumFractionDigits: 2 })})
                    </span>
                    <span className="text-slate-500">
                      • {req.payment_method} <code className="font-mono">{req.trx_id}</code>
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    তারিখ: {formatDateBn(req.requested_at)}
                    {req.review_note ? ` • মন্তব্য: ${req.review_note}` : ''}
                  </div>
                </div>
                <span
                  className={`self-start sm:self-center px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 ${
                    req.status === 'pending'
                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                      : req.status === 'approved'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                  }`}
                >
                  {req.status === 'pending' ? (
                    <Clock className="w-3 h-3" />
                  ) : req.status === 'approved' ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <XCircle className="w-3 h-3" />
                  )}
                  {req.status === 'pending' ? 'অপেক্ষমাণ' : req.status === 'approved' ? 'অনুমোদিত' : 'বাতিল'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Purchase & Allocation History Table (Own Institution Only) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              সুপার এডমিন থেকে নেওয়া ও কেনা SMS / WhatsApp হিস্ট্রি
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            {[
              { id: 'all', label: 'সব' },
              { id: 'sms', label: 'SMS' },
              { id: 'whatsapp', label: 'WhatsApp' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setChannelFilter(tab.id as any)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                  channelFilter === tab.id
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4 font-semibold">তারিখ ও সময়</th>
                <th className="py-3 px-4 font-semibold">চ্যানেল ও ধরন</th>
                <th className="py-3 px-4 font-semibold text-right">পরিমাণ</th>
                <th className="py-3 px-4 font-semibold text-right">মূল্য (৳)</th>
                <th className="py-3 px-4 font-semibold text-right">পরবর্তী ব্যালেন্স</th>
                <th className="py-3 px-4 font-semibold">বিবরণ / নোট</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {ledger.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    এখনো কোনো SMS বা WhatsApp ক্রয়/বরাদ্দ রেকর্ড পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                ledger.map((entry) => {
                  const isNeg = entry.quantity < 0;
                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">
                        {formatDateBn(entry.created_at)}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold uppercase text-slate-800 dark:text-slate-200">
                          {entry.channel}
                        </span>
                        <span className="text-slate-400 mx-1">•</span>
                        <span className="text-slate-600 dark:text-slate-300">{ledgerTypeLabel(entry.type)}</span>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-bold tabular-nums ${
                          isNeg
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {isNeg ? '' : '+'}
                        {entry.quantity.toLocaleString('en-US')}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-700 dark:text-slate-300">
                        {entry.total_price_bdt && entry.total_price_bdt > 0
                          ? `৳ ${entry.total_price_bdt.toLocaleString('en-US')}`
                          : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {entry.balance_after.toLocaleString('en-US')}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{entry.note}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Test SMS Dispatch Console (Uses Central Master API & Deducts Real Quota) */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              তাৎক্ষণিক টেস্ট SMS পাঠান
            </h3>
          </div>
          <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
            অবশিষ্ট ক্রেডিট: <strong className="text-slate-900 dark:text-slate-100">{smsRemaining.toLocaleString('en-US')}</strong>
          </span>
        </div>

        {!canSendTestNow && (
          <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              {!smsConfigured
                ? 'কেন্দ্রীয় মাস্টার SMS গেটওয়ে এখনো সেট করা হয়নি। সুপার এডমিন কনসোল থেকে API যুক্ত করুন।'
                : !smsEnabled
                ? 'আপনার প্রতিষ্ঠানের SMS সার্ভিস বর্তমানে সুপার এডমিন কর্তৃক বন্ধ রয়েছে।'
                : 'SMS ব্যালেন্স শেষ হয়ে গেছে। নতুন SMS প্যাক নিতে সুপার এডমিনের সাথে যোগাযোগ করুন।'}
            </span>
          </div>
        )}

        <form onSubmit={handleSendTestSMS} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                প্রাপকের মোবাইল নম্বর
              </label>
              <input
                type="text"
                disabled={!canSendTestNow}
                value={testSmsMobile}
                onChange={(e) => setTestSmsMobile(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono disabled:opacity-50"
                placeholder="018XXXXXXXX"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                এসএমএস বার্তা
              </label>
              <input
                type="text"
                disabled={!canSendTestNow}
                value={testSmsMessage}
                onChange={(e) => setTestSmsMessage(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-50"
                required
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!canSendTestNow || isSendingTestSms}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {isSendingTestSms ? 'পাঠানো হচ্ছে...' : 'টেস্ট SMS পাঠান'}
            </button>
          </div>
        </form>
      </div>

      <InstitutionPackRequestModal
        isOpen={isPackModalOpen}
        institutionId={effectiveInstId}
        institutionName={selectedInstitution.name_bn}
        defaultSmsRate={defaultSmsRate}
        defaultWaRate={defaultWaRate}
        onClose={() => setIsPackModalOpen(false)}
        onSuccess={() => void onRefreshQuota(effectiveInstId)}
        showToast={showToast}
      />
    </div>
  );
};
