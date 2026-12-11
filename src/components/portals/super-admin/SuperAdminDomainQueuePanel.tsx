import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Globe, RefreshCw, CheckCircle2, XCircle, AlertCircle, ShieldCheck } from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { fetchWithAuthRetry } from '../../../utils/safeStorage';
import type { CustomDomainBinding } from '../../../types';

interface DomainRequestRow extends CustomDomainBinding {
  institution_id: string;
  institution_name_bn: string;
  institution_name_en: string;
  institution_code: string;
  institution_subdomain: string;
}

const FILTER_TABS = [
  { id: 'all', label: 'সব আবেদন' },
  { id: 'pending', label: 'অনুমোদনের অপেক্ষায়' },
  { id: 'active', label: 'সক্রিয়' },
  { id: 'rejected', label: 'প্রত্যাখ্যাত' },
] as const;

export const SuperAdminDomainQueuePanel: React.FC = () => {
  const { applyServerInstitutionUpdate, showToast, addAuditLog, platformDomainConfig } = useERP();

  const [requests, setRequests] = useState<DomainRequestRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'active' | 'rejected'>('all');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmForceKey, setConfirmForceKey] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchWithAuthRetry('/api/domains/requests', { method: 'GET' });
      const payload = await res.json();
      if (res.ok && payload?.success && Array.isArray(payload.data)) {
        setRequests(payload.data);
      }
    } catch {
      // keep existing state
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const counts = useMemo(() => {
    const pending = requests.filter((r) => r.status === 'pending_dns' || r.status === 'dns_verified').length;
    const verified = requests.filter((r) => r.status === 'dns_verified').length;
    const active = requests.filter((r) => r.status === 'active').length;
    return { pending, verified, active };
  }, [requests]);

  const filteredRows = useMemo(() => {
    if (filter === 'pending') {
      return requests.filter((r) => r.status === 'pending_dns' || r.status === 'dns_verified');
    }
    if (filter === 'active') return requests.filter((r) => r.status === 'active');
    if (filter === 'rejected') return requests.filter((r) => r.status === 'rejected');
    return requests;
  }, [requests, filter]);

  const handleVerifyRow = async (row: DomainRequestRow) => {
    const key = `${row.institution_id}:${row.hostname}:verify`;
    setBusyKey(key);
    try {
      const res = await fetchWithAuthRetry(
        '/api/domains/verify',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            institution_id: row.institution_id,
            hostname: row.hostname,
          }),
        },
        row.institution_id
      );
      const payload = await res.json();
      if (!res.ok || !payload?.success) {
        showToast(payload?.error || 'DNS যাচাই করা যায়নি।', 'error');
        return;
      }
      if (payload.institution) {
        applyServerInstitutionUpdate(payload.institution);
      }
      showToast(payload.dns?.summary || 'DNS যাচাই সম্পন্ন হয়েছে।', payload.dns?.txtVerified ? 'success' : 'warning');
      await loadRequests();
    } catch {
      showToast('DNS যাচাইয়ে নেটওয়ার্ক ত্রুটি ঘটেছে।', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDecision = async (row: DomainRequestRow, action: 'approve' | 'reject' | 'revoke') => {
    const rowId = `${row.institution_id}:${row.hostname}`;
    const needsForce = action === 'approve' && !row.dns_txt_verified;

    if (needsForce && confirmForceKey !== rowId) {
      setConfirmForceKey(rowId);
      showToast('এই ডোমেইনের DNS TXT এখনো যাচাই হয়নি। নিশ্চিত হয়ে অনুমোদন দিতে পুনরায় ক্লিক করুন।', 'warning');
      return;
    }
    setConfirmForceKey(null);
    setBusyKey(`${rowId}:${action}`);

    try {
      const res = await fetchWithAuthRetry(
        '/api/domains/approve',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            institution_id: row.institution_id,
            hostname: row.hostname,
            action,
            forceApprove: needsForce,
          }),
        },
        row.institution_id
      );
      const payload = await res.json();
      if (!res.ok || !payload?.success) {
        showToast(payload?.error || 'ডোমেইন স্ট্যাটাস আপডেট করা যায়নি।', 'error');
        return;
      }
      if (payload.institution) {
        applyServerInstitutionUpdate(payload.institution);
      }
      addAuditLog(
        'UPDATE',
        'SUPER_ADMIN_DOMAINS',
        row.hostname,
        `কাস্টম ডোমেইন ${action === 'approve' ? 'অনুমোদিত' : 'বাতিল/প্রত্যাখ্যাত'}: ${row.hostname} (${row.institution_name_bn})`
      );
      showToast(
        action === 'approve'
          ? `${row.hostname} অনুমোদিত ও লাইভ রাউটিং-এ সক্রিয় করা হয়েছে।`
          : `${row.hostname} বাতিল করা হয়েছে এবং রাউটিং বন্ধ করা হয়েছে।`,
        action === 'approve' ? 'success' : 'info'
      );
      await loadRequests();
    } catch {
      showToast('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>কাস্টম ডোমেইন অনুমোদন ও DNS গভর্ন্যান্স কিউ</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            অপেক্ষমাণ: {counts.pending} · DNS যাচাইকৃত: {counts.verified} · সক্রিয়: {counts.active} · CNAME টার্গেট:{' '}
            <span className="font-mono">{platformDomainConfig?.cname_target || 'cname.cdhnm.top'}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadRequests()}
            disabled={isLoading}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>রিফ্রেশ</span>
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-6 text-center text-xs text-slate-500">ডোমেইন তালিকা লোড হচ্ছে...</div>
      ) : filteredRows.length === 0 ? (
        <div className="py-6 text-center space-y-1">
          <Globe className="w-6 h-6 text-slate-300 dark:text-slate-700 mx-auto" />
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            এই ফিল্টারে কোনো কাস্টম ডোমেইন আবেদন নেই।
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3 font-semibold">প্রতিষ্ঠান</th>
                <th className="py-2.5 px-3 font-semibold">ডোমেইন নাম</th>
                <th className="py-2.5 px-3 font-semibold">DNS যাচাই অবস্থা</th>
                <th className="py-2.5 px-3 font-semibold">স্ট্যাটাস</th>
                <th className="py-2.5 px-3 font-semibold text-right">পদক্ষেপ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRows.map((row) => {
                const rowId = `${row.institution_id}:${row.hostname}`;
                const isForceArmed = confirmForceKey === rowId;
                return (
                  <tr key={rowId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900 dark:text-white">{row.institution_name_bn}</p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {row.institution_code || row.institution_id}
                        {row.institution_subdomain ? ` · ${row.institution_subdomain}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {row.hostname}
                    </td>
                    <td className="py-3 px-3 text-[11px] space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        {row.dns_txt_verified ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                        )}
                        <span>TXT: {row.dns_txt_verified ? 'ম্যাচ' : 'অপেক্ষমাণ'}</span>
                        <span>·</span>
                        <span>CNAME/A: {row.dns_routing_verified ? 'ম্যাচ' : 'অপেক্ষমাণ'}</span>
                      </div>
                      {row.last_checked_at && (
                        <p className="text-slate-400 tabular-nums">
                          {new Date(row.last_checked_at).toLocaleString('bn-BD')}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 font-semibold">
                      {row.status === 'active' && (
                        <span className="text-emerald-700 dark:text-emerald-400">সক্রিয়</span>
                      )}
                      {row.status === 'dns_verified' && (
                        <span className="text-amber-700 dark:text-amber-400">DNS যাচাইকৃত</span>
                      )}
                      {row.status === 'pending_dns' && (
                        <span className="text-slate-600 dark:text-slate-400">DNS অপেক্ষমাণ</span>
                      )}
                      {row.status === 'rejected' && (
                        <span className="text-rose-700 dark:text-rose-400">প্রত্যাখ্যাত</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleVerifyRow(row)}
                          disabled={busyKey === `${rowId}:verify`}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                          {busyKey === `${rowId}:verify` ? 'চেক হচ্ছে...' : 'DNS চেক'}
                        </button>

                        {row.status !== 'active' && (
                          <button
                            type="button"
                            onClick={() => handleDecision(row, 'approve')}
                            onBlur={() => {
                              if (isForceArmed) setConfirmForceKey(null);
                            }}
                            disabled={busyKey === `${rowId}:approve`}
                            className={`px-2.5 py-1.5 rounded-lg text-white font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                              isForceArmed
                                ? 'bg-amber-600 hover:bg-amber-700'
                                : 'bg-emerald-600 hover:bg-emerald-700'
                            }`}
                          >
                            {busyKey === `${rowId}:approve`
                              ? 'হচ্ছে...'
                              : isForceArmed
                                ? 'DNS ছাড়াই অনুমোদন?'
                                : 'অনুমোদন'}
                          </button>
                        )}

                        {row.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => handleDecision(row, row.status === 'active' ? 'revoke' : 'reject')}
                            disabled={busyKey === `${rowId}:reject` || busyKey === `${rowId}:revoke`}
                            className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{row.status === 'active' ? 'বাতিল' : 'প্রত্যাখ্যান'}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
