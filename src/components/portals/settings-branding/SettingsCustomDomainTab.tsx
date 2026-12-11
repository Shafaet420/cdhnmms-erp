import React, { useState } from 'react';
import {
  Globe,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { fetchWithAuthRetry } from '../../../utils/safeStorage';
import type { CustomDomainBinding } from '../../../types';

const STATUS_META: Record<
  string,
  { label: string; textClass: string }
> = {
  active: {
    label: 'সক্রিয় ও লাইভ',
    textClass: 'text-emerald-700 dark:text-emerald-400',
  },
  dns_verified: {
    label: 'DNS যাচাইকৃত · সুপার অ্যাডমিন অনুমোদনের অপেক্ষায়',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
  pending_dns: {
    label: 'DNS রেকর্ড অপেক্ষমাণ',
    textClass: 'text-slate-600 dark:text-slate-300',
  },
  rejected: {
    label: 'প্রত্যাখ্যাত / বাতিলকৃত',
    textClass: 'text-rose-700 dark:text-rose-400',
  },
};

export const SettingsCustomDomainTab: React.FC = () => {
  const {
    institution,
    platformDomainConfig,
    applyServerInstitutionUpdate,
    currentUserRole,
    currentUserRoles = [],
    showToast,
    addAuditLog,
  } = useERP();

  const isSuperAdmin =
    currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');

  const [hostnameInput, setHostnameInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verifyingHost, setVerifyingHost] = useState<string | null>(null);
  const [approvingHost, setApprovingHost] = useState<string | null>(null);
  const [confirmForceApproveHost, setConfirmForceApproveHost] = useState<string | null>(null);
  const [confirmDeleteHost, setConfirmDeleteHost] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const bindings: CustomDomainBinding[] = Array.isArray(institution?.domain_bindings)
    ? institution.domain_bindings
    : [];

  const baseDomain = platformDomainConfig?.base_domain || 'cdhnm.top';
  const cnameTarget = platformDomainConfig?.cname_target || `cname.${baseDomain}`;
  const serverIp = platformDomainConfig?.server_ip || '';
  const txtPrefix = platformDomainConfig?.txt_record_prefix || '_cdhnms-verify';
  const rootInstId = (platformDomainConfig?.root_domain_institution_id || '').trim().toLowerCase();
  const isRootDomainInstitution = Boolean(
    rootInstId && institution?.id && institution.id.toLowerCase() === rootInstId
  );
  const effectivePrimaryDomain = institution?.domain || (isRootDomainInstitution ? baseDomain : '');
  const assignedSubdomainUrl = institution?.subdomain
    ? `https://${institution.subdomain}.${baseDomain}`
    : '';

  const handleCopy = (value: string, key: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(value)
        .then(() => {
          setCopiedKey(key);
          showToast('ক্লিপবোর্ডে কপি করা হয়েছে।', 'success');
          setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
        })
        .catch(() => showToast(`মান: ${value}`, 'info'));
    }
  };

  const handleRequestDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = hostnameInput.trim();
    if (!trimmed) {
      showToast('অনুগ্রহ করে আপনার প্রতিষ্ঠানের ডোমেইন নাম লিখুন।', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetchWithAuthRetry(
        '/api/domains/request',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            institution_id: institution.id,
            hostname: trimmed,
          }),
        },
        institution.id
      );
      const payload = await res.json();
      if (!res.ok || !payload?.success) {
        showToast(payload?.error || 'ডোমেইন অনুরোধ জমা দেওয়া যায়নি।', 'error');
        return;
      }
      if (payload.institution) {
        applyServerInstitutionUpdate(payload.institution);
      }
      setHostnameInput('');
      addAuditLog(
        'CREATE',
        'CUSTOM_DOMAIN',
        payload.data?.hostname || trimmed,
        `কাস্টম ডোমেইন সংযোগের আবেদন জমা: ${payload.data?.hostname || trimmed}`
      );
      showToast('ডোমেইন আবেদন সংরক্ষিত হয়েছে। নিচের DNS রেকর্ডগুলো বসিয়ে যাচাই করুন।', 'success');
    } catch {
      showToast('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে। পুনরায় চেষ্টা করুন।', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyDns = async (hostname: string) => {
    setVerifyingHost(hostname);
    try {
      const res = await fetchWithAuthRetry(
        '/api/domains/verify',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            institution_id: institution.id,
            hostname,
          }),
        },
        institution.id
      );
      const payload = await res.json();
      if (!res.ok || !payload?.success) {
        showToast(payload?.error || 'DNS যাচাই সম্পন্ন করা যায়নি।', 'error');
        return;
      }
      if (payload.institution) {
        applyServerInstitutionUpdate(payload.institution);
      }
      const dnsOk = Boolean(payload.dns?.txtVerified && payload.dns?.routingVerified);
      showToast(
        payload.dns?.summary || (dnsOk ? 'DNS যাচাই সফল হয়েছে।' : 'DNS এখনো ম্যাচ করেনি।'),
        dnsOk ? 'success' : 'warning'
      );
    } catch {
      showToast('DNS যাচাইয়ের সময় নেটওয়ার্ক ত্রুটি ঘটেছে।', 'error');
    } finally {
      setVerifyingHost(null);
    }
  };

  const handleQuickSuperApprove = async (binding: CustomDomainBinding) => {
    if (!isSuperAdmin) return;
    if (!binding.dns_txt_verified && confirmForceApproveHost !== binding.hostname) {
      setConfirmForceApproveHost(binding.hostname);
      showToast('DNS TXT এখনো যাচাই হয়নি। DNS ছাড়াই অনুমোদন করতে বাটনটিতে পুনরায় ক্লিক করুন।', 'warning');
      return;
    }
    setConfirmForceApproveHost(null);
    setApprovingHost(binding.hostname);
    try {
      const res = await fetchWithAuthRetry(
        '/api/domains/approve',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            institution_id: institution.id,
            hostname: binding.hostname,
            action: 'approve',
            forceApprove: !binding.dns_txt_verified,
          }),
        },
        institution.id
      );
      const payload = await res.json();
      if (!res.ok || !payload?.success) {
        showToast(payload?.error || 'ডোমেইন অনুমোদন করা যায়নি।', 'error');
        return;
      }
      if (payload.institution) {
        applyServerInstitutionUpdate(payload.institution);
      }
      addAuditLog(
        'UPDATE',
        'CUSTOM_DOMAIN',
        binding.hostname,
        `সুপার অ্যাডমিন কর্তৃক কাস্টম ডোমেইন অনুমোদিত ও সক্রিয়: ${binding.hostname}`
      );
      showToast(`${binding.hostname} সফলভাবে সক্রিয় করা হয়েছে!`, 'success');
    } catch {
      showToast('অনুমোদন প্রক্রিয়ায় ত্রুটি ঘটেছে।', 'error');
    } finally {
      setApprovingHost(null);
    }
  };

  const handleRemoveDomain = async (hostname: string) => {
    if (confirmDeleteHost !== hostname) {
      setConfirmDeleteHost(hostname);
      return;
    }
    setConfirmDeleteHost(null);
    try {
      const res = await fetchWithAuthRetry(
        `/api/domains/${encodeURIComponent(hostname)}?institution_id=${encodeURIComponent(institution.id)}`,
        { method: 'DELETE' },
        institution.id
      );
      const payload = await res.json();
      if (!res.ok || !payload?.success) {
        showToast(payload?.error || 'ডোমেইন অপসারণ করা যায়নি।', 'error');
        return;
      }
      if (payload.institution) {
        applyServerInstitutionUpdate(payload.institution);
      }
      addAuditLog('DELETE', 'CUSTOM_DOMAIN', hostname, `কাস্টম ডোমেইন অপসারিত: ${hostname}`);
      showToast(`${hostname} তালিকা থেকে অপসারণ করা হয়েছে।`, 'info');
    } catch {
      showToast('ডোমেইন অপসারণে নেটওয়ার্ক ত্রুটি ঘটেছে।', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Current Domain Identity Overview */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-600" />
              <span>কাস্টম ডোমেইন ও হোয়াইট-লেবেল সংযোগ</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              প্রতিষ্ঠানের নিজস্ব ডোমেইন যুক্ত করুন, DNS যাচাই সম্পন্ন করুন এবং সুপার অ্যাডমিন অনুমোদনের পর নিজস্ব ডোমেইনে সম্পূর্ণ হোয়াইট-লেবেল অ্যাপ ব্যবহার করুন।
            </p>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>দ্বি-স্তর নিরাপত্তা যাচাই সক্রিয়</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="space-y-1.5">
            <p className="font-semibold text-slate-500 dark:text-slate-400">
              নির্ধারিত প্ল্যাটফর্ম সাব-ডোমেইন
            </p>
            <div className="flex items-center justify-between gap-2 py-2.5 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 truncate">
                {assignedSubdomainUrl || 'নির্ধারিত নেই (সুপার অ্যাডমিনের সাথে যোগাযোগ করুন)'}
              </span>
              {assignedSubdomainUrl && (
                <button
                  type="button"
                  onClick={() => handleCopy(assignedSubdomainUrl, 'sub')}
                  className="text-slate-500 hover:text-slate-900 dark:hover:text-white p-1 rounded-md transition-colors shrink-0 cursor-pointer"
                  title="সাব-ডোমেইন কপি করুন"
                >
                  {copiedKey === 'sub' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="font-semibold text-slate-500 dark:text-slate-400">
              সক্রিয় প্রাইমারি ডোমেইন
            </p>
            <div className="flex items-center justify-between gap-2 py-2.5 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 truncate">
                {effectivePrimaryDomain
                  ? `https://${effectivePrimaryDomain}`
                  : 'এখনো কোনো কাস্টম ডোমেইন সক্রিয় নেই'}
              </span>
              {effectivePrimaryDomain && (
                <button
                  type="button"
                  onClick={() => handleCopy(`https://${effectivePrimaryDomain}`, 'primary')}
                  className="text-slate-500 hover:text-slate-900 dark:hover:text-white p-1 rounded-md transition-colors shrink-0 cursor-pointer"
                  title="ডোমেইন লিংক কপি করুন"
                >
                  {copiedKey === 'primary' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Add Custom Domain Form */}
        <form onSubmit={handleRequestDomain} className="pt-2 space-y-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
            নতুন কাস্টম ডোমেইন যুক্ত করার আবেদন করুন
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={hostnameInput}
              onChange={(e) => setHostnameInput(e.target.value)}
              placeholder="যেমন: abcmadrasa.edu.bd অথবা portal.abcmadrasa.edu.bd"
              className="flex-1 px-3.5 py-2.5 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSubmitting ? 'জমা হচ্ছে...' : 'ডোমেইন যুক্ত করুন'}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-mono">www.</span> ভার্সন স্বয়ংক্রিয়ভাবে সাপোর্ট করবে। ডোমেইন জমা দেওয়ার পর নিচের DNS রেকর্ড বসিয়ে যাচাই করুন।
          </p>
        </form>
      </div>

      {/* 2. Domain Bindings & Live DNS Verification List */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            নিবন্ধিত ও অপেক্ষমাণ ডোমেইন তালিকা ({bindings.length})
          </h4>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            CNAME টার্গেট: {cnameTarget}
          </span>
        </div>

        {bindings.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Globe className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              কোনো কাস্টম ডোমেইন এখনো যুক্ত করা হয়নি
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              উপরের ফর্মে আপনার প্রতিষ্ঠানের ডোমেইন (যেমন <span className="font-mono">portal.yourschool.edu.bd</span>) লিখে জমা দিন—সিস্টেম তাৎক্ষণিকভাবে আপনার DNS ভেরিফিকেশন টোকেন ও নির্দেশিকা তৈরি করবে।
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {bindings.map((b) => {
              const statusInfo = STATUS_META[b.status] || STATUS_META.pending_dns;
              const txtHost = `${txtPrefix}.${b.hostname}`;
              const isVerifying = verifyingHost === b.hostname;
              const isApproving = approvingHost === b.hostname;
              const isRootApex = b.hostname.split('.').length === 2;

              return (
                <div key={b.hostname} className="py-5 first:pt-0 last:pb-0 space-y-4">
                  {/* Row Header */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                          {b.hostname}
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span className={`text-xs font-semibold ${statusInfo.textClass}`}>
                          {statusInfo.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 flex-wrap text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <span className="flex items-center gap-1">
                          {b.dns_txt_verified ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                          )}
                          TXT মালিকানা: {b.dns_txt_verified ? 'যাচাইকৃত' : 'অপেক্ষমাণ'}
                        </span>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                          {b.dns_routing_verified ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                          )}
                          CNAME/A পয়েন্টিং: {b.dns_routing_verified ? 'যাচাইকৃত' : 'অপেক্ষমাণ'}
                        </span>
                        {b.last_checked_at && (
                          <>
                            <span>·</span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              সর্বশেষ যাচাই: {new Date(b.last_checked_at).toLocaleString('bn-BD')}
                            </span>
                          </>
                        )}
                      </div>
                      {b.last_check_summary && (
                        <p
                          className={`text-xs pt-0.5 ${
                            !b.dns_routing_verified && b.last_check_summary.startsWith('সতর্কতা')
                              ? 'text-amber-700 dark:text-amber-400 font-semibold'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {b.last_check_summary}
                        </p>
                      )}
                      {b.rejection_reason && b.status === 'rejected' && (
                        <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                          কারণ: {b.rejection_reason}
                        </p>
                      )}
                    </div>

                    {/* Action Controls */}
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <button
                        type="button"
                        onClick={() => handleVerifyDns(b.hostname)}
                        disabled={isVerifying}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isVerifying ? 'animate-spin' : ''}`} />
                        <span>{isVerifying ? 'যাচাই হচ্ছে...' : 'DNS যাচাই করুন'}</span>
                      </button>

                      {isSuperAdmin && b.status !== 'active' && (
                        <button
                          type="button"
                          onClick={() => handleQuickSuperApprove(b)}
                          onBlur={() => {
                            if (confirmForceApproveHost === b.hostname) setConfirmForceApproveHost(null);
                          }}
                          disabled={isApproving}
                          className={`px-3.5 py-2 rounded-xl text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                            confirmForceApproveHost === b.hostname
                              ? 'bg-amber-600 hover:bg-amber-700'
                              : 'bg-emerald-600 hover:bg-emerald-700'
                          }`}
                        >
                          {isApproving
                            ? 'অনুমোদন হচ্ছে...'
                            : confirmForceApproveHost === b.hostname
                              ? 'DNS ছাড়াই অনুমোদন?'
                              : 'অনুমোদন ও চালু করুন'}
                        </button>
                      )}

                      {b.status === 'active' && (
                        <a
                          href={`https://${b.hostname}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>ভিজিট</span>
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemoveDomain(b.hostname)}
                        onBlur={() => {
                          if (confirmDeleteHost === b.hostname) setConfirmDeleteHost(null);
                        }}
                        className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                          confirmDeleteHost === b.hostname
                            ? 'bg-rose-600 text-white border-rose-700 hover:bg-rose-700'
                            : 'border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{confirmDeleteHost === b.hostname ? 'নিশ্চিত মুছুন?' : 'মুছুন'}</span>
                      </button>
                    </div>
                  </div>

                  {/* DNS Record Configuration Table */}
                  {b.status !== 'active' && (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                            <th className="py-2.5 px-3 font-semibold w-20">টাইপ</th>
                            <th className="py-2.5 px-3 font-semibold">হোস্ট / নাম (Name)</th>
                            <th className="py-2.5 px-3 font-semibold">মান / টার্গেট (Value)</th>
                            <th className="py-2.5 px-3 font-semibold text-right w-20">কপি</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                          <tr>
                            <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200">TXT</td>
                            <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 break-all">{txtHost}</td>
                            <td className="py-2.5 px-3 text-emerald-700 dark:text-emerald-400 break-all">
                              {b.verification_token}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleCopy(b.verification_token, `txt-${b.hostname}`)}
                                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-sans font-semibold cursor-pointer"
                              >
                                {copiedKey === `txt-${b.hostname}` ? 'কপিড' : 'কপি'}
                              </button>
                            </td>
                          </tr>
                          <tr>
                            <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200">
                              {isRootApex && serverIp ? 'A / CNAME' : 'CNAME'}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 break-all">
                              {b.hostname}
                            </td>
                            <td className="py-2.5 px-3 text-slate-900 dark:text-white break-all">
                              {isRootApex && serverIp ? `${serverIp} (অথবা ALIAS → ${cnameTarget})` : cnameTarget}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(isRootApex && serverIp ? serverIp : cnameTarget, `cname-${b.hostname}`)
                                }
                                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-sans font-semibold cursor-pointer"
                              >
                                {copiedKey === `cname-${b.hostname}` ? 'কপিড' : 'কপি'}
                              </button>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
