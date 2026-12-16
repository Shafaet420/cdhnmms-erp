import React from 'react';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { getLocalIsoDate } from '../../../utils/deletePermissions';
import { toBengaliDigits } from '../../../services/documentEngine';
import { DocumentTemplateSharedProps } from './documentRendererHelpers';

export const FeeReceiptTemplate: React.FC<DocumentTemplateSharedProps> = ({
  data,
  institution,
  qrDataUrl,
}) => {
  const grossTotal = Math.max(0, Number(data.total_amount ?? data.paid_amount ?? 0) || 0);
  const waiverDiscount = Math.min(
    grossTotal,
    Math.max(0, Number(data.waiver_discount ?? data.discount_amount ?? 0) || 0)
  );
  const netPayable = Math.max(0, grossTotal - waiverDiscount);
  const paidAmount = Math.max(0, Number(data.paid_amount ?? 0) || 0);
  const dueAmount =
    data.due_amount !== undefined && data.due_amount !== null && !Number.isNaN(Number(data.due_amount))
      ? Math.max(0, Number(data.due_amount))
      : Math.max(0, netPayable - paidAmount);
  const isCancelled = data.status === 'Cancelled';
  const isRefunded = data.status === 'Refunded';
  const isVoided = isCancelled || isRefunded;
  const isUnpaid = !isVoided && (data.status === 'Unpaid' || (paidAmount === 0 && dueAmount > 0));
  const trxId = String(data.transaction_id || '').trim();
  const paymentMethodLabel = String(data.payment_method || '').trim();
  const displayDate =
    String(data.payment_date || '').trim() ||
    String(data.issue_date || '').trim() ||
    (isUnpaid ? 'অপরিশোধিত' : getLocalIsoDate());
  const rollText = data.roll_no && String(data.roll_no).trim() ? String(data.roll_no).trim() : '—';

  return (
    <div className="erp-a4-single-page border-2 border-dashed border-slate-400 rounded-none p-6 bg-white w-[672px] min-w-[672px] mx-auto relative overflow-hidden">
      {isVoided && (
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-10"
        >
          <div className="-rotate-24 border-4 border-rose-600/50 text-rose-600/35 px-8 py-3 text-4xl font-black tracking-widest uppercase">
            {isRefunded ? 'REFUNDED • রিফান্ডকৃত' : 'CANCELLED • বাতিলকৃত'}
          </div>
        </div>
      )}

      <div className="text-center pb-3 border-b-2 border-emerald-800 relative z-20">
        <h3 className="text-xl font-bold text-emerald-950">{institution.name_bn}</h3>
        <p className="text-[11px] text-slate-600">{institution.address_bn || institution.address}</p>
        <div className="mt-2 inline-block px-4 py-1 bg-slate-800 text-white text-[12px] font-bold rounded-sm uppercase tracking-widest">
          {isUnpaid ? 'বকেয়া ফি বিবরণী / ইনভয়েস (Due Fee Invoice)' : 'মানি রিসিট (Money Receipt)'}
        </div>
        {isVoided && (
          <div className="mt-2 px-3 py-1.5 bg-rose-50 border border-rose-400 text-rose-800 text-[11px] font-bold">
            {isRefunded ? 'রিফান্ডকৃত রশিদ (REFUNDED — অডিট কপি)' : 'বাতিলকৃত রশিদ (CANCELLED — অডিট কপি)'}
            {(data.refund_reason || data.cancel_reason) && ` | কারণ: ${data.refund_reason || data.cancel_reason}`}
            {data.contra_voucher_no && ` | রিভার্সাল ভাউচার: ${data.contra_voucher_no}`}
          </div>
        )}
      </div>

      <div className="flex justify-between text-sm text-slate-800 my-4 bg-slate-50 p-3 border border-slate-200 relative z-20">
        <div className="space-y-1">
          <p>রশিদ নং: <strong className="font-mono text-emerald-700 bg-emerald-50 px-1">{data.invoice_no || data.invoice_number || `REC-${new Date().getFullYear()}-0001`}</strong></p>
          <p>শিক্ষার্থী: <strong className="font-bold">{data.student_name || data.name_bn || data.recipient_name || 'শিক্ষার্থী'}</strong></p>
          <p>
            আইডি: <strong className="font-mono">{data.student_id || data.recipient_id || '—'}</strong> | শ্রেণি: <strong>{data.class_name || 'প্রযোজ্য শ্রেণি'}</strong> | রোল: <strong>{rollText}</strong>
          </p>
        </div>
        <div className="text-right space-y-1">
          <p>তারিখ: <strong className="font-mono">{displayDate}</strong></p>
          <p>মাস/সেশন: <strong>{data.month || 'চলতি সেশন'}</strong></p>
          {trxId && (
            <p className="text-xs">TrxID: <strong className="font-mono text-emerald-800">{trxId}</strong></p>
          )}
        </div>
      </div>

      <table className="w-full text-sm border-collapse border border-slate-300 relative z-20">
        <thead className="bg-slate-100 text-slate-800 font-bold">
          <tr>
            <th className="p-2 border border-slate-300 w-12 text-center">নং</th>
            <th className="p-2 text-left border border-slate-300">বিবরণ (Particulars)</th>
            <th className="p-2 text-right border border-slate-300 w-36">টাকার পরিমাণ (৳)</th>
          </tr>
        </thead>
        <tbody>
          {Array.isArray(data.items) && data.items.length > 0 ? (
            data.items.map((item: any, i: number) => (
              <tr key={i}>
                <td className="p-2 border border-slate-300 text-center">{i + 1}</td>
                <td className="p-2 border border-slate-300 font-medium">{item.description || item.head_name || 'টিউশন ও অন্যান্য ফি'}</td>
                <td className="p-2 border border-slate-300 text-right font-mono font-bold">৳{Number(item.amount ?? 0).toLocaleString()}</td>
              </tr>
            ))
          ) : data.has_invoice === false ? (
            <tr>
              <td colSpan={3} className="p-3 border border-slate-300 text-center text-slate-500 font-medium">
                এই শিক্ষার্থীর জন্য এখনো কোনো ফি রশিদ তৈরি হয়নি
              </td>
            </tr>
          ) : (
            <tr>
              <td className="p-2 border border-slate-300 text-center">1</td>
              <td className="p-2 border border-slate-300 font-medium">মাসিক বেতন ও বিবিধ ফি</td>
              <td className="p-2 border border-slate-300 text-right font-mono font-bold">৳{grossTotal.toLocaleString()}</td>
            </tr>
          )}
        </tbody>
        <tfoot className="text-slate-900">
          <tr className="bg-slate-50 font-semibold">
            <td colSpan={2} className="p-2 border border-slate-300 text-right">মোট নির্ধারিত ফি (Gross Total)</td>
            <td className="p-2 border border-slate-300 text-right font-mono">৳{grossTotal.toLocaleString()}</td>
          </tr>
          {waiverDiscount > 0 && (
            <>
              <tr className="bg-amber-50/70 font-semibold text-amber-900">
                <td colSpan={2} className="p-2 border border-slate-300 text-right">বিশেষ ছাড় / স্কলারশিপ (Waiver/Discount)</td>
                <td className="p-2 border border-slate-300 text-right font-mono">-৳{waiverDiscount.toLocaleString()}</td>
              </tr>
              <tr className="bg-slate-50 font-bold">
                <td colSpan={2} className="p-2 border border-slate-300 text-right">নিট প্রদেয় ফি (Net Payable)</td>
                <td className="p-2 border border-slate-300 text-right font-mono">৳{netPayable.toLocaleString()}</td>
              </tr>
            </>
          )}
          <tr className="bg-emerald-50 font-bold text-emerald-950">
            <td colSpan={2} className="p-2 border border-slate-300 text-right">
              {paidAmount > 0
                ? `পরিশোধিত (Paid${paymentMethodLabel ? ` via ${paymentMethodLabel}` : ''})`
                : 'পরিশোধিত (Paid)'}
            </td>
            <td className="p-2 border border-slate-300 text-right font-mono text-emerald-800 text-base">
              ৳{paidAmount.toLocaleString()}
            </td>
          </tr>
          <tr className={dueAmount > 0 && !isVoided ? 'bg-rose-50 font-bold text-rose-900' : 'bg-slate-50 font-semibold text-slate-700'}>
            <td colSpan={2} className="p-2 border border-slate-300 text-right">
              অবশিষ্ট বকেয়া (Remaining Due)
            </td>
            <td className={`p-2 border border-slate-300 text-right font-mono ${dueAmount > 0 && !isVoided ? 'text-rose-700 font-black' : 'text-emerald-700'}`}>
              {isVoided ? '৳0 (Void)' : dueAmount > 0 ? `৳${dueAmount.toLocaleString()}` : '৳0 (পরিশোধিত)'}
            </td>
          </tr>
        </tfoot>
      </table>

      <div className="pt-8 flex items-center justify-between text-sm relative z-20">
        <div className="flex items-center gap-3 shrink-0">
          {qrDataUrl && (
            <div className="inline-flex flex-col items-center border-2 border-emerald-800 p-1 bg-white">
              <img src={qrDataUrl} alt="QR" className="w-16 h-16 object-contain" />
              <span className="text-[6.5px] font-mono font-bold tracking-wider uppercase text-emerald-900 mt-0.5 leading-none">
                SCAN FOR VERIFY
              </span>
            </div>
          )}
        </div>
        <div className="text-center">
          <div className="w-32 border-b-2 border-slate-800 mb-1"></div>
          <p className="font-bold text-slate-800">{data.collected_by || 'হিসাবরক্ষক'}</p>
          <p className="text-[11px] text-slate-500">আদায়কারীর স্বাক্ষর</p>
        </div>
      </div>
    </div>
  );
};

export const SalaryPayslipTemplate: React.FC<DocumentTemplateSharedProps> = ({
  data,
  institution,
  isMadrasa,
  qrDataUrl,
}) => {
  const basic = Number(data.meta_payload?.basic_salary ?? data.basic_salary ?? 0);
  const housing = Number(data.meta_payload?.housing_allowance ?? data.housing_allowance ?? 0);
  const medical = Number(data.meta_payload?.medical_allowance ?? data.medical_allowance ?? 0);
  const bonus = Number(data.meta_payload?.special_bonus ?? data.special_bonus ?? 0);
  const pf = Number(data.meta_payload?.provident_fund ?? data.provident_fund ?? 0);
  const attDed = Number(data.meta_payload?.attendance_deduction ?? data.attendance_deduction ?? 0);
  const advDed = Number(data.meta_payload?.advance_deduction ?? data.advance_deduction ?? 0);
  const net = Number(
    data.meta_payload?.net_salary ??
      data.net_salary ??
      Math.max(0, basic + housing + medical + bonus - pf - attDed - advDed)
  );
  const isPending =
    String(data.status || data.meta_payload?.status || '').trim().toLowerCase() === 'pending';
  const safeLogoUrl = institution.logo_url && isSafeClientUrl(institution.logo_url, true) ? institution.logo_url : '';
  const currentYearBn = toBengaliDigits(new Date().getFullYear());

  return (
    <div className="erp-a4-single-page border-2 border-emerald-900 rounded-none p-7 bg-white w-[760px] min-w-[760px] mx-auto relative print:shadow-none shadow-xl">
      {/* Header */}
      <div className="text-center pb-4 border-b-2 border-emerald-900">
        {safeLogoUrl && (
          <img
            src={safeLogoUrl}
            alt="Logo"
            className="w-16 h-16 object-contain mx-auto mb-1"
            onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
          />
        )}
        <h2 className="text-2xl font-black text-emerald-950">{institution.name_bn}</h2>
        <p className="text-xs text-slate-600 font-medium">{institution.address_bn || institution.address}</p>
        <div className="mt-3 inline-block px-5 py-1 bg-emerald-800 text-white text-xs font-black rounded-full uppercase tracking-wider shadow-xs">
          {isPending
            ? 'খসড়া বেতন বিবরণী (Draft Salary Statement)'
            : 'মাসিক বেতন পে-স্লিপ (Official Salary Payslip)'}
        </div>
        {isPending && (
          <div className="mt-2 px-3 py-1 bg-amber-50 border border-amber-400 text-amber-900 text-[11px] font-bold">
            অপেক্ষমাণ (PENDING) — এই বেতন এখনো পরিশোধ করা হয়নি।
          </div>
        )}
      </div>

      {/* Recipient & Voucher Info Bar */}
      <div className="grid grid-cols-4 gap-3 text-xs bg-emerald-50/60 p-3.5 my-4 border border-emerald-200 rounded-xl">
        <div>
          <span className="text-[10px] text-slate-500 block font-semibold">কর্মকর্তা / শিক্ষকের নাম:</span>
          <strong className="text-slate-900 text-sm">{data.person_name || data.recipient_name || data.name_bn || 'শিক্ষক'}</strong>
          <span className="text-[10px] text-slate-500 block font-mono">আইডি: {data.person_id || data.recipient_id || data.teacher_id || 'TCH-001'}</span>
        </div>
        <div>
          <span className="text-[10px] text-slate-500 block font-semibold">পদবী ও বিভাগ:</span>
          <strong className="text-slate-800">{data.designation || data.meta_payload?.designation || 'শিক্ষক'}</strong>
          <span className="text-[10px] text-slate-500 block">{data.department || data.meta_payload?.department || (isMadrasa ? 'হিফজ ও কিতাব শাখা' : 'একাডেমিক ও প্রশাসন বিভাগ')}</span>
        </div>
        <div>
          <span className="text-[10px] text-slate-500 block font-semibold">মাস ও শিক্ষাবর্ষ:</span>
          <strong className="text-emerald-900">{data.month || data.meta_payload?.month || 'চলতি মাস'}</strong>
          <span className="text-[10px] text-slate-500 block font-mono">সেশন: {institution.current_session || currentYearBn}</span>
        </div>
        <div className="text-right">
          <span className="text-[10px] text-slate-500 block font-semibold">পে-স্লিপ / ভাউচার নং:</span>
          <strong className="font-mono text-emerald-800 bg-white px-1.5 py-0.5 rounded border border-emerald-200 inline-block">
            {data.serial_no || data.payslip_no || data.meta_payload?.voucher_no || `PAY-${institution.current_session || new Date().getFullYear()}-01`}
          </strong>
          <span className="text-[10px] text-slate-500 block mt-0.5">{data.issue_date || getLocalIsoDate()}</span>
        </div>
      </div>

      {/* Breakdown Grid: Earnings vs Deductions */}
      <div className="grid grid-cols-2 gap-4 my-4">
        <div className="border border-slate-300 rounded-xl overflow-hidden">
          <div className="bg-emerald-100/70 px-3 py-1.5 font-bold text-xs text-emerald-900 border-b border-slate-300 flex justify-between">
            <span>আয় / ভাতাসমূহ (Earnings)</span>
            <span>পরিমাণ (৳)</span>
          </div>
          <table className="w-full text-xs">
            <tbody className="divide-y divide-slate-100 font-medium">
              <tr>
                <td className="p-2 text-slate-700">মূল বেতন (Basic Salary)</td>
                <td className="p-2 text-right font-mono font-bold">৳{basic.toLocaleString('bn-BD')}</td>
              </tr>
              <tr>
                <td className="p-2 text-slate-700">বাড়িভাড়া ভাতা (Housing Allowance)</td>
                <td className="p-2 text-right font-mono">৳{housing.toLocaleString('bn-BD')}</td>
              </tr>
              <tr>
                <td className="p-2 text-slate-700">চিকিৎসা ভাতা (Medical Allowance)</td>
                <td className="p-2 text-right font-mono">৳{medical.toLocaleString('bn-BD')}</td>
              </tr>
              {bonus > 0 && (
                <tr>
                  <td className="p-2 text-slate-700">উৎসব ও বিশেষ বোনাস (Bonus)</td>
                  <td className="p-2 text-right font-mono">৳{bonus.toLocaleString('bn-BD')}</td>
                </tr>
              )}
            </tbody>
            <tfoot className="bg-emerald-50/60 font-bold border-t border-slate-300 text-emerald-950">
              <tr>
                <td className="p-2">সর্বমোট বেতন (Gross Salary)</td>
                <td className="p-2 text-right font-mono text-emerald-800">৳{(basic + housing + medical + bonus).toLocaleString('bn-BD')}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="border border-slate-300 rounded-xl overflow-hidden">
          <div className="bg-rose-100/70 px-3 py-1.5 font-bold text-xs text-rose-900 border-b border-slate-300 flex justify-between">
            <span>কর্তনসমূহ (Deductions)</span>
            <span>পরিমাণ (৳)</span>
          </div>
          <table className="w-full text-xs">
            <tbody className="divide-y divide-slate-100 font-medium">
              <tr>
                <td className="p-2 text-slate-700">প্রভিডেন্ট ফান্ড (Provident Fund)</td>
                <td className="p-2 text-right font-mono">৳{pf.toLocaleString('bn-BD')}</td>
              </tr>
              <tr>
                <td className="p-2 text-slate-700">অনুপস্থিতি ও ছুটি কর্তন</td>
                <td className="p-2 text-right font-mono">৳{attDed.toLocaleString('bn-BD')}</td>
              </tr>
              <tr>
                <td className="p-2 text-slate-700">অগ্রিম বেতন সমন্বয়</td>
                <td className="p-2 text-right font-mono">৳{advDed.toLocaleString('bn-BD')}</td>
              </tr>
            </tbody>
            <tfoot className="bg-rose-50/60 font-bold border-t border-slate-300 text-rose-950">
              <tr>
                <td className="p-2">মোট কর্তন (Total Deduction)</td>
                <td className="p-2 text-right font-mono text-rose-700">৳{(pf + attDed + advDed).toLocaleString('bn-BD')}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Net Payable Highlight Banner */}
      <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-800 to-teal-900 text-white flex items-center justify-between shadow-xs">
        <div>
          <span className="text-[11px] text-emerald-200 uppercase font-bold block">
            {isPending
              ? 'সর্বমোট প্রদেয় নিট বেতন (Pending Net Salary — অপরিশোধিত)'
              : 'সর্বমোট পরিশোধিত নিট বেতন (Net Paid Salary)'}
          </span>
          <span className="text-xs text-emerald-100">
            {isPending
              ? 'স্ট্যাটাস: পরিশোধ অপেক্ষমাণ (Pending Disbursement)'
              : `পরিশোধের মাধ্যম: ${data.meta_payload?.payment_method || data.payment_method || 'ব্যাংক ট্রান্সফার / ক্যাশ'}`}
          </span>
        </div>
        <div className="text-right">
          <span className="text-2xl font-black font-mono">৳{net.toLocaleString('bn-BD')}</span>
          <span className="text-[10px] text-emerald-200 block">টাকা মাত্র</span>
        </div>
      </div>

      {/* Verification QR & Signatures */}
      <div className="pt-8 flex items-end justify-between text-xs">
        <div className="flex items-center gap-3 shrink-0">
          {qrDataUrl && (
            <div className="inline-flex flex-col items-center border-2 border-emerald-800 p-1 rounded bg-white">
              <img src={qrDataUrl} alt="QR" className="w-16 h-16 object-contain" />
              <span className="text-[6.5px] font-mono font-bold tracking-wider uppercase text-emerald-900 mt-0.5 leading-none">
                SCAN FOR VERIFY
              </span>
            </div>
          )}
        </div>

        <div className="text-center">
          <div className="w-32 border-b border-slate-700 mb-1"></div>
          <p className="font-bold text-slate-800">গ্রহীতার স্বাক্ষর</p>
          <p className="text-[10px] text-slate-500">{data.person_name || data.recipient_name || 'শিক্ষক'}</p>
        </div>

        <div className="text-center">
          <div className="w-32 border-b border-slate-700 mb-1"></div>
          <p className="font-bold text-slate-800">হিসাবরক্ষক</p>
          <p className="text-[10px] text-slate-500">অর্থ ও হিসাব শাখা</p>
        </div>

        <div className="text-center">
          <div className="w-36 border-b border-slate-700 mb-1"></div>
          <p className="font-bold text-slate-800">{isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক'}</p>
          <p className="text-[10px] text-slate-500">{institution.principal_name}</p>
        </div>
      </div>
    </div>
  );
};
