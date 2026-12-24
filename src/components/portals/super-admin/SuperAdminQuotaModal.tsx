import React, { useState, useEffect } from 'react';
import { X, PlusCircle, MinusCircle, MessageSquare, MessageCircle, Loader2 } from 'lucide-react';
import type {
  InstitutionMessagingQuota,
  MessagingChannel,
  MessagingLedgerType,
} from '../../../types';
import { fetchWithAuthRetry, getApiHeaders } from '../../../utils/safeStorage';

interface SuperAdminQuotaModalProps {
  isOpen: boolean;
  institutionId: string;
  institutionName: string;
  currentQuota: InstitutionMessagingQuota | null;
  defaultSmsRate: number;
  defaultWaRate: number;
  onClose: () => void;
  onSuccess: (updatedQuota: InstitutionMessagingQuota) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

const QUICK_AMOUNTS = [500, 1000, 2500, 5000, 10000];

export const SuperAdminQuotaModal: React.FC<SuperAdminQuotaModalProps> = ({
  isOpen,
  institutionId,
  institutionName,
  currentQuota,
  defaultSmsRate,
  defaultWaRate,
  onClose,
  onSuccess,
  showToast,
}) => {
  const [channel, setChannel] = useState<MessagingChannel>('sms');
  const [opType, setOpType] = useState<MessagingLedgerType>('purchase');
  const [quantity, setQuantity] = useState<string>('1000');
  const [unitPrice, setUnitPrice] = useState<string>(String(defaultSmsRate || 0.35));
  const [note, setNote] = useState<string>('');
  const [autoEnable, setAutoEnable] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isChannelEnabled =
    channel === 'sms' ? Boolean(currentQuota?.sms_enabled) : Boolean(currentQuota?.whatsapp_enabled);

  // Reset full form only when modal opens or target institution changes
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setNote('');
    setQuantity('1000');
    setOpType('purchase');
    setChannel('sms');
    setAutoEnable(!currentQuota?.sms_enabled);
  }, [isOpen, institutionId]);

  // Sync only default rate & auto-enable suggestion when switching channel
  useEffect(() => {
    if (!isOpen) return;
    const rate =
      channel === 'sms'
        ? Number.isFinite(defaultSmsRate)
          ? defaultSmsRate
          : 0.35
        : Number.isFinite(defaultWaRate)
        ? defaultWaRate
        : 0.65;
    setUnitPrice(String(rate));
    const enabledForChannel =
      channel === 'sms' ? Boolean(currentQuota?.sms_enabled) : Boolean(currentQuota?.whatsapp_enabled);
    setAutoEnable(!enabledForChannel);
  }, [isOpen, channel, defaultSmsRate, defaultWaRate, currentQuota?.sms_enabled, currentQuota?.whatsapp_enabled]);

  if (!isOpen) return null;

  const qtyNum = Math.floor(Number(quantity) || 0);
  const trimmedRate = unitPrice.trim();
  const parsedRate = trimmedRate === '' ? NaN : Number(trimmedRate);
  const rateNum = opType === 'purchase' && Number.isFinite(parsedRate) ? Math.max(0, parsedRate) : 0;
  const totalBdt = Number((qtyNum * rateNum).toFixed(2));
  const currentBal =
    channel === 'sms'
      ? Number(currentQuota?.sms_remaining ?? 0)
      : Number(currentQuota?.whatsapp_remaining ?? 0);
  const projectedBal =
    opType === 'deduction' ? Math.max(0, currentBal - qtyNum) : currentBal + qtyNum;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setErrorMsg('অন্তত ১ বা তার বেশি বৈধ পরিমাণ লিখুন।');
      return;
    }
    if (opType === 'purchase' && (trimmedRate === '' || !Number.isFinite(parsedRate) || parsedRate < 0 || parsedRate > 100)) {
      setErrorMsg('প্রতি মেসেজের দর অবশ্যই ০ থেকে ১০০ টাকার মধ্যে হতে হবে।');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetchWithAuthRetry(
        `/api/super-admin/messaging/institutions/${encodeURIComponent(institutionId)}/credits`,
        {
          method: 'POST',
          headers: getApiHeaders(institutionId, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            channel,
            type: opType,
            quantity: qtyNum,
            ...(opType === 'purchase' ? { unit_price_bdt: rateNum } : {}),
            ...(opType !== 'deduction' && !isChannelEnabled ? { auto_enable: autoEnable } : {}),
            note:
              note.trim() ||
              (opType === 'purchase'
                ? `${channel === 'sms' ? 'SMS' : 'WhatsApp'} প্যাক ক্রয় (${qtyNum} টি)`
                : opType === 'deduction'
                ? `${channel === 'sms' ? 'SMS' : 'WhatsApp'} কোটা কর্তন`
                : `${channel === 'sms' ? 'SMS' : 'WhatsApp'} ক্রেডিট বরাদ্দ`),
          }),
        },
        institutionId
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        const msg = String(json?.error || 'কোটা হালনাগাদ করা যায়নি।');
        setErrorMsg(msg);
        showToast(msg, 'error');
        return;
      }
      const updatedQuota: InstitutionMessagingQuota = json.data.quota;
      window.dispatchEvent(
        new CustomEvent('cdhnms_messaging_quota_updated', {
          detail: { institution_id: institutionId, quota: updatedQuota },
        })
      );
      const enabledNotice =
        opType !== 'deduction' && !isChannelEnabled && autoEnable
          ? ' ও সার্ভিস চালু করা হয়েছে'
          : '';
      showToast(
        `${institutionName}-এর ${channel === 'sms' ? 'SMS' : 'WhatsApp'} কোটা হালনাগাদ${enabledNotice} (নতুন বাকি: ${
          channel === 'sms' ? updatedQuota.sms_remaining : updatedQuota.whatsapp_remaining
        })।`,
        'success'
      );
      onSuccess(updatedQuota);
      onClose();
    } catch {
      setErrorMsg('নেটওয়ার্ক ত্রুটির কারণে কোটা সংরক্ষণ করা যায়নি।');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              ক্রেডিট বরাদ্দ ও সমন্বয়
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{institutionName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Channel Selector */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setChannel('sms')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                channel === 'sms'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-500'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              বাল্ক SMS (বাকি: {Number(currentQuota?.sms_remaining ?? 0).toLocaleString('en-US')})
            </button>
            <button
              type="button"
              onClick={() => setChannel('whatsapp')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                channel === 'whatsapp'
                  ? 'border-teal-600 bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-500'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp (বাকি: {Number(currentQuota?.whatsapp_remaining ?? 0).toLocaleString('en-US')})
            </button>
          </div>

          {/* Operation Type */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              লেনদেনের ধরন
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'purchase', label: 'প্যাক বিক্রি', icon: PlusCircle },
                { id: 'allocation', label: 'ফ্রি বরাদ্দ', icon: PlusCircle },
                { id: 'deduction', label: 'কোটা কর্তন', icon: MinusCircle },
              ].map((item) => {
                const Icon = item.icon;
                const active = opType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setOpType(item.id as MessagingLedgerType)}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                      active
                        ? item.id === 'deduction'
                          ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                          : 'border-slate-900 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Quick Presets */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              মেসেজের পরিমাণ (সংখ্যা)
            </label>
            <input
              type="number"
              min={1}
              max={10000000}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setQuantity(String(amt))}
                  className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {amt.toLocaleString('en-US')}
                </button>
              ))}
            </div>
          </div>

          {opType === 'purchase' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  প্রতি মেসেজ দর (৳)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  মোট বিল (টাকা)
                </label>
                <div className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  ৳ {totalBdt.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>
            </div>
          )}

          {/* Note */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              রেফারেন্স / নোট (প্রতিষ্ঠান এডমিন হিস্ট্রিতে দেখতে পাবে)
            </label>
            <input
              type="text"
              maxLength={240}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="যেমন: বিকাশ পেমেন্ট #TXN8942 — ৫,০০০ বাল্ক SMS প্যাক"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Auto-enable channel toggle when currently disabled */}
          {opType !== 'deduction' && !isChannelEnabled && (
            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoEnable}
                onChange={(e) => setAutoEnable(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-emerald-600 shrink-0"
              />
              <div>
                <div className="font-bold text-emerald-800 dark:text-emerald-300">
                  সাথে সাথে এই প্রতিষ্ঠানের {channel === 'sms' ? 'SMS' : 'WhatsApp'} সার্ভিস চালু করুন
                </div>
                <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5">
                  বর্তমানে এই প্রতিষ্ঠানের {channel === 'sms' ? 'SMS' : 'WhatsApp'} সার্ভিস বন্ধ আছে। এটি টিক দিলে ক্রেডিট যোগ হওয়ার সাথে সাথেই মেসেজ পাঠানো সচল হয়ে যাবে।
                </div>
              </div>
            </label>
          )}

          {/* Projection Bar */}
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs">
            <span className="text-slate-600 dark:text-slate-300">পরবর্তী আনুমানিক ব্যালেন্স:</span>
            <span className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {currentBal.toLocaleString('en-US')} → {projectedBal.toLocaleString('en-US')} টি
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              নিশ্চিত ও সংরক্ষণ করুন
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
