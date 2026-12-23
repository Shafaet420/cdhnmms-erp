import React, { useEffect, useRef, useState } from 'react';
import { Eye, MessageSquare, Printer, Sparkles, X } from 'lucide-react';
import { printElement } from '../../../utils/printUtils';
import { useERP } from '../../../context/ERPContext';
import { fetchWithAuthRetry } from '../../../utils/safeStorage';
import { generateRandom6DigitPin } from './rbacMetadata';

interface AutoUserGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  institution: any;
  activeInstitutionId?: string;
  isMadrasa: boolean;
  teachers: any[];
  staffList: any[];
  students: any[];
  batchResetPasswords: (records: Record<string, string>, institutionId?: string) => Promise<boolean> | void;
  sendSMSNotification: (mobile: string, name: string, category: any, msg: string) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const AutoUserGeneratorModal: React.FC<AutoUserGeneratorModalProps> = ({
  isOpen,
  onClose,
  institution,
  activeInstitutionId,
  isMadrasa,
  teachers,
  staffList,
  students,
  batchResetPasswords,
  sendSMSNotification: _sendSMSNotification,
  showToast,
}) => {
  const { dispatchServerSMSBatch } = useERP();
  const [autoGenTeachers, setAutoGenTeachers] = useState<boolean>(true);
  const [autoGenStaff, setAutoGenStaff] = useState<boolean>(true);
  const [autoGenStudents, setAutoGenStudents] = useState<boolean>(true);
  const [autoPassMode, setAutoPassMode] = useState<'random6' | 'custom'>('random6');
  const [autoCustomPass, setAutoCustomPass] = useState<string>(`${(institution.code || 'INST').slice(0, 3)}#${new Date().getFullYear()}`);
  const [sendSMSOnAutoGen, setSendSMSOnAutoGen] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [sheetHeading, setSheetHeading] = useState<string>('ইউজার লগইন আইডি ও ৬-অঙ্কের পিন তালিকা');
  const [generatedCredentials, setGeneratedCredentials] = useState<Array<{
    name: string;
    id: string;
    role: string;
    mobile: string;
    pass: string;
  }> | null>(null);
  const credentialsPrintRef = useRef<HTMLDivElement>(null);

  const targetInstId = activeInstitutionId || institution?.id || 'inst-001';

  useEffect(() => {
    if (isOpen) {
      setAutoGenTeachers(true);
      setAutoGenStaff(true);
      setAutoGenStudents(true);
      setAutoPassMode('random6');
      setAutoCustomPass(`${(institution.code || 'INST').slice(0, 3)}#${new Date().getFullYear()}`);
      setSendSMSOnAutoGen(false);
      setIsProcessing(false);
      setGeneratedCredentials(null);
    }
  }, [isOpen, institution.code]);

  if (!isOpen) return null;

  const isEligibleAccount = (u: any) =>
    !u?.login_disabled && (!u?.status || String(u.status).toLowerCase() === 'active');

  const eligibleTeachers = teachers.filter(isEligibleAccount);
  const eligibleStaff = staffList.filter(isEligibleAccount);
  const eligibleStudents = students.filter(isEligibleAccount);

  const handleLoadExistingPinsSheet = async () => {
    if (isProcessing) return;
    const includeTypes: string[] = [];
    if (autoGenTeachers) includeTypes.push('teacher');
    if (autoGenStaff) includeTypes.push('staff');
    if (autoGenStudents) includeTypes.push('student');
    if (includeTypes.length === 0) {
      showToast('অনুগ্রহ করে অন্তত একটি ক্যাটাগরি নির্বাচন করুন।', 'warning');
      return;
    }

    setIsProcessing(true);
    try {
      const res = await fetchWithAuthRetry(
        '/api/auth/credentials/batch',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            institution_id: targetInstId,
            includeTypes,
          }),
        },
        targetInstId
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !Array.isArray(data.items)) {
        showToast(data?.error || 'বর্তমান পিন শিট লোড করা যায়নি।', 'error');
        return;
      }
      setSheetHeading('সকল ইউজারের বর্তমান ৬-অঙ্কের পিন / পাসওয়ার্ড শিট');
      setGeneratedCredentials(
        data.items.map((item: any) => ({
          name: item.name,
          id: item.displayId,
          role: item.roleLabelBn || item.role,
          mobile: item.mobile || '-',
          pass: item.credential || '------',
        }))
      );
      showToast(`মোট ${data.items.length} জন ইউজারের বর্তমান পিন/পাসওয়ার্ড লোড হয়েছে।`, 'success');
    } catch {
      showToast('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExecuteAutoUserGeneration = async () => {
    if (isProcessing) return;
    const list: Array<{ name: string; id: string; role: string; mobile: string; pass: string }> = [];
    const passRecords: Record<string, string> = {};

    const resolvePass = () => {
      if (autoPassMode === 'custom' && autoCustomPass.trim().length >= 6) {
        return autoCustomPass.trim();
      }
      return generateRandom6DigitPin();
    };

    if (autoGenTeachers) {
      eligibleTeachers.forEach((t) => {
        const pass = resolvePass();
        list.push({
          name: t.name_bn || t.name_en,
          id: t.teacher_id,
          role: t.designation || 'শিক্ষক',
          mobile: t.mobile || '-',
          pass,
        });
        passRecords[t.id || t.teacher_id] = pass;
      });
    }

    if (autoGenStaff) {
      eligibleStaff.forEach((s) => {
        const pass = resolvePass();
        const sId = s.employee_id || s.id;
        list.push({
          name: s.name_bn || s.name_en,
          id: sId,
          role: s.designation || 'অফিস স্টাফ',
          mobile: s.mobile || '-',
          pass,
        });
        passRecords[s.id || sId] = pass;
      });
    }

    if (autoGenStudents) {
      eligibleStudents.forEach((std) => {
        const stdMobile = std.mobile || std.guardian_mobile || '';
        const pass = resolvePass();
        list.push({
          name: std.name_bn || std.name_en,
          id: std.student_id,
          role: `শিক্ষার্থী (রোল: ${std.roll_no})`,
          mobile: stdMobile || '-',
          pass,
        });
        passRecords[std.id || std.student_id] = pass;
      });
    }

    if (list.length === 0) {
      showToast('অনুগ্রহ করে অন্তত একটি সক্রিয় ক্যাটাগরি নির্বাচন করুন।', 'error');
      return;
    }

    setIsProcessing(true);
    try {
      await batchResetPasswords(passRecords, targetInstId);
      setSheetHeading('নতুন তৈরি করা ইউজার আইডি ও ৬-অঙ্কের পিন শিট');
      setGeneratedCredentials(list);

      if (sendSMSOnAutoGen) {
        const batchItems = list
          .filter((u) => u.mobile && u.mobile !== '-')
          .map((u) => ({
            to: u.mobile,
            recipient_name: u.name,
            template_type: 'Credentials',
            message: `${isMadrasa ? 'মুহতারাম' : 'শ্রদ্ধেয়'} ${u.name}, ${institution.name_bn}-এ আপনার পোর্টাল একাউন্ট সক্রিয় হয়েছে। লগইন আইডি: ${u.id} অথবা মোবাইল নম্বর। অফিস থেকে প্রদত্ত ৬-অঙ্কের গোপন পিন দিয়ে লগইন করুন।`,
          }));
        if (batchItems.length > 0) {
          void dispatchServerSMSBatch({ items: batchItems }).then((res) => {
            if (res.success) {
              showToast(
                `মোট ${list.length} জন ইউজার প্রস্তুত এবং ${res.sent_count} জনের মোবাইলে নিরাপদ আইডি SMS পাঠানো হয়েছে!`,
                'success'
              );
            }
          });
        } else {
          showToast(`মোট ${list.length} জন ইউজারের নতুন ৬-অঙ্কের পিন প্রস্তুত হয়েছে!`, 'success');
        }
      } else {
        showToast(`মোট ${list.length} জন ইউজারের নতুন ৬-অঙ্কের র‍্যান্ডম পিন সংরক্ষিত হয়েছে!`, 'success');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePrintCredentials = () => {
    if (credentialsPrintRef.current) {
      printElement(credentialsPrintRef.current, 'User_Credentials_Sheet');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-amber-600 to-amber-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-amber-200" />
            <div>
              <h3 className="font-bold text-base">স্বয়ংক্রিয় ৬-অঙ্কের পিন ও লগইন শিট জেনারেটর</h3>
              <p className="text-amber-100 text-xs">বর্তমান পিন শিট দেখুন অথবা ১-ক্লিকে নতুন ৬-অঙ্কের পিন তৈরি করুন</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-full text-white/80 hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs text-slate-800 dark:text-slate-200 flex-1">
          {!generatedCredentials ? (
            <>
              <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-bold">পাসওয়ার্ড পরিবর্তন না করেই বর্তমান পিন শিট দেখুন:</p>
                  <p className="text-[11px] mt-0.5 text-indigo-700 dark:text-indigo-300">
                    যাদের এখনো পাসওয়ার্ড ছিল না তাদের জন্য সিস্টেম স্বয়ংক্রিয়ভাবে ৬-অঙ্কের পিন তৈরি করে নিরাপদে সংরক্ষণ করেছে।
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => void handleLoadExistingPinsSheet()}
                  className="shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{isProcessing ? 'লোড হচ্ছে...' : 'বর্তমান পিন শিট দেখুন'}</span>
                </button>
              </div>

              {/* Target Selectors */}
              <div className="space-y-2.5">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  ১. ক্যাটাগরি নির্বাচন করুন:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <label
                    className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-all ${
                      autoGenTeachers
                        ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/40 font-bold text-amber-900 dark:text-amber-200'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={autoGenTeachers}
                      onChange={(e) => setAutoGenTeachers(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span>শিক্ষকবৃন্দ ({eligibleTeachers.length} জন)</span>
                  </label>

                  <label
                    className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-all ${
                      autoGenStaff
                        ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/40 font-bold text-amber-900 dark:text-amber-200'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={autoGenStaff}
                      onChange={(e) => setAutoGenStaff(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span>কর্মকর্তা/স্টাফ ({eligibleStaff.length} জন)</span>
                  </label>

                  <label
                    className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-all ${
                      autoGenStudents
                        ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/40 font-bold text-amber-900 dark:text-amber-200'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={autoGenStudents}
                      onChange={(e) => setAutoGenStudents(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span>শিক্ষার্থীবৃন্দ ({eligibleStudents.length} জন)</span>
                  </label>
                </div>
              </div>

              {/* Password Scheme */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  ২. নতুন বাল্ক রিসেট পলিসি (প্রয়োজনে সবার পিন নতুন করে তৈরি করতে):
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label
                    className={`p-3 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                      autoPassMode === 'random6'
                        ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/50 font-bold text-emerald-900 dark:text-emerald-200'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="autoPassMode"
                      checked={autoPassMode === 'random6'}
                      onChange={() => setAutoPassMode('random6')}
                      className="text-emerald-600"
                    />
                    <div>
                      <span className="block">৬ সংখ্যার র‍্যান্ডম পিন (সুপারিশকৃত)</span>
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-normal">
                        প্রতিটি ইউজারের জন্য আলাদা নিরাপদ ৬-অঙ্কের পিন (যেমন 482917)
                      </span>
                    </div>
                  </label>

                  <label
                    className={`p-3 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                      autoPassMode === 'custom'
                        ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/50 font-bold text-indigo-900 dark:text-indigo-200'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="autoPassMode"
                      checked={autoPassMode === 'custom'}
                      onChange={() => setAutoPassMode('custom')}
                      className="text-indigo-600"
                    />
                    <div>
                      <span className="block">কাস্টম প্রি-ফিক্স পাসওয়ার্ড</span>
                      <span className="text-[10px] text-slate-500 font-normal">
                        ন্যূনতম ৬ অক্ষরের নির্দিষ্ট পাসওয়ার্ড সেট করুন
                      </span>
                    </div>
                  </label>
                </div>

                {autoPassMode === 'custom' && (
                  <div className="pt-1">
                    <input
                      type="text"
                      value={autoCustomPass}
                      onChange={(e) => setAutoCustomPass(e.target.value)}
                      placeholder={`যেমন: ${(institution.code || 'INST').slice(0, 3)}#${new Date().getFullYear()}`}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                )}

                {/* Instant SMS Dispatch Toggle */}
                <div className="pt-2">
                  <label className="flex items-center gap-2.5 p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 cursor-pointer text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    <input
                      type="checkbox"
                      checked={sendSMSOnAutoGen}
                      onChange={(e) => setSendSMSOnAutoGen(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                    />
                    <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>নতুন পিন রিসেট শেষে প্রত্যেকের মোবাইলে লগইন আইডি সক্রিয়করণ এসএমএস পাঠান</span>
                  </label>
                </div>
              </div>
            </>
          ) : (
            /* Credentials Sheet Preview */
            <div className="space-y-4">
              <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 rounded-2xl flex items-center justify-between gap-2">
                <div>
                  <h4 className="font-bold text-sm text-emerald-900 dark:text-emerald-200">
                    {sheetHeading} ({generatedCredentials.length} জন)
                  </h4>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    লগইন করতে ইউজার আইডি অথবা নিবন্ধিত মোবাইল নম্বর এবং নিচের ৬-অঙ্কের পিন ব্যবহার করুন।
                  </p>
                </div>
                <button
                  onClick={handlePrintCredentials}
                  className="shrink-0 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>প্রিন্ট / পিডিএফ</span>
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-2xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold sticky top-0">
                    <tr>
                      <th className="p-2.5">নাম</th>
                      <th className="p-2.5">ইউজার আইডি</th>
                      <th className="p-2.5">পদবি / রোল</th>
                      <th className="p-2.5">মোবাইল (লগইন)</th>
                      <th className="p-2.5 font-mono">পিন / পাসওয়ার্ড</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {generatedCredentials.map((c, i) => (
                      <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="p-2.5 font-bold text-slate-900 dark:text-white">{c.name}</td>
                        <td className="p-2.5 font-mono text-indigo-700 dark:text-indigo-400 font-bold">{c.id}</td>
                        <td className="p-2.5 text-slate-600 dark:text-slate-300">{c.role}</td>
                        <td className="p-2.5 font-mono text-slate-500">{c.mobile}</td>
                        <td className="p-2.5 font-mono font-extrabold text-emerald-700 dark:text-emerald-400 tracking-wider">
                          {c.pass}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Hidden Printable Sheet */}
              <div className="hidden">
                <div ref={credentialsPrintRef} className="p-8 bg-white text-slate-900 max-w-4xl mx-auto space-y-6">
                  <div className="text-center border-b-2 border-slate-800 pb-3">
                    <h1 className="text-2xl font-black">{institution.name_bn}</h1>
                    <p className="text-xs text-slate-500">{institution.address_bn || institution.address || 'বাংলাদেশ'}</p>
                    <h2 className="text-base font-bold mt-2 bg-slate-100 inline-block px-4 py-1 rounded-lg">
                      {sheetHeading}
                    </h2>
                  </div>

                  <table className="w-full text-xs text-left border-collapse border border-slate-300">
                    <thead>
                      <tr className="bg-slate-100 font-bold">
                        <th className="p-2 border border-slate-300">ক্রমিক</th>
                        <th className="p-2 border border-slate-300">ব্যবহারকারীর নাম</th>
                        <th className="p-2 border border-slate-300">লগইন আইডি</th>
                        <th className="p-2 border border-slate-300">রোল / পদবি</th>
                        <th className="p-2 border border-slate-300">মোবাইল নম্বর</th>
                        <th className="p-2 border border-slate-300">গোপন পিন / পাসওয়ার্ড</th>
                      </tr>
                    </thead>
                    <tbody>
                      {generatedCredentials.map((item, idx) => (
                        <tr key={idx} className="border-b border-slate-200">
                          <td className="p-2 border border-slate-300 text-center">{idx + 1}</td>
                          <td className="p-2 border border-slate-300 font-bold">{item.name}</td>
                          <td className="p-2 border border-slate-300 font-mono">{item.id}</td>
                          <td className="p-2 border border-slate-300">{item.role}</td>
                          <td className="p-2 border border-slate-300 font-mono">{item.mobile}</td>
                          <td className="p-2 border border-slate-300 font-mono font-bold">{item.pass}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-between">
          {!generatedCredentials ? (
            <>
              <span className="text-xs text-slate-500">
                নির্বাচিত: {autoGenTeachers ? 'শিক্ষক ' : ''}
                {autoGenStaff ? 'স্টাফ ' : ''}
                {autoGenStudents ? 'শিক্ষার্থী' : ''}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => void handleExecuteAutoUserGeneration()}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isProcessing ? 'প্রস্তুত হচ্ছে...' : 'নতুন ৬-অঙ্কের পিন জেনারেট করুন'}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="w-full flex items-center justify-between">
              <button
                type="button"
                onClick={() => setGeneratedCredentials(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                ← পিছনে যান
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md cursor-pointer"
              >
                সম্পন্ন হয়েছে
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
