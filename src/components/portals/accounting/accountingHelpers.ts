import { AccountingTransaction } from '../../../types';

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

const escapeCsvCell = (val: any): string => `"${String(val ?? '').replace(/"/g, '""')}"`;

export const exportAccountingCSV = (
  filteredTransactions: AccountingTransaction[],
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void
) => {
  if (!filteredTransactions || filteredTransactions.length === 0) {
    showToast('এক্সপোর্ট করার জন্য কোনো ভাউচার পাওয়া যায়নি।', 'warning');
    return;
  }
  const headers = '\uFEFFভাউচার নং,তারিখ,ধরণ,হিসাবের খাত,পরিমাণ (টাকা),বিবরণ,দায়িত্বপ্রাপ্ত\n';
  const rows = filteredTransactions
    .map((v) => {
      const typeLabel = v.type === 'Income' ? 'আয় (Credit)' : 'ব্যয় (Debit)';
      const head = v.category_head || v.head || v.description || 'বিবিধ';
      return [
        escapeCsvCell(v.voucher_no || v.id),
        escapeCsvCell(String(v.date || '').slice(0, 10)),
        escapeCsvCell(typeLabel),
        escapeCsvCell(head),
        escapeCsvCell(v.amount ?? 0),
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
  institutionNameEn: string | undefined,
  totalIncome: number,
  totalExpense: number,
  balance: number,
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void
) => {
  if (!filteredTransactions || filteredTransactions.length === 0) {
    showToast('পিডিএফ তৈরির জন্য কোনো ভাউচার পাওয়া যায়নি।', 'warning');
    return;
  }
  import('jspdf')
    .then(({ default: jsPDF }) =>
      import('jspdf-autotable').then(({ default: autoTable }) => {
        const doc = new jsPDF();
        doc.setFontSize(16);
        doc.text(institutionNameEn || 'Accounting & Cashbook Report', 14, 15);
        doc.setFontSize(10);
        doc.text(
          `Generated: ${new Date().toLocaleDateString()} | Total Income: BDT ${totalIncome} | Total Expense: BDT ${totalExpense} | Balance: BDT ${balance}`,
          14,
          22
        );

        autoTable(doc, {
          head: [['Voucher No', 'Date', 'Type', 'Category / Head', 'Amount (BDT)', 'Handled By']],
          body: filteredTransactions.map((v) => [
            v.voucher_no || v.id,
            String(v.date || '').slice(0, 10),
            v.type,
            v.category_head || v.head || v.description || '',
            (Number(v.amount) || 0).toLocaleString(),
            v.handled_by || 'Admin',
          ]),
          startY: 28,
        });
        doc.save(`cashbook_report_${new Date().toISOString().slice(0, 10)}.pdf`);
        showToast('ক্যাশবুক রিপোর্ট PDF আকারে ডাউনলোড সম্পন্ন হয়েছে।', 'success');
      })
    )
    .catch((err) => {
      console.error('PDF export failed:', err);
      showToast('পিডিএফ তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'error');
    });
};
