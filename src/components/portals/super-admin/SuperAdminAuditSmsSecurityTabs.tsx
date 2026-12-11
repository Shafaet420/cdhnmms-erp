import React from 'react';
import {
  AlertTriangle,
  Clock,
  Fingerprint,
  List,
  MessageSquare,
  Save,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';

interface SuperAdminAuditTabProps {
  auditLogs: any[];
  filteredAuditLogs: any[];
  institutions: any[];
  auditInstFilter: string;
  setAuditInstFilter: (val: string) => void;
  auditSearch: string;
  setAuditSearch: (val: string) => void;
  confirmClearLogs: boolean;
  setConfirmClearLogs: (val: boolean) => void;
  onClearLogs: () => void;
}

export const SuperAdminAuditTab: React.FC<SuperAdminAuditTabProps> = ({
  auditLogs,
  filteredAuditLogs,
  institutions,
  auditInstFilter,
  setAuditInstFilter,
  auditSearch,
  setAuditSearch,
  confirmClearLogs,
  setConfirmClearLogs,
  onClearLogs,
}) => {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden space-y-0">
      <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <List className="w-5 h-5 text-emerald-600" />
            সিস্টেম অডিট লগস (Global System Audit Logs)
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            সকল প্রতিষ্ঠান সহ পুরো অ্যাপের সার্বিক অডিট রিপোর্ট ও প্রতিষ্ঠানভিত্তিক রেকর্ড
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="অডিট লগে খুঁজুন..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
            />
          </div>

          <select
            value={auditInstFilter}
            onChange={(e) => setAuditInstFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
          >
            <option value="ALL">সকল প্রতিষ্ঠান ({auditLogs.length} টি)</option>
            {institutions.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name_bn}
              </option>
            ))}
          </select>

          <button
            onClick={onClearLogs}
            onBlur={() => setConfirmClearLogs(false)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer shrink-0 ${
              confirmClearLogs
                ? 'bg-rose-600 text-white border-rose-700 hover:bg-rose-700'
                : 'bg-rose-50 text-rose-600 hover:bg-rose-100 border-rose-200/80'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            {confirmClearLogs ? 'নিশ্চিত মুছে ফেলুন' : 'লগ ক্লিয়ার করুন'}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">
              <th className="p-4 font-semibold">সময় (Time)</th>
              <th className="p-4 font-semibold">প্রতিষ্ঠান (Institution)</th>
              <th className="p-4 font-semibold">অ্যাকশন</th>
              <th className="p-4 font-semibold">ইউজার</th>
              <th className="p-4 font-semibold">মডিউল</th>
              <th className="p-4 font-semibold">বিস্তারিত বিবরণ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700/50">
            {filteredAuditLogs.slice(0, 100).map((log) => {
              const inst = institutions.find((i) => i.id === (log.institution_id || 'inst-001'));
              return (
                <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-sm">
                  <td className="p-4">
                    <div className="flex flex-col">
                      <span className="font-medium text-slate-900 dark:text-slate-200">
                        {new Date(log.timestamp).toLocaleDateString('en-GB')}
                      </span>
                      <span className="text-[11px] text-slate-500 font-mono">
                        {new Date(log.timestamp).toLocaleTimeString('en-US', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>
                  </td>
                  <td className="p-4">
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border"
                      style={{
                        backgroundColor: `${inst?.theme_color || '#047857'}15`,
                        borderColor: `${inst?.theme_color || '#047857'}35`,
                        color: inst?.theme_color || '#047857',
                      }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: inst?.theme_color || '#047857' }}
                      />
                      <span className="truncate max-w-[150px]">
                        {inst?.name_bn || log.institution_id || 'মূল প্রতিষ্ঠান'}
                      </span>
                    </span>
                  </td>
                  <td className="p-4">
                    <span
                      className={`font-mono text-xs font-bold uppercase px-2 py-0.5 rounded-md ${
                        log.action_type === 'CREATE'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                          : log.action_type === 'UPDATE'
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400'
                          : log.action_type === 'DELETE'
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                          : log.action_type === 'LOGIN'
                          ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-400'
                          : log.action_type === 'OVERRIDE'
                          ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {log.action_type}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300">
                        <User className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <span className="block font-medium text-slate-800 dark:text-slate-200 text-xs">
                          {log.user_name}
                        </span>
                        <span className="block text-[10px] text-slate-500 capitalize">
                          {log.user_role.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 font-mono text-xs text-slate-600 dark:text-slate-400">{log.module}</td>
                  <td className="p-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed max-w-md">
                    {log.details}
                  </td>
                </tr>
              );
            })}
            {filteredAuditLogs.length === 0 && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-500">
                  {auditInstFilter !== 'ALL' || auditSearch
                    ? 'ফিল্টারের সাথে মিল রেখে কোনো অডিট লগ পাওয়া যায়নি।'
                    : 'কোনো অডিট লগ পাওয়া যায়নি।'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs text-slate-500">
        <span>মোট ফিল্টারকৃত লগ: {filteredAuditLogs.length} টি</span>
        <span>সর্বশেষ ১০০টি রেকর্ড দেখানো হচ্ছে</span>
      </div>
    </div>
  );
};

interface SuperAdminSmsTabProps {
  smsGateways: any[];
  smsConfig: {
    provider: string;
    apiKey: string;
    senderId: string;
    status: string;
  };
  setSmsConfig: React.Dispatch<
    React.SetStateAction<{
      provider: string;
      apiKey: string;
      senderId: string;
      status: string;
    }>
  >;
  onSaveSMSConfig: (e: React.FormEvent) => void;
}

export const SuperAdminSmsTab: React.FC<SuperAdminSmsTabProps> = ({
  smsGateways,
  smsConfig,
  setSmsConfig,
  onSaveSMSConfig,
}) => {
  return (
    <div className="max-w-2xl bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs p-6">
      <div className="mb-6 pb-6 border-b border-slate-200 dark:border-slate-700">
        <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-indigo-500" />
          SMS গেটওয়ে API কনফিগারেশন
        </h3>
        <p className="text-sm text-slate-500 mt-1">বাল্ক এসএমএস সার্ভিস প্রোভাইডারের API ক্রেডেনশিয়াল আপডেট করুন</p>
      </div>

      <form onSubmit={onSaveSMSConfig} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">SMS Provider</label>
          <select
            value={smsConfig.provider}
            onChange={(e) => {
              const selected = smsGateways.find((g) => g.provider === e.target.value);
              setSmsConfig({
                provider: e.target.value,
                apiKey: selected?.api_key || smsConfig.apiKey,
                senderId: selected?.sender_id || smsConfig.senderId,
                status: selected?.is_enabled === false ? 'inactive' : 'active',
              });
            }}
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          >
            <option value="Greenweb">GreenwebBD Telecom SMS</option>
            <option value="BulkSMSBD">BulkSMSBD High-Speed</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">API Key / Token</label>
          <input
            type="password"
            value={smsConfig.apiKey}
            onChange={(e) => setSmsConfig({ ...smsConfig, apiKey: e.target.value })}
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
            placeholder="API Key লিখুন"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Sender ID (Masking)
          </label>
          <input
            type="text"
            value={smsConfig.senderId}
            onChange={(e) => setSmsConfig({ ...smsConfig, senderId: e.target.value })}
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            placeholder="e.g. 8801800000000 or CDHNMS"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">Gateway Status</label>
          <select
            value={smsConfig.status}
            onChange={(e) => setSmsConfig({ ...smsConfig, status: e.target.value })}
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          >
            <option value="active">Active (SMS পাঠানো হবে)</option>
            <option value="inactive">Inactive (সিমুলেশন মোড)</option>
          </select>
        </div>

        <div className="pt-4 flex justify-end">
          <button
            type="submit"
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl flex items-center gap-2 transition-colors"
          >
            <Save className="w-4 h-4" />
            API কনফিগারেশন সেভ করুন
          </button>
        </div>
      </form>
    </div>
  );
};

interface SuperAdminSecurityTabProps {
  securityConfig: {
    maintenanceMode: boolean;
    strictIpLogin: boolean;
    require2FA: boolean;
    sessionTimeout: string;
  };
  setSecurityConfig: React.Dispatch<
    React.SetStateAction<{
      maintenanceMode: boolean;
      strictIpLogin: boolean;
      require2FA: boolean;
      sessionTimeout: string;
    }>
  >;
  onSaveSecurity: (e: React.FormEvent) => void;
}

export const SuperAdminSecurityTab: React.FC<SuperAdminSecurityTabProps> = ({
  securityConfig,
  setSecurityConfig,
  onSaveSecurity,
}) => {
  return (
    <div className="max-w-2xl bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs p-6">
      <div className="mb-6 pb-6 border-b border-slate-200 dark:border-slate-700">
        <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-rose-500" />
          সিস্টেম সিকিউরিটি ও মেইনটেন্যান্স
        </h3>
        <p className="text-sm text-slate-500 mt-1">লগইন পলিসি এবং সিস্টেম এক্সেস কন্ট্রোল</p>
      </div>

      <form onSubmit={onSaveSecurity} className="space-y-5">
        <label className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 cursor-pointer">
          <div>
            <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-500" /> Maintenance Mode (মেইনটেন্যান্স মোড)
            </h4>
            <p className="text-xs text-slate-500 mt-1">চালু থাকলে সুপার অ্যাডমিন ছাড়া কেউ সিস্টেমে লগইন করতে পারবে না।</p>
          </div>
          <div className="relative">
            <input
              type="checkbox"
              checked={securityConfig.maintenanceMode}
              onChange={(e) => setSecurityConfig({ ...securityConfig, maintenanceMode: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-rose-500"></div>
          </div>
        </label>

        <label className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 cursor-pointer">
          <div>
            <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Fingerprint className="w-4 h-4 text-emerald-500" /> Two-Factor Authentication (2FA)
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              অ্যাডমিন ও টিচার লগইনের ক্ষেত্রে টু-স্টেপ ভেরিফিকেশন বাধ্যতামূলক করুন।
            </p>
          </div>
          <div className="relative">
            <input
              type="checkbox"
              checked={securityConfig.require2FA}
              onChange={(e) => setSecurityConfig({ ...securityConfig, require2FA: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-emerald-500"></div>
          </div>
        </label>

        <label className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 cursor-pointer">
          <div>
            <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Server className="w-4 h-4 text-indigo-500" /> Strict IP Whitelisting
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              শুধুমাত্র প্রতিষ্ঠানের অনুমোদিত আইপি (IP) অ্যাড্রেস থেকেই লগইন সম্ভব হবে।
            </p>
          </div>
          <div className="relative">
            <input
              type="checkbox"
              checked={securityConfig.strictIpLogin}
              onChange={(e) => setSecurityConfig({ ...securityConfig, strictIpLogin: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-500"></div>
          </div>
        </label>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
            <Clock className="w-4 h-4" /> Session Timeout (Minutes)
          </label>
          <select
            value={securityConfig.sessionTimeout}
            onChange={(e) => setSecurityConfig({ ...securityConfig, sessionTimeout: e.target.value })}
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:ring-2 focus:ring-rose-500 outline-none"
          >
            <option value="15">15 Minutes</option>
            <option value="30">30 Minutes (Standard)</option>
            <option value="60">1 Hour</option>
            <option value="120">2 Hours</option>
          </select>
        </div>

        <div className="pt-4 flex justify-end">
          <button
            type="submit"
            className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-xl flex items-center gap-2 transition-colors"
          >
            <Save className="w-4 h-4" />
            সিকিউরিটি পলিসি সেভ করুন
          </button>
        </div>
      </form>
    </div>
  );
};
