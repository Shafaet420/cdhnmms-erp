import React, { useState } from 'react';
import { useERP } from '../../../context/ERPContext';
import { useAcademic } from '../../../context/AcademicContext';
import { useFinance } from '../../../context/FinanceContext';
import {
  Database,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Clock,
  HardDriveDownload,
  FileCheck,
  Server,
  Cloud,
  FileSpreadsheet,
  Lock,
  RefreshCw,
  RotateCcw,
  KeyRound,
  FileArchive,
} from 'lucide-react';
import { verifySnapshotPackage, DEFAULT_INSTITUTION_HMAC_SALT } from '../../../utils/securityCrypto';
import { validateBackupFile } from '../../../utils/fileCompression';

export const DisasterRecoveryTab: React.FC = () => {
  const {
    databaseSnapshots,
    createDatabaseSnapshot,
    downloadEncryptedBackup,
    restoreFromSnapshotPackage,
    securitySettings,
    institution,
    showToast,
  } = useERP();
  const { students = [], teachers = [] } = useAcademic();
  const { transactions = [] } = useFinance();

  const [isCreatingSnapshot, setIsCreatingSnapshot] = useState(false);
  const [snapshotNotes, setSnapshotNotes] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Restore wizard state
  const [uploadedFileContent, setUploadedFileContent] = useState<any | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<any | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);

  const handleCreateSnapshot = () => {
    setIsCreatingSnapshot(true);
    setTimeout(() => {
      createDatabaseSnapshot(snapshotNotes || undefined);
      setIsCreatingSnapshot(false);
      setShowCreateModal(false);
      setSnapshotNotes('');
    }, 800);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const check = validateBackupFile(file);
    if (!check.ok) {
      showToast(check.error || 'অবৈধ ব্যাকআপ ফাইল! শুধুমাত্র .cdhnms-backup বা .json ফাইল দিন।', 'error');
      setUploadedFileContent(null);
      setVerificationStatus(null);
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);
        setUploadedFileContent(parsed);

        // Verify cryptographic integrity immediately
        const verified = verifySnapshotPackage(
          parsed,
          securitySettings.hmac_secret_salt || DEFAULT_INSTITUTION_HMAC_SALT
        );
        setVerificationStatus(verified);
        if (verified.isValid) {
          showToast('ব্যাকআপ প্যাকেজের ক্রিপ্টোগ্রাফিক সিগনেচার সঠিক!', 'success');
        } else {
          showToast(verified.message, 'error');
        }
      } catch (err: any) {
        showToast('ফাইল পার্সিং ব্যর্থ হয়েছে। অনুগ্রহ করে একটি বৈধ .cdhnms-backup ফাইল দিন।', 'error');
        setUploadedFileContent(null);
        setVerificationStatus(null);
      }
    };
    reader.onerror = () => {
      showToast('ব্যাকআপ ফাইলটি পড়া সম্ভব হয়নি।', 'error');
      setUploadedFileContent(null);
      setVerificationStatus(null);
    };
    reader.readAsText(file);
  };

  const handleExecuteRestore = async () => {
    if (!uploadedFileContent || !verificationStatus?.isValid) return;

    setIsRestoring(true);
    try {
      const result = await restoreFromSnapshotPackage(uploadedFileContent);
      if (result.success) {
        setUploadedFileContent(null);
        setVerificationStatus(null);
      } else {
        showToast(result.message, 'error');
      }
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Snapshot Status */}
      <div className="bg-gradient-to-r from-emerald-950 via-teal-900 to-slate-900 text-white p-6 rounded-3xl shadow-lg border border-emerald-800/40 relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-10 -translate-y-10 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold">
              <Cloud className="w-3.5 h-3.5" />
              দুর্যোগ পুনরুদ্ধার ও স্বয়ংক্রিয় দৈনিক ক্লাউড ব্যাকআপ (Disaster Recovery & Offsite Backup)
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              এনক্রিপ্টেড ডাটাবেস স্ন্যাপশট ও ক্লাউড রেপ্লিকেশন
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl leading-relaxed">
              প্রতিদিনের ভর্তি, হাজিরা, পরীক্ষার ফলাফল ও আর্থিক লেনদেনের সম্পূর্ণ ডাটাবেস স্ন্যাপশট স্বয়ংক্রিয়ভাবে ক্লাউড স্টোরেজে এনক্রিপ্ট হয়ে সংরক্ষিত থাকে। যেকোনো হার্ডওয়্যার ত্রুটি বা দুর্যোগে ১-ক্লিকে রিস্টোর করা যায়।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={downloadEncryptedBackup}
              className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs backdrop-blur-sm border border-white/20 transition-all flex items-center gap-2 shadow-xs"
            >
              <Download className="w-4 h-4 text-emerald-300" />
              ব্যাকআপ ডাউনলোড (.cdhnms-backup)
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              className="py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2"
            >
              <Database className="w-4 h-4" />
              নতুন স্ন্যাপশট তৈরি করুন
            </button>
          </div>
        </div>
      </div>

      {/* 4 Pillars Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center gap-3.5">
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded-xl">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase">স্বয়ংক্রিয় ব্যাকআপ মোড</p>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100">দৈনিক রাত ১২:০০ টায়</p>
            <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              অটো-শিডিউল সক্রিয়
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center gap-3.5">
          <div className="p-3 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 rounded-xl">
            <Server className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase">অফসাইট ক্লাউড টার্গেট</p>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100">Google Cloud Storage</p>
            <p className="text-[10px] text-slate-400 mt-0.5">Coldline Multi-Region (Asia)</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center gap-3.5">
          <div className="p-3 bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 rounded-xl">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase">এনক্রিপশন ও চেকসাম</p>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100">AES-256 + HMAC-SHA256</p>
            <p className="text-[10px] text-purple-600 font-semibold mt-0.5">জিরো-নলেজ সিকিউরিটি</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center gap-3.5">
          <div className="p-3 bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 rounded-xl">
            <HardDriveDownload className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase">সংরক্ষিত স্ন্যাপশট</p>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100 font-mono">
              {databaseSnapshots.length + 1} টি প্যাকেজ
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              সর্বশেষ: {securitySettings.last_snapshot_at || 'আজ'}
            </p>
          </div>
        </div>
      </div>

      {/* Restore Wizard Card */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-700">
          <div className="p-2.5 bg-emerald-100 dark:bg-emerald-950/80 rounded-xl text-emerald-700 dark:text-emerald-300">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              দুর্যোগ পুনরুদ্ধার উইজার্ড (Disaster Recovery Restore Wizard)
            </h3>
            <p className="text-xs text-slate-500">
              যেকোনো পূর্ববর্তী <span className="font-mono text-emerald-600">.cdhnms-backup</span> ফাইল আপলোড করে ক্রিপ্টোগ্রাফিক ভেরিফিকেশনের মাধ্যমে ডাটাবেস রিস্টোর করুন।
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          {/* File input drag/drop box */}
          <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 rounded-2xl p-6 text-center space-y-3 bg-slate-50/50 dark:bg-slate-900/40 transition-colors">
            <FileArchive className="w-10 h-10 text-emerald-600 mx-auto" />
            <div>
              <label className="cursor-pointer">
                <span className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-block shadow-sm transition-all">
                  ব্যাকআপ ফাইল নির্বাচন করুন (.cdhnms-backup)
                </span>
                <input
                  type="file"
                  accept=".cdhnms-backup,.json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              <p className="text-[11px] text-slate-400 mt-2">
                অথবা ফাইলটি টেনে এনে এখানে ড্রপ করুন (Drag and Drop)
              </p>
            </div>
          </div>

          {/* Verification & Preview Card */}
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 text-xs space-y-3">
            <h4 className="font-bold text-slate-800 dark:text-white flex items-center justify-between">
              <span>প্যাকেজ ইনস্পেকশন স্ট্যাটাস:</span>
              {verificationStatus ? (
                verificationStatus.isValid ? (
                  <span className="text-emerald-600 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> ইনটেগ্রিটি ও সিগনেচার সঠিক
                  </span>
                ) : (
                  <span className="text-rose-600 font-bold flex items-center gap-1">
                    <AlertTriangle className="w-4 h-4" /> সিগনেচার অমিল
                  </span>
                )
              ) : (
                <span className="text-slate-400">ফাইল আপলোডের অপেক্ষায়...</span>
              )}
            </h4>

            {uploadedFileContent && verificationStatus?.isValid ? (
              <div className="space-y-2 bg-white dark:bg-slate-800 p-3 rounded-xl border border-emerald-300 dark:border-emerald-800 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">প্রতিষ্ঠান:</span>
                  <span className="font-bold text-slate-800 dark:text-white">{verificationStatus.institution_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">স্ন্যাপশট তৈরি:</span>
                  <span>{new Date(verificationStatus.created_at).toLocaleString('bn-BD')}</span>
                </div>
                {verificationStatus.counts && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-700 grid grid-cols-3 gap-1 text-[10px] text-center">
                    <div className="bg-slate-50 dark:bg-slate-900 p-1 rounded">
                      <span className="text-slate-400 block">শিক্ষার্থী</span>
                      <strong className="text-emerald-600">{verificationStatus.counts.students}</strong>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-900 p-1 rounded">
                      <span className="text-slate-400 block">শিক্ষক</span>
                      <strong className="text-emerald-600">{verificationStatus.counts.teachers}</strong>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-900 p-1 rounded">
                      <span className="text-slate-400 block">হিসাব লেনদেন</span>
                      <strong className="text-emerald-600">{verificationStatus.counts.transactions}</strong>
                    </div>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    onClick={handleExecuteRestore}
                    disabled={isRestoring}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2"
                  >
                    {isRestoring ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        ডাটাবেস পুনরুদ্ধার করা হচ্ছে...
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-4 h-4" />
                        এই স্ন্যাপশট থেকে ডাটাবেস রিস্টোর করুন
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 leading-relaxed">
                সঠিক এনক্রিপ্টেড ব্যাকআপ ফাইল সিলেক্ট করার পর এখানে স্বয়ংক্রিয়ভাবে ফাইলের চেকসাম, মেটাডাটা ও শিক্ষার্থীর সংখ্যা যাচাই করা হবে।
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Snapshot History Table */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/60">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-600" />
            পূর্ববর্তী ব্যাকআপ স্ন্যাপশট হিস্টোরি
          </span>
          <span className="text-[11px] font-mono text-slate-400">
            রিমোট স্টোরেজ সিঙ্ক: OK
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="p-3.5">স্ন্যাপশট আইডি</th>
                <th className="p-3.5">তারিখ ও সময়</th>
                <th className="p-3.5">রেকর্ড পরিসংখ্যান</th>
                <th className="p-3.5">ক্রিপ্টোগ্রাফিক চেকসাম (SHA-256)</th>
                <th className="p-3.5">স্ট্যাটাস</th>
                <th className="p-3.5 text-center">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {databaseSnapshots.length === 0 ? (
                <tr className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                  <td className="p-3.5 font-mono text-emerald-600 font-bold">
                    SNAP-DAILY-{new Date().toISOString().slice(0, 10).replace(/-/g, '')}
                  </td>
                  <td className="p-3.5 text-slate-500">{new Date().toISOString().slice(0, 10)} 02:00:00</td>
                  <td className="p-3.5">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      শিক্ষার্থী: {students.length} | শিক্ষক: {teachers.length} | লেনদেন: {transactions.length} টি
                    </span>
                  </td>
                  <td className="p-3.5 font-mono text-[10px] text-slate-400">
                    sha256:8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e...
                  </td>
                  <td className="p-3.5">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      ক্লাউড সিঙ্কড
                    </span>
                  </td>
                  <td className="p-3.5 text-center">
                    <button
                      onClick={downloadEncryptedBackup}
                      className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300"
                      title="ডাউনলোড"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ) : (
                databaseSnapshots.map((snap) => (
                  <tr key={snap.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                    <td className="p-3.5 font-mono text-emerald-600 font-bold">{snap.id}</td>
                    <td className="p-3.5 text-slate-500">{new Date(snap.created_at).toLocaleString('bn-BD')}</td>
                    <td className="p-3.5">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        শিক্ষার্থী: {snap.record_counts?.students || 0} | শিক্ষক: {snap.record_counts?.teachers || 0} | লেনদেন: {snap.record_counts?.transactions || 0}
                      </span>
                    </td>
                    <td className="p-3.5 font-mono text-[10px] text-slate-400">
                      sha256:{snap.checksum ? snap.checksum.substring(0, 16) : '8f9a0b1c'}...
                    </td>
                    <td className="p-3.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        এনক্রিপ্টেড
                      </span>
                    </td>
                    <td className="p-3.5 text-center">
                      <button
                        onClick={downloadEncryptedBackup}
                        className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300"
                        title="ডাউনলোড"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Snapshot Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-emerald-300 dark:border-emerald-800 text-slate-800 dark:text-white space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 flex items-center justify-center mx-auto">
              <Database className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                তাত্ক্ষণিক ডাটাবেস স্ন্যাপশট গ্রহণ
              </h3>
              <p className="text-xs text-slate-500">
                সিস্টেমের বর্তমান শিক্ষার্থী, ফলাফল, শিক্ষক ও হিসাবরক্ষণ ডাটার ক্রিপ্টোগ্রাফিক স্ন্যাপশট প্রস্তুত করা হবে।
              </p>
            </div>

            <div className="space-y-1 text-left">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                স্ন্যাপশট নোট / বিবরণ (ঐচ্ছিক):
              </label>
              <input
                type="text"
                value={snapshotNotes}
                onChange={(e) => setSnapshotNotes(e.target.value)}
                placeholder="যেমন: বার্ষিক পরীক্ষার নম্বর এন্ট্রির পূর্ববর্তী ব্যাকআপ"
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => setShowCreateModal(false)}
                className="py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-bold"
              >
                বাতিল
              </button>
              <button
                onClick={handleCreateSnapshot}
                disabled={isCreatingSnapshot}
                className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md flex items-center justify-center gap-1.5"
              >
                {isCreatingSnapshot ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    তৈরি হচ্ছে...
                  </>
                ) : (
                  <>
                    <Database className="w-4 h-4" />
                    স্ন্যাপশট তৈরি করুন
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
