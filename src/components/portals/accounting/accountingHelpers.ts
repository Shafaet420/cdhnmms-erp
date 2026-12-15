import { AccountingTransaction } from '../../../types';
import { printElement } from '../../../utils/printUtils';
import { escapeHtmlText } from '../../../utils/urlSanitizer';

export const getCommonIncomeHeads = (isMadrasa: boolean): string[] => [
  'শিক্ষার্থী বেতন ও ফি',
  'সাধারণ অনুদান ও চাঁদা',
  isMadrasa ? 'লিল্লাহ ও যাকাত ফান্ড' : 'কল্যাণ ও বৃত্তি ফান্ড',
  'পরীক্ষা ও সনদ ফি',
  'ভর্তি ও সেশন চার্জ',
  'বই ও প্রকাশনা বিক্রয়',
  'ব্যাংক প্রফিট / লভ্যাংশ',
  'বিবিধ আয়',
];

export const getCommonExpenseHeads = (isMadrasa: boolean): string[] => [
  'শিক্ষক ও স্টাফ বেতন (Payroll)',
  'বিদ্যুৎ ও পানি বিল',
  'ইন্টারনেট ও সফটওয়্যার সাবস্ক্রিপশন',
  isMadrasa ? 'বোর্ডিং ও মেস খাদ্য খরচ' : 'হোস্টেল ও ক্যান্টিন খরচ',
  'মেরামত ও অবকাঠামো উন্নয়ন',
  'কাগজ ও অফিস স্টেশনারি',
  'মেহমানদারি ও আপ্যায়ন',
  'চিকিৎসা ও ওষুধ বাবদ',
  'পরিবহন ও জ্বালানি খরচ',
];

const escapeCsvCell = (val: any): string => {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return `"${val}"`;
  }
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
};

export const exportAccountingCSV = (
  filteredTransactions: AccountingTransaction[],
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void
) => {
  if (!filteredTransactions || filteredTransactions.length === 0) {
    showToast('এক্সপোর্ট করার জন্য কোনো ভাউচার পাওয়া যায়নি।', 'warning');
    return;
  }
  const headers = '\uFEFFভাউচার নং,তারিখ,ধরণ,হিসাবের খাত,পেমেন্ট মাধ্যম,রেফারেন্স রশিদ,পরিমাণ (টাকা),বিবরণ,দায়িত্বপ্রাপ্ত\n';
  const rows = filteredTransactions
    .map((v) => {
      const typeLabel = v.type === 'Income' ? 'আয় (Credit)' : 'ব্যয় (Debit)';
      const head = v.category_head || v.head || v.description || 'বিবিধ';
      return [
        escapeCsvCell(v.voucher_no || v.id),
        escapeCsvCell(String(v.date || '').slice(0, 10)),
        escapeCsvCell(typeLabel),
        escapeCsvCell(head),
        escapeCsvCell(v.payment_method || 'Cash'),
        escapeCsvCell(v.reference_invoice_no || ''),
        escapeCsvCell(Number(v.amount ?? 0)),
        escapeCsvCell(v.description || ''),
        escapeCsvCell(v.handled_by || ''),
      ].join(',');
    })
    .join('\n');
  const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `cashbook_vouchers_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('ক্যাশবুক ভাউচার তালিকা CSV আকারে ডাউনলোড সম্পন্ন হয়েছে।', 'success');
};

export const exportAccountingPDF = (
  filteredTransactions: AccountingTransaction[],
  institutionTitle: string | undefined,
  totalIncome: number,
  totalExpense: number,
  balance: number,
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void
) => {
  if (!filteredTransactions || filteredTransactions.length === 0) {
    showToast('পিডিএফ তৈরির জন্য কোনো ভাউচার পাওয়া যায়নি।', 'warning');
    return;
  }

  try {
    const container = document.createElement('div');
    container.className = 'print-area bg-white text-slate-900 p-6';

    const safeTitle = escapeHtmlText(institutionTitle || 'হিসাবরক্ষণ ও ক্যাশবুক রিপোর্ট');
    const generatedAt = escapeHtmlText(new Date().toLocaleDateString('bn-BD'));

    const rowsHtml = filteredTransactions
      .map((v) => {
        const voucherNo = escapeHtmlText(v.voucher_no || v.id || '');
        const dateStr = escapeHtmlText(String(v.date || '').slice(0, 10));
        const typeLabel = v.type === 'Income' ? 'আয় (Credit)' : 'ব্যয় (Debit)';
        const typeColor = v.type === 'Income' ? '#047857' : '#be123c';
        const head = escapeHtmlText(v.category_head || v.head || v.description || 'বিবিধ');
        const method = escapeHtmlText(v.payment_method || 'Cash');
        const refInv = escapeHtmlText(v.reference_invoice_no || '-');
        const amt = (Number(v.amount ?? 0) || 0).toLocaleString();
        const handledBy = escapeHtmlText(v.handled_by || 'হিসাব শাখা');
        return `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 6px 8px; font-family: monospace; font-weight: 700;">${voucherNo}</td>
            <td style="padding: 6px 8px;">${dateStr}</td>
            <td style="padding: 6px 8px; color: ${typeColor}; font-weight: 700;">${typeLabel}</td>
            <td style="padding: 6px 8px;">${head}</td>
            <td style="padding: 6px 8px;">${method}</td>
            <td style="padding: 6px 8px; font-family: monospace;">${refInv}</td>
            <td style="padding: 6px 8px; text-align: right; font-family: monospace; font-weight: 700; color: ${typeColor};">${v.type === 'Income' ? '+' : '-'} ৳${amt}</td>
            <td style="padding: 6px 8px;">${handledBy}</td>
          </tr>
        `;
      })
      .join('');

    container.innerHTML = `
      <div style="font-family: 'Hind Siliguri', 'Noto Sans Bengali', sans-serif; color: #0f172a;">
        <div style="border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; text-align: center;">
          <h1 style="font-size: 20px; font-weight: 800; margin: 0;">${safeTitle}</h1>
          <p style="font-size: 13px; color: #475569; margin: 4px 0 0;">ক্যাশবুক ও ভাউচার রিপোর্ট | তারিখ: ${generatedAt} | মোট ভাউচার: ${filteredTransactions.length} টি</p>
        </div>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 14px; font-size: 12px;">
          <div style="border: 1px solid #a7f3d0; background: #ecfdf5; padding: 8px 10px; border-radius: 8px;">
            <div style="color: #047857; font-weight: 700;">মোট আয় (Income)</div>
            <div style="font-size: 16px; font-weight: 800; font-family: monospace;">৳${(Number(totalIncome) || 0).toLocaleString()}</div>
          </div>
          <div style="border: 1px solid #fecdd3; background: #fff1f2; padding: 8px 10px; border-radius: 8px;">
            <div style="color: #be123c; font-weight: 700;">মোট ব্যয় (Expense)</div>
            <div style="font-size: 16px; font-weight: 800; font-family: monospace;">৳${(Number(totalExpense) || 0).toLocaleString()}</div>
          </div>
          <div style="border: 1px solid #c7d2fe; background: #eef2ff; padding: 8px 10px; border-radius: 8px;">
            <div style="color: #3730a3; font-weight: 700;">বর্তমান স্থিতি (Balance)</div>
            <div style="font-size: 16px; font-weight: 800; font-family: monospace;">৳${(Number(balance) || 0).toLocaleString()}</div>
          </div>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 11px; text-align: left;">
          <thead>
            <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1;">
              <th style="padding: 7px 8px;">ভাউচার নং</th>
              <th style="padding: 7px 8px;">তারিখ</th>
              <th style="padding: 7px 8px;">ধরণ</th>
              <th style="padding: 7px 8px;">হিসাবের খাত</th>
              <th style="padding: 7px 8px;">মাধ্যম</th>
              <th style="padding: 7px 8px;">রেফারেন্স</th>
              <th style="padding: 7px 8px; text-align: right;">পরিমাণ</th>
              <th style="padding: 7px 8px;">দায়িত্বপ্রাপ্ত</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    `;

    printElement(container, `ক্যাশবুক রিপোর্ট - ${institutionTitle || ''}`);
    showToast('বাংলা ইউনিকোড ক্যাশবুক PDF প্রিন্ট প্রিভিউ চালু হয়েছে। প্রিন্ট ডায়ালগ থেকে Save as PDF নির্বাচন করুন।', 'success');
  } catch (err) {
    console.error('PDF export failed:', err);
    showToast('পিডিএফ তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'error');
  }
};
