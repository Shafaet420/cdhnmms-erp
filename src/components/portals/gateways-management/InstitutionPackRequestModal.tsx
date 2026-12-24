import React, { useState, useEffect } from 'react';
import { X, MessageSquare, MessageCircle, Loader2, Send } from 'lucide-react';
import type { MessagingChannel } from '../../../types';
import { fetchWithAuthRetry, getApiHeaders } from '../../../utils/safeStorage';

interface InstitutionPackRequestModalProps {
  isOpen: boolean;
  institutionId: string;
  institutionName: string;
  defaultSmsRate: number;
  defaultWaRate: number;
  onClose: () => void;
  onSuccess: () => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

const PACK_PRESETS = [500, 1000, 2500, 5000, 10000];
const PAYMENT_METHODS = ['bKash', 'Nagad', 'Rocket', 'Bank', 'Cash'];

export const InstitutionPackRequestModal: React.FC<InstitutionPackRequestModalProps> = ({
  isOpen,
  institutionId,
  institutionName,
  defaultSmsRate,
  defaultWaRate,
  onClose,
  onSuccess,
  showToast,
}) => {
  const [channel, setChannel] = useState<MessagingChannel>('sms');
  const [quantity, setQuantity] = useState<string>('1000');
  const [paymentMethod, setPaymentMethod] = useState<string>('bKash');
  const [trxId, setTrxId] = useState<string>('');
  const [senderNumber, setSenderNumber] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setTrxId('');
    setSenderNumber('');
    setNote('');
    setQuantity('1000');
    setPaymentMethod('bKash');
  }, [isOpen, institutionId]);

  if (!isOpen) return null;

  const qtyNum = Math.floor(Number(quantity) || 0);
  const rate = channel === 'sms' ? defaultSmsRate || 0.35 : defaultWaRate || 0.65;
  const estimatedTotal = Number((Math.max(0, qtyNum) * rate).toFixed(2));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!Number.isFinite(qtyNum) || qtyNum < 10) {
      setErrorMsg('অন্তত ১০টি বা তার বেশি মেসেজ প্যাক নির্বাচন করুন।');
      return;
    }
    if (trxId.trim().length < 3) {
      setErrorMsg('পেমেন্টের বৈধ ট্রানজেকশন আইডি (TrxID / রশিদ নম্বর) লিখুন।');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetchWithAuthRetry(
        '/api/messaging/pack-requests',
        {
          method: 'POST',
          headers: getApiHeaders(institutionId, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            channel,
            quantity: qtyNum,
            payment_method: paymentMethod,
            trx_id: trxId.trim(),
            sender_number: senderNumber.trim(),
            note: note.trim(),
          }),
        },
        institutionId
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        const msg = String(json?.error || 'প্যাক রিকোয়েস্ট পাঠানো যায়নি।');
        setErrorMsg(msg);
        showToast(msg, 'error');
        return;
      }
      showToast(
        `${qtyNum.toLocaleString('en-US')} টি ${
          channel === 'sms' ? 'SMS' : 'WhatsApp'
        } প্যাকের রিকোয়েস্ট সুপার এডমিনের কাছে পাঠানো হয়েছে।`,
        'success'
      );
      onSuccess();
      onClose();
    } catch {
      setErrorMsg('নেটওয়ার্ক ত্রুটির কারণে রিকোয়েস্ট পাঠানো যায়নি।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              নতুন SMS / WhatsApp প্যাক রিচার্জ রিকোয়েস্ট
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{institutionName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Channel selector */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setChannel('sms')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border font-bold cursor-pointer ${
                channel === 'sms'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              বাল্ক SMS (৳{defaultSmsRate || 0.35}/টি)
            </button>
            <button
              type="button"
              onClick={() => setChannel('whatsapp')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border font-bold cursor-pointer ${
                channel === 'whatsapp'
                  ? 'border-teal-600 bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp (৳{defaultWaRate || 0.65}/টি)
            </button>
          </div>

          {/* Quantity */}
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              প্যাকের পরিমাণ (মেসেজ সংখ্যা)
            </label>
            <input
              type="number"
              min={10}
              max={10000000}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {PACK_PRESETS.map((amt) => (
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

          {/* Estimated Cost */}
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50">
            <span className="text-emerald-800 dark:text-emerald-300 font-semibold">আনুমানিক মোট বিল:</span>
            <span className="text-sm font-bold tabular-nums text-emerald-900 dark:text-emerald-200">
              ৳ {estimatedTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>

          {/* Payment Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                পেমেন্ট মাধ্যম
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                ট্রানজেকশন আইডি (TrxID / রেফারেন্স) *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={trxId}
                onChange={(e) => setTrxId(e.target.value)}
                placeholder="যেমন: BH87XK291M"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                প্রেরক নম্বর (ঐচ্ছিক)
              </label>
              <input
                type="text"
                maxLength={30}
                value={senderNumber}
                onChange={(e) => setSenderNumber(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                নোট (ঐচ্ছিক)
              </label>
              <input
                type="text"
                maxLength={240}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="যেমন: জরুরি পরীক্ষার রেজাল্টের জন্য"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              রিকোয়েস্ট পাঠান
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
