import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { RefreshCw, Search, CheckCircle2, Clock, XCircle, Loader2, MessageCircle } from 'lucide-react';
import type { WhatsAppDeliveryLog } from '../../../types';
import { fetchWithAuthRetry } from '../../../utils/safeStorage';

interface WhatsAppDeliveryLogsTabProps {
  institutionId: string;
}

const STATUS_FILTERS: Array<{ id: 'all' | WhatsAppDeliveryLog['status']; label: string }> = [
  { id: 'all', label: 'সকল' },
  { id: 'delivered', label: 'ডেলিভার্ড' },
  { id: 'read', label: 'পঠিত' },
  { id: 'sent', label: 'প্রেরিত' },
  { id: 'failed', label: 'ব্যর্থ' },
  { id: 'sandbox', label: 'স্যান্ডবক্স' },
];

export const WhatsAppDeliveryLogsTab: React.FC<WhatsAppDeliveryLogsTabProps> = ({ institutionId }) => {
  const [logs, setLogs] = useState<WhatsAppDeliveryLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | WhatsAppDeliveryLog['status']>('all');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchWithAuthRetry('/api/messaging/whatsapp/logs?limit=150', { method: 'GET' }, institutionId);
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.data)) {
        setLogs(json.data);
      }
    } catch {
      // keep existing logs on network hiccup
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      const hay = `${item.recipient_mobile || ''} ${item.recipient_name || ''} ${item.trigger_type || ''} ${item.template_name || ''} ${item.message_preview || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [logs, search, statusFilter]);

  const renderStatus = (item: WhatsAppDeliveryLog) => {
    if (item.status === 'read') {
      return (
        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          পঠিত (Read)
        </span>
      );
    }
    if (item.status === 'delivered') {
      return (
        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          ডেলিভার্ড
        </span>
      );
    }
    if (item.status === 'sent') {
      return (
        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
          <Clock className="w-3.5 h-3.5" />
          প্রেরিত
        </span>
      );
    }
    if (item.status === 'sandbox') {
      return (
        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-semibold">
          <Clock className="w-3.5 h-3.5" />
          স্যান্ডবক্স (০ ক্রেডিট)
        </span>
      );
    }
    return (
      <div className="space-y-0.5">
        <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-semibold">
          <XCircle className="w-3.5 h-3.5" />
          ব্যর্থ{item.refunded ? ' • রিফান্ড' : ''}
        </span>
        {item.error_message && (
          <div className="text-[10px] text-rose-500 max-w-[200px] truncate" title={item.error_message}>
            {item.error_message}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="মোবাইল, নাম, টেমপ্লেট বা বার্তা খুঁজুন..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                statusFilter === f.id
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void fetchLogs()}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            রিফ্রেশ
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300">
              <th className="py-2.5 px-4 font-semibold">সময়</th>
              <th className="py-2.5 px-4 font-semibold">প্রাপক</th>
              <th className="py-2.5 px-4 font-semibold">ধরন / টেমপ্লেট</th>
              <th className="py-2.5 px-4 font-semibold">বার্তা প্রিভিউ</th>
              <th className="py-2.5 px-4 font-semibold text-right">ক্রেডিট</th>
              <th className="py-2.5 px-4 font-semibold">ডেলিভারি স্ট্যাটাস</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {loading && logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                  ডেলিভারি লগ লোড হচ্ছে...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-500">
                  <MessageCircle className="w-5 h-5 mx-auto mb-1.5 text-slate-400" />
                  এখনো কোনো WhatsApp ডেলিভারি লগ রেকর্ড হয়নি। ট্রিগার ব্রডকাস্ট বা অটো-রিপ্লাই চালু হলে এখানে রিয়েল-টাইম স্ট্যাটাস দেখা যাবে।
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 whitespace-nowrap font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                    {item.sent_at}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {item.recipient_name || 'অভিভাবক'}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">{item.recipient_mobile}</div>
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      {item.trigger_type || 'Notification'}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500">
                      {item.message_type === 'template' && item.template_name
                        ? `Template: ${item.template_name}`
                        : 'Text'}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 max-w-xs">
                    <p className="text-slate-700 dark:text-slate-300 line-clamp-2">{item.message_preview}</p>
                    {item.meta_message_id && (
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5 truncate">
                        ID: {item.meta_message_id.slice(-14)}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200">
                    {item.units_used}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">{renderStatus(item)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
