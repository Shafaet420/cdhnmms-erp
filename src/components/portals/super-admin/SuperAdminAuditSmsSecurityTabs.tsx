import React from 'react';
import {
  AlertTriangle,
  Archive,
  Clock,
  Fingerprint,
  List,
  RefreshCw,
  Save,
  Search,
  Server,
  ShieldCheck,
  User,
} from 'lucide-react';

export interface SecurityFormState {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  strictIpLogin: boolean;
  allowedIpsText: string;
  require2FA: boolean;
  sessionTimeout: string;
}

interface SuperAdminAuditTabProps {
  auditLogs: any[];
  filteredAuditLogs: any[];
  institutions: any[];
  auditInstFilter: string;
  setAuditInstFilter: (val: string) => void;
  auditSearch: string;
  setAuditSearch: (val: string) => void;
  loadingGlobalLogs?: boolean;
  onRefreshGlobalLogs?: () => void;
  onRequestArchiveLogs: () => void;
}

export const SuperAdminAuditTab: React.FC<SuperAdminAuditTabProps> = ({
  auditLogs,
  filteredAuditLogs,
  institutions,
  auditInstFilter,
  setAuditInstFilter,
  auditSearch,
  setAuditSearch,
  loadingGlobalLogs = false,
  onRefreshGlobalLogs,
  onRequestArchiveLogs,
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
            সার্ভার-যাচাইকৃত গ্লোবাল ও প্রতিষ্ঠানভিত্তিক সম্পূর্ণ অডিট ট্রেল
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

          {onRefreshGlobalLogs && (
            <button
              type="button"
              onClick={onRefreshGlobalLogs}
              disabled={loadingGlobalLogs}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingGlobalLogs ? 'animate-spin' : ''}`} />
              রিফ্রেশ
            </button>
          )}

          <button
            type="button"
            onClick={onRequestArchiveLogs}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 border-rose-200/80 dark:border-rose-800/60 transition-colors cursor-pointer shrink-0"
          >
            <Archive className="w-3.5 h-3.5" />
            আর্কাইভ ও ক্লিয়ার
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
              const inst = institutions.find((i) => i.id === (log?.institution_id || 'inst-001'));
              const ts = log?.timestamp ? new Date(log.timestamp) : null;
              const isValidDate = Boolean(ts && !Number.isNaN(ts.getTime()));
              const actionType = String(log?.action_type || 'UPDATE');
              const isServerLog = log?.source === 'server';

              return (
                <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-sm">
                  <td className="p-4">
                    <div className="flex flex-col">
                      <span className="font-medium text-slate-900 dark:text-slate-200">
                        {isValidDate ? ts!.toLocaleDateString('en-GB') : '—'}
                      </span>
                      <span className="text-[11px] text-slate-500 font-mono">
                        {isValidDate
                          ? ts!.toLocaleTimeString('en-US', {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })
                          : ''}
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
                        {inst?.name_bn || log?.institution_id || 'মূল প্রতিষ্ঠান'}
                      </span>
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`font-mono text-xs font-bold uppercase px-2 py-0.5 rounded-md ${
                          actionType === 'CREATE'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                            : actionType === 'UPDATE'
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400'
                            : actionType === 'DELETE'
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                            : actionType === 'LOGIN'
                            ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-400'
                            : actionType === 'OVERRIDE'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {actionType}
                      </span>
                      {isServerLog && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                          সার্ভার
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300">
                        <User className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <span className="block font-medium text-slate-800 dark:text-slate-200 text-xs">
                          {log?.user_name || 'System'}
                        </span>
                        <span className="block text-[10px] text-slate-500 capitalize">
                          {String(log?.user_role || 'system').replace(/_/g, ' ')}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 font-mono text-xs text-slate-600 dark:text-slate-400">{log?.module || 'SYSTEM'}</td>
                  <td className="p-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed max-w-md">
                    {log?.details || '—'}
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

interface SuperAdminSecurityTabProps {
  activeInstitutionName?: string;
  securityConfig: SecurityFormState;
  setSecurityConfig: React.Dispatch<React.SetStateAction<SecurityFormState>>;
  isSavingSecurity?: boolean;
  onSaveSecurity: (e: React.FormEvent) => void;
}

export const SuperAdminSecurityTab: React.FC<SuperAdminSecurityTabProps> = ({
  activeInstitutionName,
  securityConfig,
  setSecurityConfig,
  isSavingSecurity = false,
  onSaveSecurity,
}) => {
  return (
    <div className="max-w-2xl bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs p-6">
      <div className="mb-6 pb-5 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-rose-500" />
            সিস্টেম সিকিউরিটি ও মেইনটেন্যান্স
          </h3>
          <p className="text-sm text-slate-500 mt-1">সার্ভার-এনফোর্সড লগইন পলিসি এবং সিস্টেম এক্সেস কন্ট্রোল</p>
        </div>
        {activeInstitutionName && (
          <span className="px-3 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300 shrink-0">
            প্রতিষ্ঠান: {activeInstitutionName}
          </span>
        )}
      </div>

      <div className="mb-5 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-300">
        <strong>সুপার অ্যাডমিন সুরক্ষা:</strong> মেইনটেন্যান্স মোড বা আইপি হোয়াইটলিস্ট চালু থাকলেও সুপার অ্যাডমিন অ্যাকাউন্ট সর্বদা বাইপাস সুবিধা পাবে—ফলে রুট অ্যাক্সেস কখনো লকআউট হবে না।
      </div>

      <form onSubmit={onSaveSecurity} className="space-y-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 overflow-hidden">
          <label className="flex items-center justify-between p-4 cursor-pointer">
            <div>
              <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-500" /> Maintenance Mode (মেইনটেন্যান্স মোড)
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                চালু থাকলে সুপার অ্যাডমিন ছাড়া এই প্রতিষ্ঠানের অন্য কোনো ইউজার লগইন বা API ব্যবহার করতে পারবে না।
              </p>
            </div>
            <div className="relative shrink-0 ml-3">
              <input
                type="checkbox"
                checked={securityConfig.maintenanceMode}
                onChange={(e) => setSecurityConfig({ ...securityConfig, maintenanceMode: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-rose-500"></div>
            </div>
          </label>

          {securityConfig.maintenanceMode && (
            <div className="px-4 pb-4 pt-1 border-t border-slate-200/70 dark:border-slate-800">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                মেইনটেন্যান্স নোটিশ মেসেজ
              </label>
              <input
                type="text"
                maxLength={240}
                value={securityConfig.maintenanceMessage}
                onChange={(e) => setSecurityConfig({ ...securityConfig, maintenanceMessage: e.target.value })}
                placeholder="সিস্টেম রক্ষণাবেক্ষণের কাজ চলছে। অনুগ্রহ করে কিছুক্ষণ পর পুনরায় চেষ্টা করুন।"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs focus:ring-2 focus:ring-rose-500 outline-none"
              />
            </div>
          )}
        </div>

        <label className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 cursor-pointer">
          <div>
            <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Fingerprint className="w-4 h-4 text-emerald-500" /> Two-Factor Authentication (2FA)
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              অ্যাডমিন ও টিচার লগইনের ক্ষেত্রে টু-স্টেপ ভেরিফিকেশন পলিসি সক্রিয় রাখুন।
            </p>
          </div>
          <div className="relative shrink-0 ml-3">
            <input
              type="checkbox"
              checked={securityConfig.require2FA}
              onChange={(e) => setSecurityConfig({ ...securityConfig, require2FA: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-emerald-500"></div>
          </div>
        </label>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 overflow-hidden">
          <label className="flex items-center justify-between p-4 cursor-pointer">
            <div>
              <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Server className="w-4 h-4 text-indigo-500" /> Strict IP Whitelisting
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                শুধুমাত্র অনুমোদিত আইপি (IP) অ্যাড্রেস বা CIDR রেঞ্জ থেকেই নন-সুপার অ্যাডমিন লগইন সম্ভব হবে।
              </p>
            </div>
            <div className="relative shrink-0 ml-3">
              <input
                type="checkbox"
                checked={securityConfig.strictIpLogin}
                onChange={(e) => setSecurityConfig({ ...securityConfig, strictIpLogin: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-500"></div>
            </div>
          </label>

          {securityConfig.strictIpLogin && (
            <div className="px-4 pb-4 pt-1 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                অনুমোদিত IP / CIDR তালিকা (কমা বা নতুন লাইন দিয়ে আলাদা করুন)
              </label>
              <textarea
                rows={3}
                value={securityConfig.allowedIpsText}
                onChange={(e) => setSecurityConfig({ ...securityConfig, allowedIpsText: e.target.value })}
                placeholder={'103.45.12.8\n192.168.1.0/24'}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none"
              />
              <p className="text-[11px] text-slate-500">
                সর্বোচ্চ ৫০টি IPv4, IPv6 বা IPv4 CIDR (যেমন 203.0.113.0/24) এন্ট্রি যুক্ত করা যাবে।
              </p>
            </div>
          )}
        </div>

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
            disabled={isSavingSecurity}
            className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-xl flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isSavingSecurity ? 'সংরক্ষণ হচ্ছে...' : 'সিকিউরিটি পলিসি সেভ করুন'}
          </button>
        </div>
      </form>
    </div>
  );
};
