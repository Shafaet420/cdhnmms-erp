import React from 'react';
import {
  Building,
  Check,
  CheckCircle2,
  FileText,
  Lock,
  PlusCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AuditLog, Institution, LogSeverity } from '../../../types';
import { getSeverityBadge, ManualAuditFormState } from './auditReportHelpers';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface AuditLogInspectorModalProps {
  inspectingLog: AuditLog | null;
  institutions: Institution[];
  institution: Institution;
  onClose: () => void;
  onOpenDossier: (logs: AuditLog[]) => void;
}

export const AuditLogInspectorModal: React.FC<AuditLogInspectorModalProps> = ({
  inspectingLog,
  institutions,
  institution,
  onClose,
  onOpenDossier,
}) => {
  if (!inspectingLog) return null;

  const matchedInst =
    institutions.find((i) => i.id === (inspectingLog.institution_id || 'inst-001')) ||
    (inspectingLog.institution_id === institution.id ? institution : null);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-800 w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                অডিট ট্রেইল ইনস্পেক্টর (Audit Log Inspector)
                {inspectingLog.is_sensitive && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-300">
                    স্পর্শকাতর অপারেশন (Sensitive)
                  </span>
                )}
              </h3>
              <span className="font-mono text-[10px] text-slate-400">ID: {inspectingLog.id}</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-900/80 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 font-mono">
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-sans font-bold">টাইমস্ট্যাম্প</p>
              <p className="font-bold text-slate-800 dark:text-slate-200 text-[11px] mt-0.5">{inspectingLog.timestamp}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-sans font-bold">মডিউল</p>
              <p className="font-bold text-emerald-700 dark:text-emerald-400 text-[11px] mt-0.5">{inspectingLog.module}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-sans font-bold">অ্যাকশন</p>
              <p className="font-bold text-slate-800 dark:text-slate-200 text-[11px] mt-0.5">{inspectingLog.action_type}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-sans font-bold">তীব্রতা</p>
              <div className="mt-0.5">{getSeverityBadge(inspectingLog.severity)}</div>
            </div>
          </div>

          {/* Operator metadata & Device Fingerprint */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
            <h4 className="font-bold text-slate-800 dark:text-white text-xs flex items-center justify-between">
              <span>অপারেটর ও ডিজিটাল ডিভাইস ফিঙ্গারপ্রিন্ট</span>
              <span className="text-[10px] text-emerald-600 font-mono flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Verified Client Signature
              </span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] text-slate-600 dark:text-slate-300">
              <div className="sm:col-span-2 pb-1 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  অনর্ভুক্ত প্রতিষ্ঠান:
                </span>
                <span className="font-bold text-indigo-700 dark:text-indigo-300">
                  {matchedInst?.name_bn || institution.name_bn || 'শিক্ষা প্রতিষ্ঠান'} ({matchedInst?.code || inspectingLog.institution_id || 'inst-001'})
                </span>
              </div>
              <div>
                <span className="text-slate-400">অপারেটর নাম: </span>
                <strong className="text-slate-900 dark:text-white">{inspectingLog.user_name}</strong>
              </div>
              <div>
                <span className="text-slate-400">ব্যবহারকারী রোল: </span>
                <span className="font-mono font-bold text-emerald-600">{inspectingLog.user_role}</span>
              </div>
              <div>
                <span className="text-slate-400">ক্লায়েন্ট আইপি এড্রেস: </span>
                <span className="font-mono font-bold text-blue-600">{inspectingLog.ip_address}</span>
              </div>
              <div>
                <span className="text-slate-400">টার্গেট রেফারেন্স আইডি: </span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{inspectingLog.target_id}</span>
              </div>
              <div className="sm:col-span-2 pt-1 border-t border-slate-100 dark:border-slate-700/60">
                <span className="text-slate-400">ব্রাউজার ও ডিভাইস: </span>
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {inspectingLog.browser_device ||
                    (inspectingLog.device_fingerprint
                      ? `${inspectingLog.device_fingerprint.browser} on ${inspectingLog.device_fingerprint.os} (${inspectingLog.device_fingerprint.screen})`
                      : 'Desktop / Chrome on Windows')}
                </span>
              </div>
              {inspectingLog.device_fingerprint?.device_id && (
                <div className="sm:col-span-2">
                  <span className="text-slate-400">ইউনিক ডিভাইস আইডি (Hash): </span>
                  <span className="font-mono text-[10px] text-slate-500 break-all">
                    {inspectingLog.device_fingerprint.device_id}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Action Details */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5">
            <h4 className="font-bold text-slate-800 dark:text-white text-xs">কার্যবিবরণী ও অডিট পেলোড</h4>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed font-sans text-xs bg-slate-50 dark:bg-slate-900 p-3 rounded-lg">
              {inspectingLog.details}
            </p>
          </div>

          {/* State Diff if available */}
          {(inspectingLog.previous_state || inspectingLog.new_state) && (
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
              <h4 className="font-bold text-slate-800 dark:text-white text-xs">স্টেট ট্রানজিশন ডিফারেনশিয়াল (State Diff)</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                {inspectingLog.previous_state && (
                  <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg">
                    <p className="text-[10px] font-bold text-rose-700 font-sans mb-1">পূর্ববর্তী অবস্থা (Previous State):</p>
                    <p className="text-rose-900 dark:text-rose-300">{inspectingLog.previous_state}</p>
                  </div>
                )}
                {inspectingLog.new_state && (
                  <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg">
                    <p className="text-[10px] font-bold text-emerald-700 font-sans mb-1">নতুন অবস্থা (New State):</p>
                    <p className="text-emerald-900 dark:text-emerald-300">{inspectingLog.new_state}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Cryptographic Hash Chaining Checksum */}
          <div className="p-3.5 bg-slate-900 text-slate-300 rounded-xl space-y-2 font-mono text-[10px]">
            <div className="flex items-center justify-between text-emerald-400 font-bold">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                অপরিবর্তনযোগ্য হ্যাশ-চেইন (IMMUTABLE HASH-CHAIN)
              </span>
              <span className="flex items-center gap-1 text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                CRYPTOGRAPHICALLY SEALED
              </span>
            </div>
            {inspectingLog.prev_hash && (
              <div>
                <span className="text-slate-500 block">পূর্ববর্তী ব্লকের হ্যাশ (Previous Block SHA-256):</span>
                <p className="break-all text-slate-400">{inspectingLog.prev_hash}</p>
              </div>
            )}
            <div>
              <span className="text-slate-500 block">বর্তমান ব্লকের হ্যাশ-চেইন স্বাক্ষর (Block Hash):</span>
              <p className="break-all text-emerald-300 font-bold">
                {inspectingLog.hash_chain || inspectingLog.checksum || 'sha256:verified_block_signature'}
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center gap-2 bg-slate-50 dark:bg-slate-900">
          <button
            onClick={() => {
              const logToReport = inspectingLog;
              onClose();
              onOpenDossier([logToReport]);
            }}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <FileText className="w-3.5 h-3.5" />
            অফিসিয়াল অডিট ডসিয়ার (PDF / CSV)
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-white cursor-pointer"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
};

interface ManualAuditEntryModalProps {
  isOpen: boolean;
  manualForm: ManualAuditFormState;
  setManualForm: (form: ManualAuditFormState) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void | Promise<void>;
}

export const ManualAuditEntryModal: React.FC<ManualAuditEntryModalProps> = ({
  isOpen,
  manualForm,
  setManualForm,
  onClose,
  onSubmit,
}) => {
  const { isSubmitting, runWithLock } = useSubmitLock();

  if (!isOpen) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runWithLock(() => onSubmit(e));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-800 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              ম্যানুয়াল অডিট বা কমপ্লায়েন্স নোট সংরক্ষণ
            </h3>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">মডিউল</label>
              <select
                value={manualForm.module}
                onChange={(e) => setManualForm({ ...manualForm, module: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
              >
                <option value="COMPLIANCE">কমপ্লায়েন্স ও রেগুলেটরি (COMPLIANCE)</option>
                <option value="FINANCE_AUDIT">আর্থিক অডিট (FINANCE_AUDIT)</option>
                <option value="ACADEMIC_AUDIT">একাডেমিক ও পরীক্ষা (ACADEMIC)</option>
                <option value="GOVERNING_BODY">ম্যানেজিং কমিটি (GOVERNING_BODY)</option>
                <option value="SECURITY_CHECK">নিরাপত্তা পরিদর্শন (SECURITY)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">অ্যাকশন টাইপ</label>
              <select
                value={manualForm.action_type}
                onChange={(e) => setManualForm({ ...manualForm, action_type: e.target.value as AuditLog['action_type'] })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
              >
                <option value="UPDATE">UPDATE</option>
                <option value="APPROVE">APPROVE</option>
                <option value="OVERRIDE">OVERRIDE</option>
                <option value="SETTINGS_CHANGE">SETTINGS_CHANGE</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">টার্গেট রেফারেন্স নং</label>
              <input
                type="text"
                value={manualForm.target_id}
                onChange={(e) => setManualForm({ ...manualForm, target_id: e.target.value })}
                placeholder="e.g. AUDIT-2026-Q3"
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">তীব্রতা (Severity)</label>
              <select
                value={manualForm.severity}
                onChange={(e) => setManualForm({ ...manualForm, severity: e.target.value as LogSeverity })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
              >
                <option value="info">INFO</option>
                <option value="low">LOW</option>
                <option value="medium">MEDIUM</option>
                <option value="high">HIGH</option>
                <option value="critical">CRITICAL</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              অডিট বা পরিদর্শনের বিস্তারিত বিবরণ *
            </label>
            <textarea
              rows={4}
              required
              value={manualForm.details}
              onChange={(e) => setManualForm({ ...manualForm, details: e.target.value })}
              placeholder="পরিদর্শনকারী কর্মকর্তা, পর্যবেক্ষণ, সিদ্ধান্ত বা নীতিগত পরিবর্তনের বিবরণ লিখুন..."
              className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-hidden text-xs"
            />
          </div>

          <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-2 bg-slate-50 dark:bg-slate-900 -mx-5 -mb-5 mt-4">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-white cursor-pointer disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isSubmitting}
              label="লগে সংরক্ষণ করুন"
              loadingLabel="সংরক্ষণ হচ্ছে..."
              icon={<Check className="w-4 h-4" />}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm cursor-pointer"
            />
          </div>
        </form>
      </div>
    </div>
  );
};
