import React, { useState, useMemo } from 'react';
import { CheckCircle2, XCircle, Clock, Loader2, Inbox } from 'lucide-react';
import type { MessagingPackRequest } from '../../../types';
import { fetchWithAuthRetry, getApiHeaders } from '../../../utils/safeStorage';

interface ReqInstitution {
  id: string;
  name_bn: string;
}

interface SuperAdminPackRequestsTabProps {
  requests: MessagingPackRequest[];
  instMap: Map<string, ReqInstitution>;
  onUpdated: () => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const SuperAdminPackRequestsTab: React.FC<SuperAdminPackRequestsTabProps> = ({
  requests,
  instMap,
  onUpdated,
  showToast,
}) => {
  const [statusFilter, setStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [activeApproveId, setActiveApproveId] = useState<string | null>(null);
  const [activeRejectId, setActiveRejectId] = useState<string | null>(null);
  const [approveRate, setApproveRate] = useState<string>('');
  const [approveAutoEnable, setApproveAutoEnable] = useState<boolean>(true);
  const [reviewNote, setReviewNote] = useState<string>('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const r of requests) {
      if (r.status === 'pending') pending++;
      else if (r.status === 'approved') approved++;
      else if (r.status === 'rejected') rejected++;
    }
    return { pending, approved, rejected, all: requests.length };
  }, [requests]);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return requests;
    return requests.filter((r) => r.status === statusFilter);
  }, [requests, statusFilter]);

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

  const openApprovePanel = (req: MessagingPackRequest) => {
    setActiveRejectId(null);
    setActiveApproveId(req.id);
    setApproveRate(String(req.unit_price_bdt));
    setApproveAutoEnable(true);
    setReviewNote('');
  };

  const openRejectPanel = (req: MessagingPackRequest) => {
    setActiveApproveId(null);
    setActiveRejectId(req.id);
    setReviewNote('');
  };

  const handleApprove = async (req: MessagingPackRequest) => {
    const trimmedRate = approveRate.trim();
    const parsedRate = trimmedRate === '' ? NaN : Number(trimmedRate);
    if (trimmedRate === '' || !Number.isFinite(parsedRate) || parsedRate < 0 || parsedRate > 100) {
      showToast('প্রতি মেসেজের দর ০ থেকে ১০০ টাকার মধ্যে হতে হবে।', 'warning');
      return;
    }
    setProcessingId(req.id);
    try {
      const res = await fetchWithAuthRetry(
        `/api/super-admin/messaging/pack-requests/${encodeURIComponent(req.id)}/approve`,
        {
          method: 'POST',
          headers: getApiHeaders(req.institution_id, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            unit_price_bdt: parsedRate,
            auto_enable: approveAutoEnable,
            review_note: reviewNote.trim(),
          }),
        },
        req.institution_id
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        showToast(json?.error || 'রিকোয়েস্ট অনুমোদন করা যায়নি।', 'error');
        return;
      }
      window.dispatchEvent(
        new CustomEvent('cdhnms_messaging_quota_updated', {
          detail: { institution_id: req.institution_id, quota: json.data?.quota },
        })
      );
      showToast(
        `${instMap.get(req.institution_id)?.name_bn || req.institution_name || req.institution_id}-এর ${req.quantity.toLocaleString('en-US')} টি ${
          req.channel === 'sms' ? 'SMS' : 'WhatsApp'
        } প্যাক অনুমোদিত হয়েছে।`,
        'success'
      );
      setActiveApproveId(null);
      onUpdated();
    } catch {
      showToast('নেটওয়ার্ক ত্রুটির কারণে অনুমোদন সম্পন্ন হয়নি।', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (req: MessagingPackRequest) => {
    setProcessingId(req.id);
    try {
      const res = await fetchWithAuthRetry(
        `/api/super-admin/messaging/pack-requests/${encodeURIComponent(req.id)}/reject`,
        {
          method: 'POST',
          headers: getApiHeaders(req.institution_id, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ review_note: reviewNote.trim() || 'পেমেন্ট যাচাই করা যায়নি' }),
        },
        req.institution_id
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        showToast(json?.error || 'রিকোয়েস্ট বাতিল করা যায়নি।', 'error');
        return;
      }
      showToast('প্যাক রিকোয়েস্টটি বাতিল করা হয়েছে।', 'warning');
      setActiveRejectId(null);
      onUpdated();
    } catch {
      showToast('নেটওয়ার্ক ত্রুটির কারণে বাতিল করা যায়নি।', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Inbox className="w-4 h-4 text-emerald-600" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            প্রতিষ্ঠানসমূহের প্যাক রিচার্জ রিকোয়েস্ট
          </h4>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'pending', label: `অপেক্ষমাণ (${counts.pending})` },
            { id: 'approved', label: `অনুমোদিত (${counts.approved})` },
            { id: 'rejected', label: `বাতিল (${counts.rejected})` },
            { id: 'all', label: `সব (${counts.all})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                statusFilter === tab.id
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-500">
          এই ক্যাটাগরিতে কোনো প্যাক রিচার্জ রিকোয়েস্ট নেই।
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {filtered.map((req) => {
            const instName = instMap.get(req.institution_id)?.name_bn || req.institution_name || req.institution_id;
            const isApproving = activeApproveId === req.id;
            const isRejecting = activeRejectId === req.id;
            const isBusy = processingId === req.id;
            const liveTotal = Number(((Number(approveRate) || 0) * req.quantity).toFixed(2));

            return (
              <div key={req.id} className="p-4 space-y-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{instName}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-bold uppercase text-slate-700 dark:text-slate-300">
                        {req.channel}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold inline-flex items-center gap-1 ${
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

                    <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
                      <span>
                        পরিমাণ: <strong className="tabular-nums">{req.quantity.toLocaleString('en-US')} টি</strong>
                      </span>
                      <span>
                        বিল:{' '}
                        <strong className="tabular-nums text-emerald-700 dark:text-emerald-400">
                          ৳ {req.total_price_bdt.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </strong>{' '}
                        (৳{req.unit_price_bdt}/টি)
                      </span>
                      <span>
                        পেমেন্ট: <strong>{req.payment_method}</strong> • TrxID:{' '}
                        <code className="font-mono font-bold text-slate-900 dark:text-slate-100">{req.trx_id}</code>
                      </span>
                      {req.sender_number && <span>প্রেরক নম্বর: {req.sender_number}</span>}
                    </div>

                    <div className="text-[11px] text-slate-500">
                      আবেদনকারী: {req.requested_by} • সময়: {formatDateBn(req.requested_at)}
                      {req.note ? ` • নোট: ${req.note}` : ''}
                    </div>

                    {req.status !== 'pending' && req.review_note && (
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">
                        মন্তব্য ({req.reviewed_by || 'Super Admin'}): {req.review_note}
                      </div>
                    )}
                  </div>

                  {req.status === 'pending' && !isApproving && !isRejecting && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openApprovePanel(req)}
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        অনুমোদন ও ক্রেডিট দিন
                      </button>
                      <button
                        type="button"
                        onClick={() => openRejectPanel(req)}
                        className="px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold cursor-pointer"
                      >
                        বাতিল
                      </button>
                    </div>
                  )}
                </div>

                {isApproving && (
                  <div className="p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          চূড়ান্ত দর (৳/টি)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          max={100}
                          value={approveRate}
                          onChange={(e) => setApproveRate(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          চূড়ান্ত মোট বিল
                        </label>
                        <div className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                          ৳ {liveTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </div>
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          মন্তব্য (ঐচ্ছিক)
                        </label>
                        <input
                          type="text"
                          value={reviewNote}
                          onChange={(e) => setReviewNote(e.target.value)}
                          placeholder="যেমন: পেমেন্ট নিশ্চিত হয়েছে"
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={approveAutoEnable}
                          onChange={(e) => setApproveAutoEnable(e.target.checked)}
                          className="w-4 h-4 accent-emerald-600"
                        />
                        সাথে সাথে প্রতিষ্ঠানের {req.channel === 'sms' ? 'SMS' : 'WhatsApp'} সার্ভিস চালু করুন
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setActiveApproveId(null)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          ফিরে যান
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleApprove(req)}
                          className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          নিশ্চিত অনুমোদন
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {isRejecting && (
                  <div className="p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 text-xs">
                    <input
                      type="text"
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="বাতিলের কারণ লিখুন (যেমন: TrxID পাওয়া যায়নি)"
                      className="flex-1 px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-950 text-xs"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setActiveRejectId(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        ফিরে যান
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleReject(req)}
                        className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        বাতিল নিশ্চিত করুন
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
