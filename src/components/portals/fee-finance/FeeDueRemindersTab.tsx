import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CircleDollarSign,
  CreditCard,
  Filter,
  MessageSquare,
  PhoneCall,
  QrCode,
  Search,
  Send,
  X,
} from 'lucide-react';
import { FeeInvoice } from '../../../types';
import { useERP } from '../../../context/ERPContext';
import { toDialablePhoneNumber } from '../../../utils/phoneUtils';
import {
  DEFAULT_DUE_SMS_TEMPLATE,
  formatDueSmsMessage,
  getInvoiceDueAmount,
  isInvoiceCancelled,
  isInvoicePendingVerification,
  matchesInstitutionId,
} from './feeFinanceHelpers';

interface FeeDueRemindersTabProps {
  institution: any;
  currentInstId: string;
  invoices: FeeInvoice[];
  students: any[];
  classes: any[];
  sendSMSNotification: (mobile: string, name: string, category: any, msg: string) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
  setQrModalInvoice: (inv: FeeInvoice | null) => void;
  handleStartCollectDue: (inv: FeeInvoice) => void;
  hasWriteAuthority?: boolean;
}

const getStudentGuardianPhone = (std?: any): string => {
  return String(std?.guardian_mobile || std?.mobile || '').trim();
};

export const FeeDueRemindersTab: React.FC<FeeDueRemindersTabProps> = ({
  institution,
  currentInstId,
  invoices,
  students,
  classes,
  sendSMSNotification: _sendSMSNotification,
  showToast,
  setQrModalInvoice,
  handleStartCollectDue,
  hasWriteAuthority = true,
}) => {
  const { dispatchServerSMS, dispatchServerSMSBatch } = useERP();
  const [dueClassFilter, setDueClassFilter] = useState('all');
  const [dueSearchQuery, setDueSearchQuery] = useState('');
  const [selectedDueInvoiceIds, setSelectedDueInvoiceIds] = useState<string[]>([]);
  const [isSendingBatchSms, setIsSendingBatchSms] = useState(false);
  const [smsTemplateText, setSmsTemplateText] = useState(DEFAULT_DUE_SMS_TEMPLATE);
  const [showBatchConfirmModal, setShowBatchConfirmModal] = useState(false);

  const pendingVerificationExcludedCount = useMemo(
    () =>
      invoices.filter(
        (i) =>
          matchesInstitutionId(i.institution_id, currentInstId) &&
          !isInvoiceCancelled(i) &&
          i.status !== 'Paid' &&
          getInvoiceDueAmount(i) > 0 &&
          isInvoicePendingVerification(i)
      ).length,
    [invoices, currentInstId]
  );

  const dueInvoices = useMemo(
    () =>
      invoices.filter(
        (i) =>
          matchesInstitutionId(i.institution_id, currentInstId) &&
          !isInvoiceCancelled(i) &&
          !isInvoicePendingVerification(i) &&
          i.status !== 'Paid' &&
          getInvoiceDueAmount(i) > 0
      ),
    [invoices, currentInstId]
  );

  const filteredDueInvoices = useMemo(
    () =>
      dueInvoices.filter((inv) => {
        const matchClass = dueClassFilter === 'all' || inv.class_id === dueClassFilter;
        const std = students.find((s) => s.student_id === inv.student_id || s.id === inv.student_id);
        const cls = classes.find((c) => c.id === inv.class_id);
        const guardianMobile = getStudentGuardianPhone(std);
        const q = dueSearchQuery.toLowerCase().trim();
        const matchSearch =
          !q ||
          inv.student_name.toLowerCase().includes(q) ||
          inv.invoice_no.toLowerCase().includes(q) ||
          (inv.student_id && inv.student_id.toLowerCase().includes(q)) ||
          (std?.roll_no && std.roll_no.toLowerCase().includes(q)) ||
          (cls?.name_bn && cls.name_bn.toLowerCase().includes(q)) ||
          guardianMobile.includes(q);
        return matchClass && matchSearch;
      }),
    [dueInvoices, dueClassFilter, dueSearchQuery, students, classes]
  );

  // Prune stale/filtered-out/paid selections automatically
  useEffect(() => {
    const visibleIds = new Set(filteredDueInvoices.map((inv) => inv.id));
    setSelectedDueInvoiceIds((prev) => {
      const next = prev.filter((id) => visibleIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [filteredDueInvoices]);

  const totalDueSum = dueInvoices.reduce((sum, inv) => sum + getInvoiceDueAmount(inv), 0);

  const generateDueSmsMessage = (inv: FeeInvoice, std?: any) =>
    formatDueSmsMessage({
      template: smsTemplateText,
      inv,
      student: std,
      classObj: classes.find((c) => c.id === inv.class_id),
      institutionName: institution?.name_bn,
    });

  const handleSendSingleSms = async (inv: FeeInvoice) => {
    if (!hasWriteAuthority) {
      showToast('অননুমোদিত: বকেয়া এসএমএস পাঠানোর অনুমতি আপনার নেই।', 'error');
      return;
    }
    if (!smsTemplateText.trim()) {
      showToast('এসএমএস বার্তা খালি রাখা যাবে না। অনুগ্রহ করে একটি বার্তা লিখুন।', 'error');
      return;
    }
    const std = students.find((s) => s.student_id === inv.student_id || s.id === inv.student_id);
    const rawMobile = getStudentGuardianPhone(std);
    const dialMobile = toDialablePhoneNumber(rawMobile);
    if (!dialMobile) {
      showToast(`${inv.student_name}-এর অভিভাবকের বৈধ মোবাইল নম্বর পাওয়া যায়নি।`, 'warning');
      return;
    }
    const msg = generateDueSmsMessage(inv, std);

    const res = await dispatchServerSMS({
      to: dialMobile,
      recipient_name: inv.student_name,
      template_type: 'Fee Reminder',
      message: msg,
    });
    if (res.success) {
      showToast(`📩 ${inv.student_name} এর অভিভাবক (${rawMobile})-এর মোবাইলে বকেয়া রিমাইন্ডার SMS পাঠানো হয়েছে।`, 'success');
    }
  };

  const isAllSelected =
    filteredDueInvoices.length > 0 && filteredDueInvoices.every((inv) => selectedDueInvoiceIds.includes(inv.id));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedDueInvoiceIds([]);
    } else {
      setSelectedDueInvoiceIds(filteredDueInvoices.map((inv) => inv.id));
    }
  };

  const toggleSelectInvoice = (id: string) => {
    setSelectedDueInvoiceIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const targetInvoicesForBatch =
    selectedDueInvoiceIds.length > 0
      ? filteredDueInvoices.filter((inv) => selectedDueInvoiceIds.includes(inv.id))
      : filteredDueInvoices;

  const batchSummary = useMemo(() => {
    const validTargets: Array<{ inv: FeeInvoice; std: any; rawMobile: string; dialMobile: string }> = [];
    let skippedCount = 0;

    targetInvoicesForBatch.forEach((inv) => {
      const std = students.find((s) => s.student_id === inv.student_id || s.id === inv.student_id);
      const rawMobile = getStudentGuardianPhone(std);
      const dialMobile = toDialablePhoneNumber(rawMobile);
      if (dialMobile) {
        validTargets.push({ inv, std, rawMobile, dialMobile });
      } else {
        skippedCount += 1;
      }
    });

    const firstTarget = validTargets[0];
    const sampleMessage = firstTarget
      ? formatDueSmsMessage({
          template: smsTemplateText,
          inv: firstTarget.inv,
          student: firstTarget.std,
          classObj: classes.find((c) => c.id === firstTarget.inv.class_id),
          institutionName: institution?.name_bn,
        })
      : '';

    return { validTargets, skippedCount, firstTarget, sampleMessage };
  }, [targetInvoicesForBatch, students, classes, smsTemplateText, institution?.name_bn]);

  const handleOpenBatchConfirm = () => {
    if (!smsTemplateText.trim()) {
      showToast('এসএমএস বার্তা খালি রাখা যাবে না। অনুগ্রহ করে একটি বার্তা লিখুন।', 'error');
      return;
    }
    if (targetInvoicesForBatch.length === 0) {
      showToast('প্রেরণের জন্য কোনো বকেয়া শিক্ষার্থী নির্বাচন করা নেই।', 'error');
      return;
    }
    setShowBatchConfirmModal(true);
  };

  const handleConfirmBatchSms = async () => {
    if (!hasWriteAuthority) {
      showToast('অননুমোদিত: বাল্ক এসএমএস পাঠানোর অনুমতি আপনার নেই।', 'error');
      return;
    }
    if (isSendingBatchSms || batchSummary.validTargets.length === 0) return;
    setIsSendingBatchSms(true);
    try {
      const targetsToSend = [...batchSummary.validTargets];
      const skippedCount = batchSummary.skippedCount;

      const batchItems = targetsToSend.map(({ inv, std, dialMobile }) => ({
        to: dialMobile,
        recipient_name: inv.student_name,
        template_type: 'Fee Reminder',
        message: generateDueSmsMessage(inv, std),
      }));

      const res = await dispatchServerSMSBatch({ items: batchItems });
      setShowBatchConfirmModal(false);

      if (res.success) {
        setSelectedDueInvoiceIds([]);
        const skipNote = skippedCount > 0 ? ` (${skippedCount} জনের বৈধ নম্বর না থাকায় বাদ গেছে)` : '';
        const failNote = res.failed_count > 0 ? ` • ${res.failed_count} টি ব্যর্থ` : '';
        showToast(
          `🚀 ${res.sent_count} জন বকেয়া শিক্ষার্থীর অভিভাবকের মোবাইলে রিমাইন্ডার SMS পাঠানো হয়েছে!${failNote}${skipNote}`,
          res.failed_count > 0 ? 'warning' : 'success'
        );
      }
    } finally {
      setIsSendingBatchSms(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-rose-50 dark:bg-rose-950/40 p-4 rounded-2xl border border-rose-200 dark:border-rose-900 shadow-2xs">
          <span className="text-[11px] font-bold text-rose-700 dark:text-rose-400 uppercase flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            মোট বকেয়া রশিদ ({institution?.name_bn})
          </span>
          <p className="text-2xl font-black text-rose-950 dark:text-rose-200 mt-1">{dueInvoices.length} টি</p>
          <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">
            {pendingVerificationExcludedCount > 0
              ? `${pendingVerificationExcludedCount} টি অনলাইন পেমেন্ট যাচাইাধীন থাকায় রিমাইন্ডার থেকে বাদ`
              : 'সবগুলো শ্রেণি ও সেশনের অন্তর্ভুক্ত'}
          </p>
        </div>

        <div className="bg-amber-50 dark:bg-amber-950/40 p-4 rounded-2xl border border-amber-200 dark:border-amber-900 shadow-2xs">
          <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase flex items-center gap-1.5">
            <CircleDollarSign className="w-3.5 h-3.5" />
            সর্বমোট অপরিশোধিত বকেয়া
          </span>
          <p className="text-2xl font-black text-amber-950 dark:text-amber-200 mt-1">
            ৳{totalDueSum.toLocaleString('bn-BD')}
          </p>
          <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">
            ১-ক্লিক কিউআর ও ডায়ালারে তাৎক্ষণিক আদায়যোগ্য
          </p>
        </div>

        <div className="bg-emerald-50 dark:bg-emerald-950/40 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-900 shadow-2xs">
          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase flex items-center gap-1.5">
            <PhoneCall className="w-3.5 h-3.5" />
            অভিভাবক ফোন ডায়ালার ও SMS
          </span>
          <p className="text-2xl font-black text-emerald-950 dark:text-emerald-200 mt-1">
            {batchSummary.validTargets.length} / {targetInvoicesForBatch.length} বৈধ নম্বর
          </p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
            শুধুমাত্র যাচাইকৃত অভিভাবকের নম্বরে কল ও SMS যাবে
          </p>
        </div>
      </div>

      {/* Batch SMS Engine Banner */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center font-bold">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <span>স্বয়ংক্রিয় বকেয়া ফি রিমাইন্ডার ও বাল্ক এসএমএস ডিসপ্যাচার</span>
                {selectedDueInvoiceIds.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200 font-mono font-bold">
                    {selectedDueInvoiceIds.length} টি নির্বাচিত
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500">
                প্রেরণের আগে প্রাপক সংখ্যা ও নমুনা বার্তা প্রিভিউ দেখে নিশ্চিত হয়ে অভিভাবকদের মোবাইলে বাল্ক নোটিফিকেশন পাঠান
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedDueInvoiceIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedDueInvoiceIds([])}
                className="px-3 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-all cursor-pointer"
              >
                সিলেকশন বাতিল
              </button>
            )}
            {hasWriteAuthority && (
              <button
                type="button"
                onClick={handleOpenBatchConfirm}
                disabled={isSendingBatchSms || targetInvoicesForBatch.length === 0 || !smsTemplateText.trim()}
                className="flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white rounded-xl text-xs font-bold shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-50"
              >
                <Send className={`w-4 h-4 ${isSendingBatchSms ? 'animate-spin' : ''}`} />
                <span>
                  {isSendingBatchSms
                    ? 'এসএমএস প্রেরণ করা হচ্ছে...'
                    : `${
                        selectedDueInvoiceIds.length > 0
                          ? `নির্বাচিত (${selectedDueInvoiceIds.length} জন)`
                          : `সকল (${filteredDueInvoices.length} জন)`
                      } শিক্ষার্থীকে বাল্ক SMS পাঠান`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Template Customizer */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <span>ডাইনামিক এসএমএস বার্তা ফরম্যাট:</span>
              <span className="text-[10px] text-slate-400 font-normal">
                (ট্যাগ: {'{institution}'}, {'{student_name}'}, {'{roll}'}, {'{class}'}, {'{month}'}, {'{due_amount}'},{' '}
                {'{invoice_no}'})
              </span>
            </span>
            <button
              type="button"
              onClick={() => setSmsTemplateText(DEFAULT_DUE_SMS_TEMPLATE)}
              className="text-[10px] text-emerald-600 hover:underline font-semibold cursor-pointer"
            >
              ডিফল্ট টেমপ্লেট
            </button>
          </label>
          <textarea
            rows={2}
            value={smsTemplateText}
            onChange={(e) => setSmsTemplateText(e.target.value)}
            className="w-full p-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-emerald-600 text-slate-800 dark:text-slate-200 font-medium"
          />
        </div>

        {/* Filter controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-400">
              <Filter size={14} className="text-emerald-600" />
              <span>শ্রেণি ফিল্টার:</span>
            </div>
            <select
              value={dueClassFilter}
              onChange={(e) => setDueClassFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold focus:outline-emerald-600 cursor-pointer"
            >
              <option value="all">সকল শ্রেণি ({dueInvoices.length})</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name_bn}
                </option>
              ))}
            </select>

            {(dueClassFilter !== 'all' || dueSearchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setDueClassFilter('all');
                  setDueSearchQuery('');
                }}
                className="px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
              >
                ফিল্টার রিসেট
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="নাম, রোল, ইনভয়েস বা মোবাইল নং..."
              value={dueSearchQuery}
              onChange={(e) => setDueSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-emerald-600"
            />
          </div>
        </div>
      </div>

      {/* Invoices List Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 font-bold border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-3 py-3 w-8 text-center">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={toggleSelectAll}
                    className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    title="সব নির্বাচন করুন"
                  />
                </th>
                <th className="px-3 py-3">রশিদ / ইনভয়েস</th>
                <th className="px-4 py-3">শিক্ষার্থী ও শ্রেণি</th>
                <th className="px-4 py-3">ফি এর বিবরণ ও মাস</th>
                <th className="px-4 py-3 text-right">বকেয়া পরিমাণ</th>
                <th className="px-4 py-3">অভিভাবকের মোবাইল (ডায়াল করুন)</th>
                <th className="px-4 py-3 text-right">স্বয়ংক্রিয় অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDueInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-slate-400">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-80" />
                    <p className="font-bold text-slate-700 dark:text-slate-300">কোনো বকেয়া রেকর্ড পাওয়া যায়নি!</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      সব শিক্ষার্থীর ফি পরিশোধিত রয়েছে অথবা ফিল্টারে কোনো মিল নেই।
                    </p>
                  </td>
                </tr>
              ) : (
                filteredDueInvoices.map((inv) => {
                  const std = students.find((s) => s.student_id === inv.student_id || s.id === inv.student_id);
                  const cls = classes.find((c) => c.id === inv.class_id);
                  const guardianMobile = getStudentGuardianPhone(std);
                  const dialablePhone = toDialablePhoneNumber(guardianMobile);
                  const hasValidPhone = Boolean(dialablePhone);
                  const dueAmount = getInvoiceDueAmount(inv);
                  const isSelected = selectedDueInvoiceIds.includes(inv.id);

                  return (
                    <tr
                      key={inv.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-rose-50/50 dark:bg-rose-950/20' : 'hover:bg-slate-50/70 dark:hover:bg-slate-750'
                      }`}
                    >
                      <td className="px-3 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectInvoice(inv.id)}
                          className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                      </td>
                      <td className="px-3 py-3 font-mono font-bold text-rose-600 dark:text-rose-400">{inv.invoice_no}</td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900 dark:text-white">{inv.student_name}</div>
                        <div className="text-[11px] text-slate-500">
                          {cls?.name_bn || 'প্রযোজ্য শ্রেণি'} | রোল: {std?.roll_no || inv.roll_no || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{inv.month}</div>
                        <div className="text-[10px] text-slate-400">
                          মোট: ৳{(inv.total_amount || 0).toLocaleString()} | পরিশোধিত: ৳{(inv.paid_amount || 0).toLocaleString()}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-black text-rose-600 font-mono text-sm">
                        ৳{dueAmount.toLocaleString('bn-BD')}
                      </td>
                      <td className="px-4 py-3">
                        {hasValidPhone ? (
                          <a
                            href={`tel:${dialablePhone}`}
                            onClick={(e) => e.stopPropagation()}
                            className="group inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-600 dark:hover:bg-emerald-600 text-emerald-800 dark:text-emerald-200 hover:text-white dark:hover:text-white border border-emerald-200 dark:border-emerald-800 transition-all font-bold text-xs cursor-pointer shadow-2xs hover:shadow-md"
                            title="মোবাইলের ডায়ালারে এই নাম্বারে কল করতে চাপ দিন"
                          >
                            <PhoneCall className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 group-hover:text-white transition-colors" />
                            <span className="font-mono tracking-wider underline decoration-dotted underline-offset-2 group-hover:no-underline">
                              {guardianMobile}
                            </span>
                            <span className="text-[9px] font-sans font-semibold px-1.5 py-0.5 rounded bg-emerald-200/80 dark:bg-emerald-900 group-hover:bg-emerald-700 text-emerald-900 dark:text-emerald-100 group-hover:text-white transition-colors">
                              ডায়াল
                            </span>
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px] font-bold">
                            <AlertTriangle className="w-3 h-3" />
                            নম্বর যুক্ত নেই
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {hasValidPhone ? (
                            <a
                              href={`tel:${dialablePhone}`}
                              onClick={(e) => e.stopPropagation()}
                              className="px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-600 hover:text-white text-emerald-700 dark:text-emerald-300 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border border-emerald-200 dark:border-emerald-800 shadow-2xs"
                              title="অভিভাবকের নম্বরে সরাসরি কল দিন"
                            >
                              <PhoneCall className="w-3 h-3" />
                              <span>কল</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              disabled
                              className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-400 rounded-lg text-xs font-bold flex items-center gap-1 border border-slate-200 dark:border-slate-700 opacity-60 cursor-not-allowed"
                              title="অভিভাবকের মোবাইল নম্বর যুক্ত নেই"
                            >
                              <PhoneCall className="w-3 h-3" />
                              <span>কল</span>
                            </button>
                          )}

                          {hasWriteAuthority && (
                            <button
                              type="button"
                              disabled={!hasValidPhone}
                              onClick={() => handleSendSingleSms(inv)}
                              className="px-2.5 py-1.5 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-600 hover:text-white text-rose-700 dark:text-rose-300 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border border-rose-200 dark:border-rose-900 shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-rose-50 disabled:hover:text-rose-700"
                              title={hasValidPhone ? 'অভিভাবকের মোবাইলে এসএমএস রিমাইন্ডার পাঠান' : 'অভিভাবকের মোবাইল নম্বর যুক্ত নেই'}
                            >
                              <Send className="w-3 h-3" />
                              <span>SMS</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setQrModalInvoice(inv)}
                            className="px-2.5 py-1.5 bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-700 hover:text-white text-purple-700 dark:text-purple-300 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border border-purple-200 dark:border-purple-800 shadow-2xs"
                            title="বাংলা কিউআর কোড প্রদর্শন করুন"
                          >
                            <QrCode className="w-3 h-3" />
                            <span>কিউআর</span>
                          </button>

                          {hasWriteAuthority && (
                            <button
                              type="button"
                              onClick={() => handleStartCollectDue(inv)}
                              className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1 shadow-2xs cursor-pointer"
                              title="বকেয়া ফি আদায় করুন"
                            >
                              <CreditCard className="w-3 h-3" />
                              <span>আদায়</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Batch SMS Preview & Confirmation Modal */}
      {showBatchConfirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-rose-600" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  বাল্ক SMS প্রেরণের আগে নিশ্চিতকরণ ও প্রিভিউ
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBatchConfirmModal(false)}
                disabled={isSendingBatchSms}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <p className="text-[10px] text-slate-500 font-bold">মোট তালিকাভুক্ত</p>
                  <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                    {targetInvoicesForBatch.length} জন
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                  <p className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold">SMS পাঠানো হবে</p>
                  <p className="text-lg font-black text-emerald-700 dark:text-emerald-300 mt-0.5">
                    {batchSummary.validTargets.length} জন
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                  <p className="text-[10px] text-amber-700 dark:text-amber-300 font-bold">নম্বর নেই (বাদ)</p>
                  <p className="text-lg font-black text-amber-700 dark:text-amber-300 mt-0.5">
                    {batchSummary.skippedCount} জন
                  </p>
                </div>
              </div>

              {batchSummary.validTargets.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>নির্বাচিত কোনো শিক্ষার্থীর অভিভাবকের বৈধ মোবাইল নম্বর পাওয়া যায়নি।</span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <p className="font-bold text-slate-700 dark:text-slate-300">
                    নমুনা বার্তা প্রিভিউ ({batchSummary.firstTarget?.inv.student_name} —{' '}
                    <span className="font-mono">{batchSummary.firstTarget?.rawMobile}</span>):
                  </p>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 leading-relaxed">
                    {batchSummary.sampleMessage}
                  </div>
                </div>
              )}

              {batchSummary.skippedCount > 0 && (
                <p className="text-[11px] text-amber-700 dark:text-amber-400">
                  নোট: যেসব শিক্ষার্থীর অভিভাবকের মোবাইল নম্বর যুক্ত নেই, তাদের ক্ষেত্রে প্রতিষ্ঠানের নম্বর ব্যবহার না করে স্বয়ংক্রিয়ভাবে বাদ দেওয়া হবে।
                </p>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSendingBatchSms}
                onClick={() => setShowBatchConfirmModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={isSendingBatchSms || batchSummary.validTargets.length === 0}
                onClick={handleConfirmBatchSms}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <Send className={`w-3.5 h-3.5 ${isSendingBatchSms ? 'animate-spin' : ''}`} />
                <span>
                  {isSendingBatchSms
                    ? 'প্রেরণ চলছে...'
                    : `নিশ্চিত করে SMS পাঠান (${batchSummary.validTargets.length} জন)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

