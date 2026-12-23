import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  MessageSquare,
  MessageCircle,
  KeyRound,
  RefreshCw,
  Search,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Power,
  ShieldCheck,
  History,
  Sliders,
  Loader2,
  Trash2,
} from 'lucide-react';
import type {
  GlobalMessagingConfigPublic,
  InstitutionMessagingQuota,
  MessagingCreditLedgerEntry,
} from '../../../types';
import { fetchWithAuthRetry, getApiHeaders } from '../../../utils/safeStorage';
import { SuperAdminQuotaModal } from './SuperAdminQuotaModal';
import { SuperAdminLiveTestConsole } from './SuperAdminLiveTestConsole';

interface OverviewInstitution {
  id: string;
  name_bn: string;
  name_en?: string;
  code?: string;
  phone?: string;
  is_active?: boolean;
}

interface SuperAdminMessagingHubProps {
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

type HubSubTab = 'quotas' | 'master_api' | 'ledger';

const SMS_PROVIDERS = ['GreenwebBD', 'BulkSMSBD', 'ReveSMS', 'Elitbuzz', 'SSL Wireless', 'Custom HTTPS'];
const WA_VERSIONS = ['v21.0', 'v20.0', 'v19.0'];

export const SuperAdminMessagingHub: React.FC<SuperAdminMessagingHubProps> = ({ showToast }) => {
  const [subTab, setSubTab] = useState<HubSubTab>('quotas');
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<GlobalMessagingConfigPublic | null>(null);
  const [quotas, setQuotas] = useState<InstitutionMessagingQuota[]>([]);
  const [ledger, setLedger] = useState<MessagingCreditLedgerEntry[]>([]);
  const [institutions, setInstitutions] = useState<OverviewInstitution[]>([]);

  // Quota table filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'sms_on' | 'sms_off' | 'low'>('all');
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  // Ledger filters
  const [ledgerInstFilter, setLedgerInstFilter] = useState<string>('ALL');
  const [ledgerChannelFilter, setLedgerChannelFilter] = useState<'all' | 'sms' | 'whatsapp'>('all');

  // Master API Form States
  const [smsForm, setSmsForm] = useState({
    provider: 'GreenwebBD',
    sender_id: '',
    api_endpoint: '',
    api_key: '',
    clear_api_key: false,
    master_enabled: false,
    batch_mode: 'auto' as 'auto' | 'one_to_one',
    default_rate_bdt: '0.35',
  });
  const [waForm, setWaForm] = useState({
    phone_number_id: '',
    business_account_id: '',
    api_version: 'v21.0',
    verified_sender_name: '',
    access_token: '',
    clear_access_token: false,
    master_enabled: false,
    default_rate_bdt: '0.65',
  });
  const [savingSms, setSavingSms] = useState(false);
  const [savingWa, setSavingWa] = useState(false);
  const [testingChannel, setTestingChannel] = useState<'sms' | 'whatsapp' | null>(null);

  // Quota Modal
  const [modalTarget, setModalTarget] = useState<{
    id: string;
    name: string;
    quota: InstitutionMessagingQuota | null;
  } | null>(null);

  const hydrateFormsFromConfig = useCallback((cfg: GlobalMessagingConfigPublic) => {
    setSmsForm({
      provider: cfg.sms.provider || 'GreenwebBD',
      sender_id: cfg.sms.sender_id || '',
      api_endpoint: cfg.sms.api_endpoint || '',
      api_key: '',
      clear_api_key: false,
      master_enabled: Boolean(cfg.sms.master_enabled),
      batch_mode: cfg.sms.batch_mode === 'one_to_one' ? 'one_to_one' : 'auto',
      default_rate_bdt: String(cfg.sms.default_rate_bdt ?? 0.35),
    });
    setWaForm({
      phone_number_id: cfg.whatsapp.phone_number_id || '',
      business_account_id: cfg.whatsapp.business_account_id || '',
      api_version: cfg.whatsapp.api_version || 'v21.0',
      verified_sender_name: cfg.whatsapp.verified_sender_name || '',
      access_token: '',
      clear_access_token: false,
      master_enabled: Boolean(cfg.whatsapp.master_enabled),
      default_rate_bdt: String(cfg.whatsapp.default_rate_bdt ?? 0.65),
    });
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchWithAuthRetry('/api/super-admin/messaging/overview', {
        method: 'GET',
        headers: getApiHeaders('inst-001'),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        showToast(json?.error || 'মেসেজিং কনসোল লোড করা যায়নি।', 'error');
        return;
      }
      setConfig(json.data.config);
      setQuotas(Array.isArray(json.data.quotas) ? json.data.quotas : []);
      setLedger(Array.isArray(json.data.ledger) ? json.data.ledger : []);
      setInstitutions(Array.isArray(json.data.institutions) ? json.data.institutions : []);
      if (json.data.config) {
        hydrateFormsFromConfig(json.data.config);
      }
    } catch {
      showToast('সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, hydrateFormsFromConfig]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const instMap = useMemo(() => {
    const map = new Map<string, OverviewInstitution>();
    institutions.forEach((i) => map.set(i.id, i));
    return map;
  }, [institutions]);

  const summaryStats = useMemo(() => {
    let smsRemaining = 0;
    let smsAllocated = 0;
    let waRemaining = 0;
    let waAllocated = 0;
    let smsOnCount = 0;
    let waOnCount = 0;
    for (const q of quotas) {
      smsRemaining += Number(q.sms_remaining || 0);
      smsAllocated += Number(q.sms_total_allocated || 0);
      waRemaining += Number(q.whatsapp_remaining || 0);
      waAllocated += Number(q.whatsapp_total_allocated || 0);
      if (q.sms_enabled) smsOnCount++;
      if (q.whatsapp_enabled) waOnCount++;
    }
    return {
      smsRemaining,
      smsAllocated,
      waRemaining,
      waAllocated,
      smsOnCount,
      waOnCount,
      totalInst: quotas.length,
    };
  }, [quotas]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quotas.filter((row) => {
      const inst = instMap.get(row.institution_id);
      if (q) {
        const hay = `${inst?.name_bn || ''} ${inst?.name_en || ''} ${inst?.code || ''} ${row.institution_id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter === 'sms_on' && !row.sms_enabled) return false;
      if (statusFilter === 'sms_off' && row.sms_enabled) return false;
      if (statusFilter === 'low' && row.sms_remaining >= 200 && row.whatsapp_remaining >= 100) return false;
      return true;
    });
  }, [quotas, instMap, searchQuery, statusFilter]);

  const filteredLedger = useMemo(() => {
    return ledger.filter((entry) => {
      if (ledgerInstFilter !== 'ALL' && entry.institution_id !== ledgerInstFilter) return false;
      if (ledgerChannelFilter !== 'all' && entry.channel !== ledgerChannelFilter) return false;
      return true;
    });
  }, [ledger, ledgerInstFilter, ledgerChannelFilter]);

  const handleToggleInstitutionChannel = async (
    instId: string,
    field: 'sms_enabled' | 'whatsapp_enabled',
    nextVal: boolean
  ) => {
    const key = `${instId}:${field}`;
    setTogglingKey(key);
    try {
      const res = await fetchWithAuthRetry(
        `/api/super-admin/messaging/institutions/${encodeURIComponent(instId)}/status`,
        {
          method: 'PATCH',
          headers: getApiHeaders(instId, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ [field]: nextVal }),
        },
        instId
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        showToast(json?.error || 'স্ট্যাটাস পরিবর্তন করা যায়নি।', 'error');
        return;
      }
      const updatedQuota: InstitutionMessagingQuota = json.data;
      setQuotas((prev) => prev.map((q) => (q.institution_id === instId ? updatedQuota : q)));
      window.dispatchEvent(
        new CustomEvent('cdhnms_messaging_quota_updated', {
          detail: { institution_id: instId, quota: updatedQuota },
        })
      );
      const instName = instMap.get(instId)?.name_bn || instId;
      showToast(
        `${instName}: ${field === 'sms_enabled' ? 'SMS' : 'WhatsApp'} সার্ভিস ${nextVal ? 'চালু' : 'বন্ধ'} করা হয়েছে।`,
        nextVal ? 'success' : 'warning'
      );
    } catch {
      showToast('নেটওয়ার্ক ত্রুটির কারণে স্ট্যাটাস পরিবর্তন হয়নি।', 'error');
    } finally {
      setTogglingKey(null);
    }
  };

  const handleSaveSmsMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSms(true);
    try {
      const payload: Record<string, any> = {
        provider: smsForm.provider,
        sender_id: smsForm.sender_id.trim(),
        api_endpoint: smsForm.api_endpoint.trim(),
        master_enabled: smsForm.master_enabled,
        batch_mode: smsForm.batch_mode,
        default_rate_bdt: Number(smsForm.default_rate_bdt) || 0.35,
      };
      if (smsForm.clear_api_key) {
        payload.clear_api_key = true;
      } else if (smsForm.api_key.trim()) {
        payload.api_key = smsForm.api_key.trim();
      }
      const res = await fetchWithAuthRetry('/api/super-admin/messaging/config', {
        method: 'PUT',
        headers: getApiHeaders('inst-001', { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ sms: payload }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        showToast(json?.error || 'মাস্টার SMS API সংরক্ষণ করা যায়নি।', 'error');
        return;
      }
      setConfig(json.data);
      hydrateFormsFromConfig(json.data);
      window.dispatchEvent(new CustomEvent('cdhnms_messaging_quota_updated', { detail: {} }));
      showToast('সকল প্রতিষ্ঠানের জন্য কেন্দ্রীয় বাল্ক SMS মাস্টার API সংরক্ষিত হয়েছে।', 'success');
    } finally {
      setSavingSms(false);
    }
  };

  const handleSaveWaMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWa(true);
    try {
      const payload: Record<string, any> = {
        phone_number_id: waForm.phone_number_id.trim(),
        business_account_id: waForm.business_account_id.trim(),
        api_version: waForm.api_version,
        verified_sender_name: waForm.verified_sender_name.trim(),
        master_enabled: waForm.master_enabled,
        default_rate_bdt: Number(waForm.default_rate_bdt) || 0.65,
      };
      if (waForm.clear_access_token) {
        payload.clear_access_token = true;
      } else if (waForm.access_token.trim()) {
        payload.access_token = waForm.access_token.trim();
      }
      const res = await fetchWithAuthRetry('/api/super-admin/messaging/config', {
        method: 'PUT',
        headers: getApiHeaders('inst-001', { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ whatsapp: payload }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        showToast(json?.error || 'মাস্টার WhatsApp API সংরক্ষণ করা যায়নি।', 'error');
        return;
      }
      setConfig(json.data);
      hydrateFormsFromConfig(json.data);
      window.dispatchEvent(new CustomEvent('cdhnms_messaging_quota_updated', { detail: {} }));
      showToast('সকল প্রতিষ্ঠানের জন্য কেন্দ্রীয় WhatsApp Cloud মাস্টার API সংরক্ষিত হয়েছে।', 'success');
    } finally {
      setSavingWa(false);
    }
  };

  const handleTestMaster = async (channel: 'sms' | 'whatsapp') => {
    setTestingChannel(channel);
    try {
      const res = await fetchWithAuthRetry('/api/super-admin/messaging/test', {
        method: 'POST',
        headers: getApiHeaders('inst-001', { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ channel }),
      });
      const json = await res.json().catch(() => ({}));
      if (json?.data) setConfig(json.data);
      if (!res.ok || !json?.success) {
        showToast(json?.error || 'সংযোগ যাচাই ব্যর্থ হয়েছে।', 'warning');
        return;
      }
      showToast(json.message || 'মাস্টার API সংযোগ যাচাই সফল!', 'success');
    } finally {
      setTestingChannel(null);
    }
  };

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

  return (
    <div className="space-y-5">
      {/* Top Action Bar & KPI Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            কেন্দ্রীয় বাল্ক SMS ও WhatsApp API কন্ট্রোল
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            একটি মাস্টার API দিয়ে সকল প্রতিষ্ঠান পরিচালিত হবে — প্রতিষ্ঠান এডমিনরা কেবল নিজস্ব ব্যালেন্স ও ক্রয় হিস্ট্রি দেখতে পাবেন।
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading}
          className="self-start sm:self-auto px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          রিফ্রেশ
        </button>
      </div>

      {/* 4-Column Flat KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>সকল প্রতিষ্ঠানে বাকি SMS</span>
            <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {summaryStats.smsRemaining.toLocaleString('en-US')}
          </div>
          <p className="mt-1 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            মোট বরাদ্দ: {summaryStats.smsAllocated.toLocaleString('en-US')} • চালু: {summaryStats.smsOnCount}/{summaryStats.totalInst}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>সকল প্রতিষ্ঠানে বাকি WhatsApp</span>
            <MessageCircle className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {summaryStats.waRemaining.toLocaleString('en-US')}
          </div>
          <p className="mt-1 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            মোট বরাদ্দ: {summaryStats.waAllocated.toLocaleString('en-US')} • চালু: {summaryStats.waOnCount}/{summaryStats.totalInst}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>মাস্টার SMS গেটওয়ে</span>
            <Power
              className={`w-4 h-4 ${
                config?.sms.has_api_key && config?.sms.api_endpoint && config?.sms.master_enabled
                  ? 'text-emerald-600'
                  : 'text-slate-400'
              }`}
            />
          </div>
          <div className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100">
            {!config?.sms.has_api_key || !config?.sms.api_endpoint
              ? 'সেট করা হয়নি'
              : config.sms.master_enabled
              ? 'গ্লোবাল চালু'
              : 'গ্লোবাল বন্ধ'}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {config?.sms.has_api_key
              ? `${config.sms.provider || '—'} • Key: ${config.sms.api_key_masked}`
              : 'API Key সেট নেই'}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>মাস্টার WhatsApp Cloud</span>
            <ShieldCheck
              className={`w-4 h-4 ${
                config?.whatsapp.has_access_token &&
                config?.whatsapp.phone_number_id &&
                config?.whatsapp.master_enabled
                  ? 'text-teal-600'
                  : 'text-slate-400'
              }`}
            />
          </div>
          <div className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100">
            {!config?.whatsapp.has_access_token || !config?.whatsapp.phone_number_id
              ? 'সেট করা হয়নি'
              : config.whatsapp.master_enabled
              ? 'গ্লোবাল চালু'
              : 'গ্লোবাল বন্ধ'}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {config?.whatsapp.has_access_token
              ? `Token: ${config.whatsapp.access_token_masked}`
              : 'Access Token সেট নেই'}
          </p>
        </div>
      </div>

      {/* Sub-Tab Bar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800">
        {[
          { id: 'quotas', label: 'প্রতিষ্ঠানভিত্তিক কোটা ও চালু/বন্ধ', icon: Sliders },
          { id: 'master_api', label: 'গ্লোবাল মাস্টার API কনফিগ', icon: KeyRound },
          { id: 'ledger', label: `ক্রয় ও বরাদ্দ লেজার (${ledger.length})`, icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as HubSubTab)}
              className={`px-4 py-2.5 text-xs font-bold inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Institution Quotas & ON/OFF Control */}
      {subTab === 'quotas' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="প্রতিষ্ঠানের নাম বা কোড দিয়ে খুঁজুন..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: 'all', label: 'সকল প্রতিষ্ঠান' },
                { id: 'sms_on', label: 'SMS চালু' },
                { id: 'sms_off', label: 'SMS বন্ধ' },
                { id: 'low', label: 'কম ব্যালেন্স' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                    statusFilter === f.id
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4 font-semibold">প্রতিষ্ঠান</th>
                  <th className="py-3 px-4 font-semibold">বাল্ক SMS স্ট্যাটাস</th>
                  <th className="py-3 px-4 font-semibold">SMS কোটা (বাকি / মোট)</th>
                  <th className="py-3 px-4 font-semibold">WhatsApp স্ট্যাটাস</th>
                  <th className="py-3 px-4 font-semibold">WhatsApp কোটা (বাকি / মোট)</th>
                  <th className="py-3 px-4 font-semibold text-right">কোটা অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {loading && filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                      লোড হচ্ছে...
                    </td>
                  </tr>
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      কোনো প্রতিষ্ঠান পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => {
                    const inst = instMap.get(row.institution_id);
                    const instName = inst?.name_bn || row.institution_id;
                    const smsPct =
                      row.sms_total_allocated > 0
                        ? Math.min(100, Math.round((row.sms_remaining / row.sms_total_allocated) * 100))
                        : 0;
                    const waPct =
                      row.whatsapp_total_allocated > 0
                        ? Math.min(100, Math.round((row.whatsapp_remaining / row.whatsapp_total_allocated) * 100))
                        : 0;
                    return (
                      <tr
                        key={row.institution_id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 dark:text-slate-100">{instName}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                            {inst?.code || row.institution_id}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            disabled={togglingKey === `${row.institution_id}:sms_enabled`}
                            onClick={() =>
                              void handleToggleInstitutionChannel(row.institution_id, 'sms_enabled', !row.sms_enabled)
                            }
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                              row.sms_enabled
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
                            }`}
                          >
                            <Power className="w-3 h-3" />
                            {row.sms_enabled ? 'চালু আছে' : 'সম্পূর্ণ বন্ধ'}
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                            {row.sms_remaining.toLocaleString('en-US')}{' '}
                            <span className="font-normal text-slate-500">
                              / {row.sms_total_allocated.toLocaleString('en-US')}
                            </span>
                          </div>
                          <div className="w-28 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-1 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                row.sms_remaining <= 100 ? 'bg-rose-500' : 'bg-emerald-600'
                              }`}
                              style={{ width: `${smsPct}%` }}
                            />
                          </div>
                          <div className="text-[10px] tabular-nums text-slate-500 mt-0.5">
                            ব্যবহৃত: {row.sms_used.toLocaleString('en-US')}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            disabled={togglingKey === `${row.institution_id}:whatsapp_enabled`}
                            onClick={() =>
                              void handleToggleInstitutionChannel(
                                row.institution_id,
                                'whatsapp_enabled',
                                !row.whatsapp_enabled
                              )
                            }
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                              row.whatsapp_enabled
                                ? 'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300'
                                : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <Power className="w-3 h-3" />
                            {row.whatsapp_enabled ? 'চালু আছে' : 'সম্পূর্ণ বন্ধ'}
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                            {row.whatsapp_remaining.toLocaleString('en-US')}{' '}
                            <span className="font-normal text-slate-500">
                              / {row.whatsapp_total_allocated.toLocaleString('en-US')}
                            </span>
                          </div>
                          <div className="w-28 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-1 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                row.whatsapp_remaining <= 50 ? 'bg-amber-500' : 'bg-teal-600'
                              }`}
                              style={{ width: `${waPct}%` }}
                            />
                          </div>
                          <div className="text-[10px] tabular-nums text-slate-500 mt-0.5">
                            ব্যবহৃত: {row.whatsapp_used.toLocaleString('en-US')}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setModalTarget({
                                id: row.institution_id,
                                name: instName,
                                quota: row,
                              })
                            }
                            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            ক্রেডিট বরাদ্দ
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Global Master SMS & WhatsApp API Forms */}
      {subTab === 'master_api' && (
        <div className="space-y-4">
          {config?.encryption_key_configured === false && (
            <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>নিরাপত্তা পরামর্শ:</strong> সার্ভার এনভায়রনমেন্টে ডেডিকেটেড <code className="font-mono font-bold">MESSAGING_SECRET_ENCRYPTION_KEY</code> সেট করা নেই। বর্তমানে প্রজেক্ট-ভিত্তিক এনক্রিপশন চালু রয়েছে—প্রোডাকশনে সর্বোচ্চ সুরক্ষার জন্য Secrets-এ একটি শক্তিশালী এনক্রিপশন কী যোগ করুন।
              </span>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Master Bulk SMS API */}
          <form
            onSubmit={handleSaveSmsMaster}
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-emerald-600" />
                  বাল্ক SMS মাস্টার API (সকল প্রতিষ্ঠানের জন্য)
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  কী ও এন্ডপয়েন্ট কেবল সার্ভারে সুরক্ষিত থাকবে; কোনো প্রতিষ্ঠান এডমিন এটি দেখতে পারবেন না।
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={smsForm.master_enabled}
                  onChange={(e) => setSmsForm((p) => ({ ...p, master_enabled: e.target.checked }))}
                  className="w-4 h-4 accent-emerald-600"
                />
                <span className={smsForm.master_enabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}>
                  {smsForm.master_enabled ? 'চালু' : 'বন্ধ'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  SMS প্রোভাইডার
                </label>
                <select
                  value={smsForm.provider}
                  onChange={(e) => setSmsForm((p) => ({ ...p, provider: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                >
                  {SMS_PROVIDERS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Sender ID / Masking
                </label>
                <input
                  type="text"
                  value={smsForm.sender_id}
                  onChange={(e) => setSmsForm((p) => ({ ...p, sender_id: e.target.value }))}
                  placeholder="8809617612345"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  API Endpoint (HTTPS)
                </label>
                <input
                  type="url"
                  value={smsForm.api_endpoint}
                  onChange={(e) => setSmsForm((p) => ({ ...p, api_endpoint: e.target.value }))}
                  placeholder="https://api.greenweb.com.bd/api.php"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  বাল্ক ডিসপ্যাচ মোড
                </label>
                <select
                  value={smsForm.batch_mode}
                  onChange={(e) =>
                    setSmsForm((p) => ({
                      ...p,
                      batch_mode: e.target.value === 'one_to_one' ? 'one_to_one' : 'auto',
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="auto">Smart Auto (One-to-Many)</option>
                  <option value="one_to_one">Safe One-to-One Only</option>
                </select>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 -mt-1.5">
              {smsForm.batch_mode === 'auto'
                ? 'Smart Auto: একই বার্তা ৫০ জন করে ১ কলে (One-to-Many) এবং ব্যক্তিগত ভিন্ন বার্তা Safe One-to-One মোডে যাবে।'
                : 'Safe One-to-One: সব বাল্ক SMS প্রতি নম্বরে আলাদা কলে যাবে (সর্বোচ্চ ৫০ জনের নিরাপদ চাঙ্ক)।'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  মাস্টার API Key / Token
                  {config?.sms.has_api_key && (
                    <span className="ml-2 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                      ({config.sms.api_key_masked})
                    </span>
                  )}
                </label>
                <input
                  type="password"
                  value={smsForm.api_key}
                  onChange={(e) =>
                    setSmsForm((p) => ({ ...p, api_key: e.target.value, clear_api_key: false }))
                  }
                  placeholder={config?.sms.has_api_key ? 'পরিবর্তন করতে নতুন Key লিখুন...' : 'API Key বসান'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  ডিফল্ট দর (৳/SMS)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={smsForm.default_rate_bdt}
                  onChange={(e) => setSmsForm((p) => ({ ...p, default_rate_bdt: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {config?.sms.has_api_key && (
              <label className="inline-flex items-center gap-1.5 text-[11px] text-rose-600 dark:text-rose-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={smsForm.clear_api_key}
                  onChange={(e) => setSmsForm((p) => ({ ...p, clear_api_key: e.target.checked, api_key: '' }))}
                  className="accent-rose-600"
                />
                <Trash2 className="w-3 h-3" />
                সংরক্ষিত মাস্টার SMS API Key মুছে ফেলুন
              </label>
            )}

            {config?.sms.last_test_message && (
              <div
                className={`p-2.5 rounded-lg text-[11px] flex items-start gap-2 border ${
                  config.sms.last_test_status === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                    : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300'
                }`}
              >
                {config.sms.last_test_status === 'ok' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                )}
                <span>{config.sms.last_test_message}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={testingChannel === 'sms'}
                onClick={() => void handleTestMaster('sms')}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {testingChannel === 'sms' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                সংযোগ যাচাই
              </button>
              <button
                type="submit"
                disabled={savingSms}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {savingSms && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                মাস্টার SMS API সংরক্ষণ
              </button>
            </div>
          </form>

          {/* Master WhatsApp Cloud API */}
          <form
            onSubmit={handleSaveWaMaster}
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-teal-600" />
                  WhatsApp Business Cloud মাস্টার API
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  একটি Meta Cloud API দিয়ে অনুমোদিত সকল প্রতিষ্ঠানের WhatsApp অ্যালার্ট চলবে।
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={waForm.master_enabled}
                  onChange={(e) => setWaForm((p) => ({ ...p, master_enabled: e.target.checked }))}
                  className="w-4 h-4 accent-teal-600"
                />
                <span className={waForm.master_enabled ? 'text-teal-700 dark:text-teal-400' : 'text-rose-600'}>
                  {waForm.master_enabled ? 'চালু' : 'বন্ধ'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Phone Number ID
                </label>
                <input
                  type="text"
                  value={waForm.phone_number_id}
                  onChange={(e) => setWaForm((p) => ({ ...p, phone_number_id: e.target.value }))}
                  placeholder="109283746501928"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Business Account ID (WABA)
                </label>
                <input
                  type="text"
                  value={waForm.business_account_id}
                  onChange={(e) => setWaForm((p) => ({ ...p, business_account_id: e.target.value }))}
                  placeholder="Optional WABA ID"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  ভেরিফায়েড সেন্ডার নাম
                </label>
                <input
                  type="text"
                  value={waForm.verified_sender_name}
                  onChange={(e) => setWaForm((p) => ({ ...p, verified_sender_name: e.target.value }))}
                  placeholder="CDHNMS Smart Edu Cloud"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Graph API ভার্সন
                </label>
                <select
                  value={waForm.api_version}
                  onChange={(e) => setWaForm((p) => ({ ...p, api_version: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
                >
                  {WA_VERSIONS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Permanent Access Token
                  {config?.whatsapp.has_access_token && (
                    <span className="ml-2 font-mono text-[11px] text-teal-600 dark:text-teal-400">
                      ({config.whatsapp.access_token_masked})
                    </span>
                  )}
                </label>
                <input
                  type="password"
                  value={waForm.access_token}
                  onChange={(e) =>
                    setWaForm((p) => ({ ...p, access_token: e.target.value, clear_access_token: false }))
                  }
                  placeholder={config?.whatsapp.has_access_token ? 'পরিবর্তন করতে নতুন Token লিখুন...' : 'EAAG...'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  ডিফল্ট দর (৳/বার্তা)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={waForm.default_rate_bdt}
                  onChange={(e) => setWaForm((p) => ({ ...p, default_rate_bdt: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {config?.whatsapp.has_access_token && (
              <label className="inline-flex items-center gap-1.5 text-[11px] text-rose-600 dark:text-rose-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={waForm.clear_access_token}
                  onChange={(e) =>
                    setWaForm((p) => ({ ...p, clear_access_token: e.target.checked, access_token: '' }))
                  }
                  className="accent-rose-600"
                />
                <Trash2 className="w-3 h-3" />
                সংরক্ষিত WhatsApp Access Token মুছে ফেলুন
              </label>
            )}

            {config?.whatsapp.last_test_message && (
              <div
                className={`p-2.5 rounded-lg text-[11px] flex items-start gap-2 border ${
                  config.whatsapp.last_test_status === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                    : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300'
                }`}
              >
                {config.whatsapp.last_test_status === 'ok' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                )}
                <span>{config.whatsapp.last_test_message}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={testingChannel === 'whatsapp'}
                onClick={() => void handleTestMaster('whatsapp')}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {testingChannel === 'whatsapp' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Meta সংযোগ যাচাই
              </button>
              <button
                type="submit"
                disabled={savingWa}
                className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {savingWa && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                মাস্টার WhatsApp API সংরক্ষণ
              </button>
            </div>
          </form>
          </div>
          <SuperAdminLiveTestConsole
            config={config}
            onConfigUpdated={(cfg) => setConfig(cfg)}
            showToast={showToast}
          />
        </div>
      )}

      {/* TAB 3: Global Purchase & Allocation Ledger */}
      {subTab === 'ledger' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <select
              value={ledgerInstFilter}
              onChange={(e) => setLedgerInstFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <option value="ALL">সকল প্রতিষ্ঠান</option>
              {institutions.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name_bn}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1.5">
              {[
                { id: 'all', label: 'সব চ্যানেল' },
                { id: 'sms', label: 'SMS' },
                { id: 'whatsapp', label: 'WhatsApp' },
              ].map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setLedgerChannelFilter(ch.id as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    ledgerChannelFilter === ch.id
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {ch.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4 font-semibold">তারিখ ও সময়</th>
                  <th className="py-3 px-4 font-semibold">প্রতিষ্ঠান</th>
                  <th className="py-3 px-4 font-semibold">চ্যানেল ও ধরন</th>
                  <th className="py-3 px-4 font-semibold text-right">পরিমাণ</th>
                  <th className="py-3 px-4 font-semibold text-right">মূল্য (৳)</th>
                  <th className="py-3 px-4 font-semibold text-right">পরবর্তী ব্যালেন্স</th>
                  <th className="py-3 px-4 font-semibold">নোট ও সম্পাদনকারী</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredLedger.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      এই ফিল্টারে কোনো ক্রয় বা বরাদ্দ রেকর্ড নেই।
                    </td>
                  </tr>
                ) : (
                  filteredLedger.map((entry) => {
                    const inst = instMap.get(entry.institution_id);
                    const isNeg = entry.quantity < 0;
                    return (
                      <tr key={entry.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300 tabular-nums">
                          {formatDateBn(entry.created_at)}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                          {inst?.name_bn || entry.institution_id}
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
                        <td className="py-3 px-4">
                          <div className="text-slate-800 dark:text-slate-200">{entry.note}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">দ্বারা: {entry.performed_by}</div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <SuperAdminQuotaModal
        isOpen={Boolean(modalTarget)}
        institutionId={modalTarget?.id || ''}
        institutionName={modalTarget?.name || ''}
        currentQuota={modalTarget?.quota || null}
        defaultSmsRate={config?.sms.default_rate_bdt ?? 0.35}
        defaultWaRate={config?.whatsapp.default_rate_bdt ?? 0.65}
        onClose={() => setModalTarget(null)}
        onSuccess={() => void loadOverview()}
        showToast={showToast}
      />
    </div>
  );
};
