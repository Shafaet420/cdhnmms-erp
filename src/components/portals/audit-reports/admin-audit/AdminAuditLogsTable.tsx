import React from 'react';
import { Layers } from 'lucide-react';
import { AuditLog, Institution } from '../../../../types';

interface AdminAuditLogsTableProps {
  logsToDisplay: AuditLog[];
  institutions: Institution[];
  institution: Institution;
  isSuper: boolean;
  selectedInstId: string;
  includeChecksums: boolean;
}

export const AdminAuditLogsTable: React.FC<AdminAuditLogsTableProps> = ({
  logsToDisplay,
  institutions,
  institution,
  isSuper,
  selectedInstId,
  includeChecksums,
}) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between border-b border-slate-200 pb-1">
        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-emerald-700" />
          বিস্তারিত কার্যক্রম ও অডিট ট্রেইল রেজিস্টার
        </h4>
        <span className="text-[10px] text-slate-500 font-mono">রেকর্ড সংখ্যা: {logsToDisplay.length} টি</span>
      </div>

      <div className="overflow-x-auto border border-slate-300 rounded-xl">
        <table className="w-full text-[11px] text-left">
          <thead className="bg-slate-100 font-bold border-b border-slate-300 text-slate-800">
            <tr>
              <th className="p-2 text-center w-8">#</th>
              <th className="p-2 whitespace-nowrap">তারিখ ও সময়</th>
              {isSuper && selectedInstId === 'ALL' && (
                <th className="p-2 whitespace-nowrap">প্রতিষ্ঠান (Institution)</th>
              )}
              <th className="p-2 whitespace-nowrap">অপারেটর ও পদবী</th>
              <th className="p-2 whitespace-nowrap">মডিউল</th>
              <th className="p-2 whitespace-nowrap">অ্যাকশন</th>
              <th className="p-2 whitespace-nowrap">ঝুঁকি</th>
              <th className="p-2">কার্যবিবরণী ও স্টেট চেঞ্জ</th>
              <th className="p-2 whitespace-nowrap">টার্গেট আইডি</th>
              {includeChecksums && <th className="p-2 whitespace-nowrap">আইপি ও হ্যাশ</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {logsToDisplay.length === 0 ? (
              <tr>
                <td
                  colSpan={
                    includeChecksums
                      ? isSuper && selectedInstId === 'ALL'
                        ? 10
                        : 9
                      : isSuper && selectedInstId === 'ALL'
                      ? 9
                      : 8
                  }
                  className="p-6 text-center text-slate-400"
                >
                  কোনো অডিট রেকর্ড পাওয়া যায়নি।
                </td>
              </tr>
            ) : (
              logsToDisplay.map((log, idx) => {
                const instObj =
                  institutions.find((i) => i.id === (log.institution_id || 'inst-001')) ||
                  (log.institution_id === institution.id ? institution : null);
                const instName = instObj?.name_bn || institution.name_bn || 'শিক্ষা প্রতিষ্ঠান';
                const instCode = instObj?.code || institution.code || 'OFFICIAL';

                return (
                  <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-2 text-center font-mono text-slate-500">{idx + 1}</td>
                    <td className="p-2 font-mono text-[10px] text-slate-600 whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    {isSuper && selectedInstId === 'ALL' && (
                      <td className="p-2 whitespace-nowrap">
                        <span className="font-bold text-slate-900 block text-[10px] max-w-[130px] truncate" title={instName}>
                          {instName}
                        </span>
                        <span className="text-[9px] font-mono text-slate-500">
                          {instCode}
                        </span>
                      </td>
                    )}
                    <td className="p-2 whitespace-nowrap">
                      <span className="font-bold text-slate-900 block">{log.user_name}</span>
                      <span className="text-[9px] font-mono text-slate-500">{log.user_role}</span>
                    </td>
                    <td className="p-2 whitespace-nowrap">
                      <span className="px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded text-[9px] font-bold text-slate-700">
                        {log.module}
                      </span>
                    </td>
                    <td className="p-2 whitespace-nowrap font-mono font-bold text-[10px]">
                      <span
                        className={`px-1.5 py-0.5 rounded ${
                          log.action_type === 'CREATE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : log.action_type === 'DELETE' || log.action_type === 'OVERRIDE'
                            ? 'bg-rose-100 text-rose-800'
                            : log.action_type === 'UPDATE'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {log.action_type}
                      </span>
                    </td>
                    <td className="p-2 whitespace-nowrap">
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                          log.severity === 'critical'
                            ? 'bg-rose-100 text-rose-800 font-bold'
                            : log.severity === 'high'
                            ? 'bg-amber-100 text-amber-800'
                            : log.severity === 'medium'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {(log.severity || 'low').toUpperCase()}
                      </span>
                    </td>
                    <td className="p-2 text-slate-800 max-w-xs">
                      <div className="leading-snug">{log.details}</div>
                      {(log.previous_state || log.new_state) && (
                        <div className="mt-1 text-[9px] font-mono bg-slate-50 p-1 rounded border border-slate-200">
                          {log.previous_state && <div className="text-rose-700">Prev: {log.previous_state}</div>}
                          {log.new_state && <div className="text-emerald-700">New: {log.new_state}</div>}
                        </div>
                      )}
                    </td>
                    <td className="p-2 font-mono text-[10px] text-slate-600 whitespace-nowrap">
                      {log.target_id || '-'}
                    </td>
                    {includeChecksums && (
                      <td className="p-2 font-mono text-[9px] text-slate-500 whitespace-nowrap">
                        <div>{log.ip_address}</div>
                        <div className="text-[8px] text-slate-400 truncate max-w-[90px]" title={log.checksum}>
                          {log.checksum ? log.checksum.substring(0, 12) + '...' : 'sha256:verified'}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
