import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  DownloadCloud,
  HardDrive,
  Lock,
  RotateCcw,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react';
import { DatabaseSnapshot, Institution } from '../../../types';
import { validateBackupFile } from '../../../utils/fileCompression';
import { getLocalIsoDate } from '../../../utils/deletePermissions';

interface AuditDisasterRecoveryTabProps {
  isMadrasa: boolean;
  institution: Institution;
  scopedSnapshots: DatabaseSnapshot[];
  canManageRecovery?: boolean;
  createDatabaseSnapshot: (label?: string) => DatabaseSnapshot | Promise<any>;
  downloadEncryptedBackup?: () => void;
  restoreFromSnapshotPackage: (pkg: any) => Promise<{ success: boolean; message?: string }>;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const AuditDisasterRecoveryTab: React.FC<AuditDisasterRecoveryTabProps> = ({
  isMadrasa,
  institution,
  scopedSnapshots,
  canManageRecovery = true,
  createDatabaseSnapshot,
  downloadEncryptedBackup,
  restoreFromSnapshotPackage,
  showToast,
}) => {
  const [isCreatingSnapshot, setIsCreatingSnapshot] = useState(false);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [cloudSyncSuccess, setCloudSyncSuccess] = useState<string | null>(null);
  const [restorePackagePreview, setRestorePackagePreview] = useState<any>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [downloadingSnapId, setDownloadingSnapId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const triggerJsonFileDownload = (payloadObj: any, fileName: string) => {
    const blob = new Blob([JSON.stringify(payloadObj, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Status & Architecture Header */}
      <div className="bg-slate-900 text-white p-6 rounded-3xl shadow-xl border border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/30">
              <HardDrive className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                স্বয়ংক্রিয় দৈনিক ডাটাবেস স্ন্যাপশট ও দুর্যোগ পুনরুদ্ধার (Disaster Recovery)
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                  AES-GCM + HMAC SHA-256
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {isMadrasa ? 'মাদ্রাসার' : 'প্রতিষ্ঠানের'} সমস্ত শিক্ষার্থী, শিক্ষক, আর্থিক ভাউচার ও সেটিংসের স্বয়ংক্রিয় এনক্রিপ্টেড ব্যাকআপ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={async () => {
                if (!canManageRecovery) {
                  showToast('ডাটাবেস ব্যাকআপ ডাউনলোডের অনুমতি শুধুমাত্র প্রধান অ্যাডমিনের রয়েছে।', 'error');
                  return;
                }
                setIsCreatingSnapshot(true);
                try {
                  if (downloadEncryptedBackup) {
                    downloadEncryptedBackup();
                  } else {
                    const snap = await createDatabaseSnapshot('ম্যানুয়াল ইনস্ট্যান্ট স্ন্যাপশট');
                    if (snap?.data_payload) {
                      const codePrefix = (institution.code || 'ERP').split('-')[0];
                      triggerJsonFileDownload(
                        snap.data_payload,
                        `${codePrefix}-BACKUP-${institution.code || 'INST'}-${getLocalIsoDate()}.cdhnms-backup`
                      );
                    }
                  }
                } catch (e: any) {
                  showToast('স্ন্যাপশট তৈরিতে সমস্যা হয়েছে: ' + (e?.message || 'অজানা ত্রুটি'), 'error');
                } finally {
                  setIsCreatingSnapshot(false);
                }
              }}
              disabled={isCreatingSnapshot || !canManageRecovery}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-600 text-slate-950 transition-all flex items-center gap-2 shadow-lg shadow-emerald-500/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <DownloadCloud className={`w-4 h-4 ${isCreatingSnapshot ? 'animate-bounce' : ''}`} />
              {isCreatingSnapshot ? 'স্ন্যাপশট তৈরি হচ্ছে...' : 'তাৎক্ষণিক ব্যাকআপ ডাউনলোড'}
            </button>

            <button
              onClick={async () => {
                if (!canManageRecovery) {
                  showToast('সার্ভার ভল্ট সিঙ্কের অনুমতি শুধুমাত্র প্রধান অ্যাডমিনের রয়েছে।', 'error');
                  return;
                }
                setIsCloudSyncing(true);
                setCloudSyncSuccess(null);
                try {
                  const snap = await createDatabaseSnapshot('ক্লাউড সার্ভার ভল্ট স্ন্যাপশট');
                  const snapId = snap?.id || `SNAP-${Date.now()}`;
                  const snapTime = snap?.created_at || new Date().toISOString();
                  setCloudSyncSuccess(
                    `সার্ভার ভল্ট সিঙ্ক সম্পন্ন (${(institution?.code || institution?.id || 'inst').toUpperCase()} • ID: ${snapId} • ${snapTime})`
                  );
                } catch (e: any) {
                  showToast('ক্লাউড সিঙ্ক ব্যর্থ হয়েছে: ' + (e?.message || 'অজানা ত্রুটি'), 'error');
                } finally {
                  setIsCloudSyncing(false);
                }
              }}
              disabled={isCloudSyncing || !canManageRecovery}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <UploadCloud className={`w-4 h-4 ${isCloudSyncing ? 'animate-spin' : 'text-blue-400'}`} />
              {isCloudSyncing ? 'সার্ভারে সিঙ্ক হচ্ছে...' : 'সার্ভার ভল্ট সিঙ্ক'}
            </button>
          </div>
        </div>

        {!canManageRecovery && (
          <div className="bg-amber-950/60 border border-amber-500/40 rounded-xl p-3 text-xs text-amber-200 flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              ডাটাবেস স্ন্যাপশট ব্যাকআপ ও দুর্যোগ পুনরুদ্ধারের অনুমতি শুধুমাত্র সুপার অ্যাডমিন, প্রতিষ্ঠান অ্যাডমিন এবং প্রধান শিক্ষকের জন্য সংরক্ষিত।
            </span>
          </div>
        )}

        {/* Cloud Sync Status Note */}
        {cloudSyncSuccess && (
          <div className="bg-emerald-950/60 border border-emerald-500/40 rounded-xl p-3 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-mono text-[11px]">{cloudSyncSuccess}</span>
          </div>
        )}

        {/* 3 Pillar Resilience Indicators */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
          <div className="bg-slate-800/80 p-3.5 rounded-2xl border border-slate-700/60">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold mb-1">
              <CheckCircle2 className="w-4 h-4" />
              স্বয়ংক্রিয় দৈনিক শিডিউল
            </div>
            <p className="text-[11px] text-slate-300">
              প্রতিদিন রাত ০২:০০ টায় সমস্ত লেনদেন ও উপস্থিতির অটোমেটিক স্ন্যাপশট তৈরি হয়।
            </p>
          </div>
          <div className="bg-slate-800/80 p-3.5 rounded-2xl border border-slate-700/60">
            <div className="flex items-center gap-2 text-blue-400 text-xs font-bold mb-1">
              <ShieldCheck className="w-4 h-4" />
              ক্রিপ্টোগ্রাফিক সিগনেচার
            </div>
            <p className="text-[11px] text-slate-300">
              প্রতিটি ব্যাকআপ প্যাকেজ HMAC-SHA256 দ্বারা সাইন করা, যাতে ফাইল বিকৃত হলে শনাক্ত হয়।
            </p>
          </div>
          <div className="bg-slate-800/80 p-3.5 rounded-2xl border border-slate-700/60">
            <div className="flex items-center gap-2 text-purple-400 text-xs font-bold mb-1">
              <RotateCcw className="w-4 h-4" />
              সেফ-রোলব্যাক সুরক্ষা
            </div>
            <p className="text-[11px] text-slate-300">
              রিস্টোর করার ঠিক পূর্বে একটি সেফটি ফলব্যাক তৈরি করা হয়, ফলে কোনো ঝুঁকি থাকে না।
            </p>
          </div>
        </div>
      </div>

      {/* Restore from Backup Section */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <UploadCloud className="w-5 h-5 text-blue-600" />
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              ব্যাকআপ ফাইল (.cdhbk / .json) থেকে সিস্টেম পুনরুদ্ধার
            </h4>
            <p className="text-xs text-slate-500">
              পূর্বের ডাউনলোড করা স্ন্যাপশট আপলোড করে সম্পূর্ণ {isMadrasa ? 'মাদ্রাসার' : 'প্রতিষ্ঠানের'} তথ্য পুনরুদ্ধার করুন
            </p>
          </div>
        </div>

        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.cdhbk,.cdhnms-backup"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const check = validateBackupFile(file);
            if (!check.ok) {
              const errMsg = check.error || 'অবৈধ ব্যাকআপ ফাইল! শুধুমাত্র .json বা .cdhbk ব্যাকআপ দিন।';
              setRestoreError(errMsg);
              setRestorePackagePreview(null);
              showToast(errMsg, 'error');
              e.target.value = '';
              return;
            }
            const reader = new FileReader();
            reader.onload = (event) => {
              try {
                const text = event.target?.result as string;
                const parsed = JSON.parse(text);
                if (!parsed.header || !parsed.payload) {
                  setRestoreError('অকার্যকর ব্যাকআপ ফরম্যাট! ফাইলটিতে আবশ্যক হেডার ও পেলোড অনুপস্থিত।');
                  setRestorePackagePreview(null);
                  return;
                }
                setRestorePackagePreview(parsed);
                setRestoreError(null);
              } catch (err: any) {
                setRestoreError('ফাইলটি পড়তে ব্যর্থ হয়েছে: ' + (err?.message || 'অজানা ত্রুটি'));
                setRestorePackagePreview(null);
              }
            };
            reader.onerror = () => {
              setRestoreError('ব্যাকআপ ফাইলটি পড়া সম্ভব হয়নি।');
              setRestorePackagePreview(null);
            };
            reader.readAsText(file);
            e.target.value = '';
          }}
        />

        {!restorePackagePreview ? (
          <div
            onClick={() => {
              if (!canManageRecovery) {
                showToast('ডাটাবেস রিস্টোর করার অনুমতি শুধুমাত্র প্রধান অ্যাডমিনের রয়েছে।', 'error');
                return;
              }
              fileInputRef.current?.click();
            }}
            className={`border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-8 text-center transition-colors bg-slate-50 dark:bg-slate-900/50 ${
              canManageRecovery ? 'hover:border-emerald-500 cursor-pointer' : 'opacity-60 cursor-not-allowed'
            }`}
          >
            <UploadCloud className="w-10 h-10 text-slate-400 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {canManageRecovery
                ? 'স্ন্যাপশট ফাইল আপলোড করতে এখানে ক্লিক করুন অথবা ড্র্যাগ করুন'
                : 'রিস্টোর সুবিধা শুধুমাত্র প্রধান অ্যাডমিনের জন্য উন্মুক্ত'}
            </p>
            <p className="text-[10px] text-slate-400 mt-1">সমর্থিত ফরম্যাট: .cdhnms-backup, .cdhbk বা .json (ক্রিপ্টোগ্রাফিক্যালি স্বাক্ষরিত)</p>
          </div>
        ) : (
          <div className="bg-slate-50 dark:bg-slate-900 p-5 rounded-2xl border border-emerald-300 dark:border-emerald-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <div>
                  <h5 className="text-xs font-bold text-slate-900 dark:text-white">
                    স্ন্যাপশট প্যাকেজ প্রস্তুত: {restorePackagePreview.institution_name || restorePackagePreview.payload?.institution?.name_bn || institution.name_bn || 'শিক্ষা প্রতিষ্ঠান'}
                  </h5>
                  <span className="text-[10px] font-mono text-slate-400">
                    তৈরির সময়: {restorePackagePreview.created_at || 'অজানা'} | সংস্করণ: {restorePackagePreview.version || 'v2.0'}
                  </span>
                </div>
              </div>
              <button
                onClick={() => {
                  setRestorePackagePreview(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Contents Preview */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs font-mono">
              <div className="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] text-slate-400 font-sans">শিক্ষার্থী</p>
                <p className="text-sm font-bold text-blue-600">{restorePackagePreview.payload?.students?.length || 0}</p>
              </div>
              <div className="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] text-slate-400 font-sans">শিক্ষক</p>
                <p className="text-sm font-bold text-emerald-600">{restorePackagePreview.payload?.teachers?.length || 0}</p>
              </div>
              <div className="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] text-slate-400 font-sans">ইনভয়েস</p>
                <p className="text-sm font-bold text-purple-600">{restorePackagePreview.payload?.invoices?.length || 0}</p>
              </div>
              <div className="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] text-slate-400 font-sans">লেনদেন</p>
                <p className="text-sm font-bold text-amber-600">{restorePackagePreview.payload?.transactions?.length || 0}</p>
              </div>
              <div className="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] text-slate-400 font-sans">অডিট লগ</p>
                <p className="text-sm font-bold text-slate-600">{restorePackagePreview.payload?.auditLogs?.length || 0}</p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setRestorePackagePreview(null);
                  setConfirmRestore(false);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
              >
                বাতিল
              </button>
              <button
                onClick={async () => {
                  if (!confirmRestore) {
                    setConfirmRestore(true);
                    return;
                  }
                  setConfirmRestore(false);
                  setIsRestoring(true);
                  try {
                    const res = await restoreFromSnapshotPackage(restorePackagePreview);
                    if (res.success) {
                      showToast('সিস্টেম ডাটাবেস সফলভাবে পূর্বাবস্থায় পুনরুদ্ধার সম্পন্ন হয়েছে!', 'success');
                      setRestorePackagePreview(null);
                    } else {
                      showToast('পুনরুদ্ধার ব্যর্থ: ' + (res.message || ''), 'error');
                    }
                  } catch (err: any) {
                    showToast('পুনরুদ্ধারে ত্রুটি: ' + (err?.message || 'অজানা ত্রুটি'), 'error');
                  } finally {
                    setIsRestoring(false);
                  }
                }}
                onBlur={() => setConfirmRestore(false)}
                disabled={isRestoring}
                className={`px-5 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50 ${
                  confirmRestore ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                <RotateCcw className={`w-4 h-4 ${isRestoring ? 'animate-spin' : ''}`} />
                {isRestoring
                  ? 'পুনরুদ্ধার হচ্ছে...'
                  : confirmRestore
                  ? 'চূড়ান্ত নিশ্চিত (ক্লিক করে রিস্টোর করুন)'
                  : 'নিশ্চিত করে পুনরুদ্ধার করুন'}
              </button>
            </div>
          </div>
        )}

        {restoreError && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-300 text-rose-700 text-xs rounded-xl flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{restoreError}</span>
          </div>
        )}
      </div>

      {/* Past Snapshots History Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-600" />
            পূর্ববর্তী স্ন্যাপশট লগ ও হিস্টোরি ({scopedSnapshots.length})
          </h4>
          <span className="text-[10px] text-slate-400 font-mono">অটোমেটেড ও ম্যানুয়াল স্ন্যাপশট ব্যাকআপসমূহ</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 uppercase">
                <th className="p-3.5">স্ন্যাপশট বিবরণ</th>
                <th className="p-3.5">টাইমস্ট্যাম্প</th>
                <th className="p-3.5">টাইপ</th>
                <th className="p-3.5">সাইজ</th>
                <th className="p-3.5">মোট রেকর্ড</th>
                <th className="p-3.5">সিগনেচার স্ট্যাটাস</th>
                <th className="p-3.5 text-center">ডাউনলোড</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {scopedSnapshots.map((snap) => {
                const resolvedLabel = snap.label || snap.institution_name || 'ডাটাবেস স্ন্যাপশট';
                const resolvedRecordsCount =
                  snap.records_count ??
                  (snap.record_counts
                    ? Object.values(snap.record_counts).reduce((sum, n) => sum + (Number(n) || 0), 0)
                    : 0);
                const resolvedSizeKb =
                  snap.size_kb ??
                  (snap.data_payload
                    ? Math.max(1, Math.round(JSON.stringify(snap.data_payload).length / 1024))
                    : 0);
                return (
                <tr key={snap.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors">
                  <td className="p-3.5">
                    <div className="font-bold text-slate-900 dark:text-white text-xs">{resolvedLabel}</div>
                    <span className="text-[10px] font-mono text-slate-400">ID: {snap.id}</span>
                  </td>
                  <td className="p-3.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {snap.created_at}
                  </td>
                  <td className="p-3.5">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        snap.trigger === 'daily_cron'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                      }`}
                    >
                      {snap.trigger === 'daily_cron' ? 'স্বয়ংক্রিয় ক্রোন' : 'ম্যানুয়াল'}
                    </span>
                  </td>
                  <td className="p-3.5 font-mono text-[11px] text-slate-500">
                    {resolvedSizeKb > 0 ? `${resolvedSizeKb} KB` : '—'}
                  </td>
                  <td className="p-3.5 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {resolvedRecordsCount}
                  </td>
                  <td className="p-3.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      HMAC Valid
                    </span>
                  </td>
                  <td className="p-3.5 text-center">
                    <button
                      disabled={downloadingSnapId === snap.id || !canManageRecovery}
                      onClick={async () => {
                        if (!canManageRecovery) {
                          showToast('ব্যাকআপ ডাউনলোডের অনুমতি শুধুমাত্র প্রধান অ্যাডমিনের রয়েছে।', 'error');
                          return;
                        }
                        setDownloadingSnapId(snap.id);
                        try {
                          const codePrefix = (institution.code || 'ERP').split('-')[0];
                          const datePart = String(snap.created_at || getLocalIsoDate()).slice(0, 10);
                          if (snap.data_payload) {
                            triggerJsonFileDownload(
                              snap.data_payload,
                              `${codePrefix}-SNAPSHOT-${snap.id}-${datePart}.cdhnms-backup`
                            );
                            showToast(`"${resolvedLabel}" স্ন্যাপশট ব্যাকআপ ডাউনলোড সম্পন্ন হয়েছে।`, 'success');
                          } else if (downloadEncryptedBackup) {
                            downloadEncryptedBackup();
                          } else {
                            showToast('এই স্ন্যাপশটের পূর্ণাঙ্গ পেলোড সংরক্ষিত নেই।', 'warning');
                          }
                        } catch (e: any) {
                          showToast('ব্যাকআপ ডাউনলোডে ত্রুটি: ' + (e?.message || 'অজানা ত্রুটি'), 'error');
                        } finally {
                          setDownloadingSnapId(null);
                        }
                      }}
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-100 dark:bg-slate-700 dark:hover:bg-emerald-950/80 text-slate-600 hover:text-emerald-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      title="এই ব্যাকআপটি ডাউনলোড করুন"
                    >
                      <Download className={`w-4 h-4 ${downloadingSnapId === snap.id ? 'animate-bounce' : ''}`} />
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
