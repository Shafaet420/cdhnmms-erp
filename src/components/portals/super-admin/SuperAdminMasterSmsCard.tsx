import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquare,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  GlobalMessagingConfigPublic,
  SmsAuthMode,
  SmsBulkMode,
  SmsHttpMethod,
  SmsPhoneFormat,
  SmsRequestFormat,
} from '../../../types';
import {
  SMS_PROVIDER_PRESETS,
  detectPresetByEndpoint,
  findSmsProviderPreset,
  type SmsProviderPreset,
} from '../../../utils/smsProviderPresets';
import { fetchWithAuthRetry, getApiHeaders } from '../../../utils/safeStorage';

interface SuperAdminMasterSmsCardProps {
  config: GlobalMessagingConfigPublic | null;
  testingChannel: 'sms' | 'whatsapp' | null;
  onTestMaster: (channel: 'sms' | 'whatsapp') => Promise<void>;
  onConfigSaved: (updated: GlobalMessagingConfigPublic) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

interface SmsMasterFormState {
  preset_id: string;
  custom_provider_name: string;
  sender_id: string;
  api_endpoint: string;
  bulk_endpoint: string;
  balance_endpoint: string;
  api_key: string;
  clear_api_key: boolean;
  master_enabled: boolean;
  batch_mode: 'auto' | 'one_to_one';
  default_rate_bdt: string;
  http_method: SmsHttpMethod;
  request_format: SmsRequestFormat;
  auth_mode: SmsAuthMode;
  auth_header_name: string;
  auth_param_name: string;
  to_field: string;
  message_field: string;
  sender_field: string;
  phone_format: SmsPhoneFormat;
  bulk_mode: SmsBulkMode;
  payload_template: string;
  extra_params: string;
  success_key: string;
  success_value: string;
}

const DEFAULT_PRESET = SMS_PROVIDER_PRESETS[0];

function buildFormFromConfig(cfg: GlobalMessagingConfigPublic | null): SmsMasterFormState {
  const sms = cfg?.sms;
  const matchedPreset = findSmsProviderPreset(sms?.provider);
  const preset = matchedPreset || SMS_PROVIDER_PRESETS[SMS_PROVIDER_PRESETS.length - 1];
  const isCustom = !matchedPreset || matchedPreset.id === 'Custom Dynamic';

  return {
    preset_id: preset.id,
    custom_provider_name: isCustom ? sms?.provider || '' : '',
    sender_id: sms?.sender_id || '',
    api_endpoint: sms?.api_endpoint || '',
    bulk_endpoint: sms?.bulk_endpoint || '',
    balance_endpoint: sms?.balance_endpoint || '',
    api_key: '',
    clear_api_key: false,
    master_enabled: Boolean(sms?.master_enabled),
    batch_mode: sms?.batch_mode === 'one_to_one' ? 'one_to_one' : 'auto',
    default_rate_bdt: String(sms?.default_rate_bdt ?? 0.35),
    http_method: sms?.http_method || preset.http_method || DEFAULT_PRESET.http_method,
    request_format: sms?.request_format || preset.request_format || DEFAULT_PRESET.request_format,
    auth_mode: sms?.auth_mode || preset.auth_mode || DEFAULT_PRESET.auth_mode,
    auth_header_name: sms?.auth_header_name || preset.auth_header_name || 'X-API-Key',
    auth_param_name: sms?.auth_param_name || preset.auth_param_name || 'api_key',
    to_field: sms?.to_field || preset.to_field || 'to',
    message_field: sms?.message_field || preset.message_field || 'message',
    sender_field: sms?.sender_field || preset.sender_field || 'sender_id',
    phone_format: sms?.phone_format || preset.phone_format || '880',
    bulk_mode: sms?.bulk_mode || preset.bulk_mode || 'none',
    payload_template: sms?.payload_template || '',
    extra_params: sms?.extra_params || '',
    success_key: sms?.success_key || preset.success_key || '',
    success_value: sms?.success_value || preset.success_value || '',
  };
}

export const SuperAdminMasterSmsCard: React.FC<SuperAdminMasterSmsCardProps> = ({
  config,
  testingChannel,
  onTestMaster,
  onConfigSaved,
  showToast,
}) => {
  const [form, setForm] = useState<SmsMasterFormState>(() => buildFormFromConfig(config));
  const [saving, setSaving] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    const next = buildFormFromConfig(config);
    setForm(next);
    if (next.preset_id === 'Custom Dynamic' || Boolean(next.payload_template || next.extra_params)) {
      setShowAdvanced(true);
    }
  }, [config]);

  const activePreset = useMemo(
    () => SMS_PROVIDER_PRESETS.find((p) => p.id === form.preset_id) || SMS_PROVIDER_PRESETS[0],
    [form.preset_id]
  );

  const detectedEndpointPreset = useMemo(
    () => detectPresetByEndpoint(form.api_endpoint),
    [form.api_endpoint]
  );

  const hasProviderMismatch = Boolean(
    detectedEndpointPreset && detectedEndpointPreset.id !== form.preset_id
  );

  const applyPreset = (preset: SmsProviderPreset, keepExistingUrl = false) => {
    setForm((prev) => ({
      ...prev,
      preset_id: preset.id,
      custom_provider_name: preset.id === 'Custom Dynamic' ? prev.custom_provider_name : '',
      api_endpoint:
        preset.id === 'Custom Dynamic'
          ? prev.api_endpoint
          : keepExistingUrl && prev.api_endpoint.trim()
          ? prev.api_endpoint
          : preset.api_endpoint,
      bulk_endpoint: preset.id === 'Custom Dynamic' ? prev.bulk_endpoint : preset.bulk_endpoint,
      balance_endpoint: preset.id === 'Custom Dynamic' ? prev.balance_endpoint : preset.balance_endpoint,
      http_method: preset.http_method,
      request_format: preset.request_format,
      auth_mode: preset.auth_mode,
      auth_header_name: preset.auth_header_name || 'X-API-Key',
      auth_param_name: preset.auth_param_name || 'api_key',
      to_field: preset.to_field,
      message_field: preset.message_field,
      sender_field: preset.sender_field,
      phone_format: preset.phone_format,
      bulk_mode: preset.bulk_mode,
      payload_template: preset.payload_template,
      extra_params: preset.extra_params,
      success_key: preset.success_key,
      success_value: preset.success_value,
    }));
    if (preset.id === 'Custom Dynamic') {
      setShowAdvanced(true);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const providerName =
      form.preset_id === 'Custom Dynamic'
        ? form.custom_provider_name.trim() || 'Custom Dynamic'
        : form.preset_id;

    if (form.payload_template.trim()) {
      try {
        const parsed = JSON.parse(form.payload_template.trim());
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          showToast('কাস্টম JSON Payload Template অবশ্যই একটি JSON অবজেক্ট ({...}) হতে হবে।', 'error');
          return;
        }
      } catch {
        showToast('কাস্টম JSON Payload Template-এ সিনট্যাক্স ভুল রয়েছে।', 'error');
        return;
      }
    }

    if (form.extra_params.trim()) {
      try {
        const parsed = JSON.parse(form.extra_params.trim());
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          showToast('Extra Params অবশ্যই একটি JSON অবজেক্ট ({...}) হতে হবে।', 'error');
          return;
        }
      } catch {
        showToast('Extra Params-এ JSON সিনট্যাক্স ভুল রয়েছে।', 'error');
        return;
      }
    }

    setSaving(true);
    try {
      const payload: Record<string, any> = {
        provider: providerName,
        sender_id: form.sender_id.trim(),
        api_endpoint: form.api_endpoint.trim(),
        bulk_endpoint: form.bulk_endpoint.trim(),
        balance_endpoint: form.balance_endpoint.trim(),
        master_enabled: form.master_enabled,
        batch_mode: form.batch_mode,
        default_rate_bdt:
          form.default_rate_bdt.trim() !== '' && Number.isFinite(Number(form.default_rate_bdt))
            ? Number(form.default_rate_bdt)
            : 0.35,
        http_method: form.http_method,
        request_format: form.request_format,
        auth_mode: form.auth_mode,
        auth_header_name: form.auth_header_name.trim(),
        auth_param_name: form.auth_param_name.trim(),
        to_field: form.to_field.trim(),
        message_field: form.message_field.trim(),
        sender_field: form.sender_field.trim(),
        phone_format: form.phone_format,
        bulk_mode: form.bulk_mode,
        payload_template: form.payload_template.trim(),
        extra_params: form.extra_params.trim(),
        success_key: form.success_key.trim(),
        success_value: form.success_value.trim(),
      };
      if (form.clear_api_key) {
        payload.clear_api_key = true;
      } else if (form.api_key.trim()) {
        payload.api_key = form.api_key.trim();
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
      onConfigSaved(json.data);
      window.dispatchEvent(new CustomEvent('cdhnms_messaging_quota_updated', { detail: {} }));
      showToast('কেন্দ্রীয় বাল্ক SMS মাস্টার API সংরক্ষিত হয়েছে।', 'success');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
    >
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-emerald-600" />
            ডায়নামিক বাল্ক SMS মাস্টার API (যেকোনো প্রোভাইডার)
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            প্রিসেট বেছে নিন অথবা Custom Dynamic দিয়ে যেকোনো দেশি/বিদেশি SMS গেটওয়ে যুক্ত করুন।
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer select-none">
          <input
            type="checkbox"
            checked={form.master_enabled}
            onChange={(e) => setForm((p) => ({ ...p, master_enabled: e.target.checked }))}
            className="w-4 h-4 accent-emerald-600"
          />
          <span className={form.master_enabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}>
            {form.master_enabled ? 'চালু' : 'বন্ধ'}
          </span>
        </label>
      </div>

      {/* Provider Preset + Sender ID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            SMS প্রোভাইডার / প্রিসেট
          </label>
          <select
            value={form.preset_id}
            onChange={(e) => {
              const found = SMS_PROVIDER_PRESETS.find((p) => p.id === e.target.value);
              if (found) applyPreset(found);
            }}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
          >
            {SMS_PROVIDER_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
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
            value={form.sender_id}
            onChange={(e) => setForm((p) => ({ ...p, sender_id: e.target.value }))}
            placeholder="8809617612345 বা BrandName"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {form.preset_id === 'Custom Dynamic' && (
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            কাস্টম প্রোভাইডারের নাম
          </label>
          <input
            type="text"
            value={form.custom_provider_name}
            onChange={(e) => setForm((p) => ({ ...p, custom_provider_name: e.target.value }))}
            placeholder="যেমন: MimSMS, SMSQ, Infobip, MySMS"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>
      )}

      <p className="text-[11px] text-slate-500 dark:text-slate-400 -mt-1.5">
        {activePreset.hint_bn}
      </p>

      {/* Auto-Detected Mismatch Warning */}
      {hasProviderMismatch && detectedEndpointPreset && (
        <div className="p-2.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-800 dark:text-amber-300">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            আপনার URL-টি <strong>{detectedEndpointPreset.label}</strong> হিসেবে শনাক্ত হয়েছে, কিন্তু বর্তমানে{' '}
            <strong>{activePreset.label}</strong> সিলেক্ট করা আছে।
          </span>
          <button
            type="button"
            onClick={() => applyPreset(detectedEndpointPreset, false)}
            className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
          >
            {detectedEndpointPreset.id} প্রিসেট বসান
          </button>
        </div>
      )}

      {/* Primary Send Endpoint + Batch Mode */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Send SMS Endpoint (HTTPS) *
          </label>
          <input
            type="url"
            value={form.api_endpoint}
            onChange={(e) => setForm((p) => ({ ...p, api_endpoint: e.target.value }))}
            placeholder="https://www.bulksmsdhaka.net/api/v2/sms/send"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            বাল্ক ডিসপ্যাচ মোড
          </label>
          <select
            value={form.batch_mode}
            onChange={(e) =>
              setForm((p) => ({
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

      {/* Optional Dedicated Bulk & Balance Endpoints */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Bulk / Dynamic Endpoint <span className="font-normal text-slate-400">(ঐচ্ছিক)</span>
          </label>
          <input
            type="url"
            value={form.bulk_endpoint}
            onChange={(e) => setForm((p) => ({ ...p, bulk_endpoint: e.target.value }))}
            placeholder="https://www.bulksmsdhaka.net/api/v2/sms/bulk"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Balance Check Endpoint <span className="font-normal text-slate-400">(ঐচ্ছিক)</span>
          </label>
          <input
            type="url"
            value={form.balance_endpoint}
            onChange={(e) => setForm((p) => ({ ...p, balance_endpoint: e.target.value }))}
            placeholder="https://www.bulksmsdhaka.net/api/v2/balance"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* API Key + Rate */}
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
            value={form.api_key}
            onChange={(e) => setForm((p) => ({ ...p, api_key: e.target.value, clear_api_key: false }))}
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
            value={form.default_rate_bdt}
            onChange={(e) => setForm((p) => ({ ...p, default_rate_bdt: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {config?.sms.has_api_key && (
        <label className="inline-flex items-center gap-1.5 text-[11px] text-rose-600 dark:text-rose-400 cursor-pointer">
          <input
            type="checkbox"
            checked={form.clear_api_key}
            onChange={(e) => setForm((p) => ({ ...p, clear_api_key: e.target.checked, api_key: '' }))}
            className="accent-rose-600"
          />
          <Trash2 className="w-3 h-3" />
          সংরক্ষিত মাস্টার SMS API Key মুছে ফেলুন
        </label>
      )}

      {/* Collapsible Dynamic Protocol & Payload Mapping Panel */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full px-3 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-emerald-600" />
            ডায়নামিক API ম্যাপিং (Method, Auth, Field ও JSON টেমপ্লেট)
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-500">
            {form.http_method} • {form.request_format.toUpperCase()} • {form.auth_mode}
            {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </span>
        </button>

        {showAdvanced && (
          <div className="px-3 pb-3 pt-1 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  HTTP Method
                </label>
                <select
                  value={form.http_method}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, http_method: e.target.value === 'GET' ? 'GET' : 'POST' }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                >
                  <option value="POST">POST</option>
                  <option value="GET">GET</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Request Format
                </label>
                <select
                  value={form.request_format}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, request_format: e.target.value as SmsRequestFormat }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                >
                  <option value="json">JSON</option>
                  <option value="form">Form URL-Encoded</option>
                  <option value="query">Query Params</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Auth পদ্ধতি
                </label>
                <select
                  value={form.auth_mode}
                  onChange={(e) => setForm((p) => ({ ...p, auth_mode: e.target.value as SmsAuthMode }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="bearer">Bearer Header</option>
                  <option value="header">Custom Header</option>
                  <option value="body">Body Field</option>
                  <option value="query">Query Param</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  মোবাইল ফরম্যাট
                </label>
                <select
                  value={form.phone_format}
                  onChange={(e) => setForm((p) => ({ ...p, phone_format: e.target.value as SmsPhoneFormat }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                >
                  <option value="880">88017XXXXXXXX</option>
                  <option value="01">017XXXXXXXX</option>
                  <option value="+880">+88017XXXXXXXX</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {form.auth_mode === 'header' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Custom Auth Header Name
                  </label>
                  <input
                    type="text"
                    value={form.auth_header_name}
                    onChange={(e) => setForm((p) => ({ ...p, auth_header_name: e.target.value }))}
                    placeholder="X-API-Key"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  />
                </div>
              )}
              {(form.auth_mode === 'body' || form.auth_mode === 'query') && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    API Key Param Name
                  </label>
                  <input
                    type="text"
                    value={form.auth_param_name}
                    onChange={(e) => setForm((p) => ({ ...p, auth_param_name: e.target.value }))}
                    placeholder="api_key / token / api_token"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  />
                </div>
              )}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  One-to-Many বাল্ক ফরম্যাট
                </label>
                <select
                  value={form.bulk_mode}
                  onChange={(e) => setForm((p) => ({ ...p, bulk_mode: e.target.value as SmsBulkMode }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="none">One-to-One Only (নেটিভ বাল্ক নেই)</option>
                  <option value="json_array">JSON Array (to: [&quot;017...&quot;])</option>
                  <option value="json_messages">JSON Messages (messages: [&#123;to, message&#125;])</option>
                  <option value="comma">Comma Separated (017...,018...)</option>
                  <option value="plus">Plus Separated (017...+018...)</option>
                </select>
              </div>
            </div>

            {/* Field Keys */}
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  To / Number ফিল্ড
                </label>
                <input
                  type="text"
                  value={form.to_field}
                  onChange={(e) => setForm((p) => ({ ...p, to_field: e.target.value }))}
                  placeholder="to"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Message ফিল্ড
                </label>
                <input
                  type="text"
                  value={form.message_field}
                  onChange={(e) => setForm((p) => ({ ...p, message_field: e.target.value }))}
                  placeholder="message"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Sender ID ফিল্ড
                </label>
                <input
                  type="text"
                  value={form.sender_field}
                  onChange={(e) => setForm((p) => ({ ...p, sender_field: e.target.value }))}
                  placeholder="sender_id"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>
            </div>

            {/* Success Evaluation Keys */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Success JSON Key <span className="font-normal text-slate-400">(ঐচ্ছিক)</span>
                </label>
                <input
                  type="text"
                  value={form.success_key}
                  onChange={(e) => setForm((p) => ({ ...p, success_key: e.target.value }))}
                  placeholder="success বা response_code বা status"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Expected Value <span className="font-normal text-slate-400">(ঐচ্ছিক)</span>
                </label>
                <input
                  type="text"
                  value={form.success_value}
                  onChange={(e) => setForm((p) => ({ ...p, success_value: e.target.value }))}
                  placeholder="true বা 202 বা SUCCESS"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>
            </div>

            {/* Custom JSON Payload Template + Extra Params */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  কাস্টম JSON Payload Template <span className="font-normal text-slate-400">(জটিল/নেস্টেড API-এর জন্য)</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      request_format: 'json',
                      payload_template: '{"sender_id":"{{sender_id}}","messages":"{{messages_array}}"}',
                    }))
                  }
                  className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  + Dynamic Template বসান
                </button>
              </div>
              <textarea
                rows={2}
                value={form.payload_template}
                onChange={(e) => setForm((p) => ({ ...p, payload_template: e.target.value }))}
                placeholder='খালি রাখলে উপরের ফিল্ডগুলো ব্যবহার হবে। ভ্যারিয়েবল: {{to}}, {{message}}, {{sender_id}}, {{api_key}}, {{messages_array}}'
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Extra Static Params JSON <span className="font-normal text-slate-400">(ঐচ্ছিক)</span>
              </label>
              <input
                type="text"
                value={form.extra_params}
                onChange={(e) => setForm((p) => ({ ...p, extra_params: e.target.value }))}
                placeholder='যেমন: {"type":"text","country":"BD"}'
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono"
              />
            </div>
          </div>
        )}
      </div>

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
          onClick={() => void onTestMaster('sms')}
          className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
        >
          {testingChannel === 'sms' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          সংযোগ যাচাই
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          মাস্টার SMS API সংরক্ষণ
        </button>
      </div>
    </form>
  );
};
