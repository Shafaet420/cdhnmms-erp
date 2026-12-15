import React, { useState, useEffect } from 'react';
import {
  createBanglaQRDataUrl,
  generateBanglaQRPayload,
  BANGLA_QR_SUPPORTED_APPS,
} from '../../utils/banglaQR';
import {
  QrCode,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Printer,
  Copy,
  Download,
  Smartphone,
  RefreshCw,
} from 'lucide-react';

export interface BanglaQRCodeDisplayProps {
  amount?: number;
  invoiceNo?: string;
  studentName?: string;
  studentRoll?: string;
  studentClass?: string;
  merchantName?: string;
  merchantId?: string;
  terminalId?: string;
  institutionName?: string;
  institutionId?: string;
  bankName?: string;
  bankAccountNo?: string;
  branchName?: string;
  onPaymentSuccess?: (paymentInfo: {
    transactionId: string;
    amount: number;
    method: string;
    wallet?: string;
    timestamp: string;
  }) => boolean | void;
  onOpenStandeeModal?: () => void;
  showSimulatePayButton?: boolean;
  className?: string;
}

export const BanglaQRCodeDisplay: React.FC<BanglaQRCodeDisplayProps> = ({
  amount = 0,
  invoiceNo = `INV-${new Date().getFullYear()}-0881`,
  studentName = 'নির্ধারিত শিক্ষার্থী',
  studentRoll = '—',
  studentClass = 'প্রযোজ্য শ্রেণি',
  merchantName = 'Educational Institution',
  merchantId = 'BANGLA-QR-INST',
  terminalId = 'TID-01',
  institutionName,
  institutionId,
  bankName,
  bankAccountNo,
  branchName,
  onPaymentSuccess,
  onOpenStandeeModal,
  showSimulatePayButton = true,
  className = '',
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [timeLeft, setTimeLeft] = useState<number>(300); // 5 minutes validity
  const [isPaid, setIsPaid] = useState<boolean>(false);
  const [paidTxnId, setPaidTxnId] = useState<string>('');
  const [copiedPayload, setCopiedPayload] = useState<boolean>(false);
  const [selectedSimWallet, setSelectedSimWallet] = useState<string>('bkash');

  const resolvedCity = (branchName?.replace(/branch/i, '').trim() || 'Bangladesh').slice(0, 15);

  // Generate QR on mount or param change
  useEffect(() => {
    let isMounted = true;
    createBanglaQRDataUrl({
      merchantName,
      merchantId,
      terminalId,
      amount,
      referenceNo: invoiceNo,
      isDynamic: true,
      city: resolvedCity,
      categoryCode: '8211',
    }, 280).then((url) => {
      if (isMounted) setQrDataUrl(url);
    });

    return () => {
      isMounted = false;
    };
  }, [amount, invoiceNo, merchantName, merchantId, terminalId, resolvedCity]);

  // Countdown timer for dynamic invoice
  useEffect(() => {
    if (isPaid || timeLeft <= 0) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isPaid, timeLeft]);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    const bnNums = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    const toBn = (num: number) =>
      num
        .toString()
        .padStart(2, '0')
        .split('')
        .map((d) => bnNums[parseInt(d, 10)] || d)
        .join('');
    return `${toBn(mins)}:${toBn(secs)}`;
  };

  const handleCopyPayload = () => {
    const payload = generateBanglaQRPayload({
      merchantName,
      merchantId,
      terminalId,
      amount,
      referenceNo: invoiceNo,
      isDynamic: true,
      city: resolvedCity,
      categoryCode: '8211',
    });
    navigator.clipboard.writeText(payload);
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 2000);
  };

  const [manualTrxId, setManualTrxId] = useState('');
  const [trxError, setTrxError] = useState('');

  const handleConfirmTrxPayment = () => {
    const cleanTrx = manualTrxId.trim();
    if (cleanTrx.length < 4 || !/^[A-Za-z0-9_-]{4,40}$/.test(cleanTrx)) {
      setTrxError('সঠিক ট্রানজেকশন আইডি (কমপক্ষে ৪ অক্ষর, ইংরেজি অক্ষর বা সংখ্যা) দিন।');
      return;
    }
    setTrxError('');
    const wallet = BANGLA_QR_SUPPORTED_APPS.find((w) => w.id === selectedSimWallet)?.nameBn || 'বাংলা কিউআর';

    if (onPaymentSuccess) {
      const accepted = onPaymentSuccess({
        transactionId: cleanTrx,
        amount,
        method: 'BanglaQR',
        wallet,
        timestamp: new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }),
      });
      if (accepted === false) {
        return;
      }
    }
    setIsPaid(true);
    setPaidTxnId(cleanTrx);
  };

  const handleRefreshQR = () => {
    setTimeLeft(300);
    setIsPaid(false);
    createBanglaQRDataUrl({
      merchantName,
      merchantId,
      terminalId,
      amount,
      referenceNo: invoiceNo,
      isDynamic: true,
      city: resolvedCity,
      categoryCode: '8211',
    }, 280).then((url) => setQrDataUrl(url));
  };

  return (
    <div
      className={`bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-6 shadow-xl relative overflow-hidden ${className}`}
    >
      {/* Bangladesh Bank Bangla QR Official Top Ribbon */}
      <div className="absolute top-0 inset-x-0 bg-gradient-to-r from-emerald-800 via-teal-700 to-rose-700 h-2" />

      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-4 pb-4 border-b border-slate-100 dark:border-slate-700">
        <div className="flex items-center gap-3">
          {/* Bangladesh Bank & Bangla QR Emblem */}
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-emerald-700 to-teal-900 text-white flex flex-col items-center justify-center p-1 shadow-md border-2 border-emerald-500/30">
            <span className="text-[9px] font-black uppercase tracking-tight text-amber-300">
              BANGLA
            </span>
            <div className="w-6 h-6 rounded-full bg-rose-600 flex items-center justify-center my-0.5 border border-white/50">
              <span className="text-[9px] font-extrabold text-white">কিউআর</span>
            </div>
            <span className="text-[7px] text-emerald-200 font-bold">বাংলাদেশ ব্যাংক</span>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                বাংলা কিউআর (Bangla QR)
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                জাতীয় স্ট্যান্ডার্ড
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              যেকোনো ব্যাংক বা এমএফএস (বিকাশ, নগদ, সেলফিন) অ্যাপ দিয়ে স্ক্যান করে পরিশোধ করুন
            </p>
          </div>
        </div>

        {/* Validity Timer Badge */}
        {!isPaid && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-bold shrink-0">
            <Clock className="w-3.5 h-3.5 animate-spin-slow" />
            <span>বৈধতা: {formatTimer(timeLeft)}</span>
            {timeLeft <= 0 && (
              <button
                onClick={handleRefreshQR}
                className="ml-1 p-1 hover:bg-amber-200 dark:hover:bg-amber-900 rounded-md text-amber-900 cursor-pointer"
                title="নতুন কিউআর তৈরি করুন"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {isPaid ? (
        <div className="py-8 text-center space-y-4">
          <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center animate-bounce shadow-lg border-4 border-emerald-300">
            <CheckCircle2 className="w-12 h-12" />
          </div>
          <div>
            <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-600 text-white shadow-xs">
              পেমেন্ট সফলভাবে গৃহীত হয়েছে!
            </span>
            <h4 className="text-xl font-black text-slate-900 dark:text-white mt-2">
              ৳{amount.toLocaleString('bn-BD')} পরিশোধিত
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              ট্রানজ্যাকশন আইডি (TxnID):{' '}
              <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                {paidTxnId}
              </strong>
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              ইনভয়েস: {invoiceNo} | শিক্ষার্থী: {studentName} (রোল: {studentRoll})
            </p>
          </div>

          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800 max-w-sm mx-auto text-xs text-emerald-900 dark:text-emerald-300">
            স্বয়ংক্রিয়ভাবে ডিজিটাল মানি রিসিট প্রস্তুত ও ক্যাশবুক এন্ট্রি সম্পন্ন হয়েছে।
          </div>

          <button
            onClick={handleRefreshQR}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-2"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>নতুন পেমেন্ট গ্রহণ করুন</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          {/* QR Code Presentation Column */}
          <div className="md:col-span-6 flex flex-col items-center justify-center text-center">
            {/* Visual Authentic Bangla QR Container */}
            <div className="p-3 rounded-3xl bg-gradient-to-b from-emerald-50 to-white dark:from-slate-900 dark:to-slate-800 border-2 border-emerald-500/40 shadow-inner relative group">
              {/* QR Image with subtle center emblem */}
              <div className="relative bg-white p-2 rounded-2xl shadow-md overflow-hidden">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Bangla QR Code"
                    className="w-56 h-56 object-contain block mx-auto"
                  />
                ) : (
                  <div className="w-56 h-56 flex items-center justify-center bg-slate-100 rounded-xl animate-pulse">
                    <QrCode className="w-12 h-12 text-slate-400" />
                  </div>
                )}

                {/* Center Badge Overlap for authentic Bangla QR feel */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-10 h-10 rounded-full bg-white shadow-md border-2 border-emerald-600 flex flex-col items-center justify-center p-0.5">
                    <div className="w-4 h-4 rounded-full bg-rose-600 flex items-center justify-center">
                      <span className="text-[6px] font-black text-white">কিউআর</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bangla QR Official Footer Tagline */}
              <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] font-black text-emerald-800 dark:text-emerald-300">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                <span>বাংলা কিউআর • বাংলাদেশ ব্যাংক</span>
              </div>
            </div>

            {/* Quick Actions underneath QR */}
            <div className="flex items-center gap-2 mt-3">
              <button
                type="button"
                onClick={handleCopyPayload}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-[11px] font-bold flex items-center gap-1.5 hover:bg-slate-100 cursor-pointer"
                title="কিউআর পে-লোড কপি করুন"
              >
                <Copy className="w-3 h-3 text-emerald-600" />
                <span>{copiedPayload ? 'কপি হয়েছে!' : 'পে-লোড কপি'}</span>
              </button>

              {qrDataUrl && (
                <a
                  href={qrDataUrl}
                  download={`BanglaQR-${invoiceNo}.png`}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-[11px] font-bold flex items-center gap-1.5 hover:bg-slate-100 cursor-pointer"
                  title="কিউআর ছবি ডাউনলোড"
                >
                  <Download className="w-3 h-3 text-emerald-600" />
                  <span>ডাউনলোড</span>
                </a>
              )}

              {onOpenStandeeModal && (
                <button
                  type="button"
                  onClick={onOpenStandeeModal}
                  className="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1.5 hover:bg-emerald-100 cursor-pointer"
                  title="কাউন্টার স্ট্যান্ডি খুলুন"
                >
                  <Printer className="w-3 h-3" />
                  <span>কাউন্টার স্ট্যান্ডি</span>
                </button>
              )}
            </div>
          </div>

          {/* Details & Simulation Column */}
          <div className="md:col-span-6 space-y-4">
            {/* Institution Isolation Assurance Banner */}
            {institutionName && (
              <div className="p-3 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/30 rounded-2xl border border-blue-200 dark:border-blue-800/80 text-xs text-blue-950 dark:text-blue-200 flex items-center justify-between gap-2 shadow-2xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0 animate-ping" />
                  <div className="truncate">
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold block uppercase">নির্দিষ্ট প্রাপক প্রতিষ্ঠান</span>
                    <strong className="text-xs truncate block font-bold">{institutionName}</strong>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200 text-[10px] font-black shrink-0 border border-blue-300 dark:border-blue-700">
                  আইসোলেটেড একাউন্ট
                </span>
              </div>
            )}

            {/* Amount & Invoice Box */}
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-500 dark:text-slate-400">পরিশোধের পরিমাণ:</span>
                <span className="font-mono font-black text-2xl text-emerald-700 dark:text-emerald-300">
                  ৳{amount.toLocaleString('bn-BD')}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs pt-2 border-t border-emerald-200 dark:border-emerald-800/60">
                <span className="text-slate-500">ইনভয়েস / রশিদ নং:</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                  {invoiceNo}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-500">শিক্ষার্থী ও রোল:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {studentName} (রোল: {studentRoll})
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-500">মার্চেন্ট আইডি (MID):</span>
                <span className="font-mono text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                  {merchantId} ({terminalId})
                </span>
              </div>
              {bankName && (
                <div className="flex justify-between items-center text-xs pt-1 border-t border-emerald-100 dark:border-emerald-900/50">
                  <span className="text-slate-500">মার্চেন্ট ব্যাংক:</span>
                  <span className="font-medium text-[11px] text-slate-700 dark:text-slate-300 text-right">
                    {bankName} {bankAccountNo && `• হিসাব: ${bankAccountNo}`}
                  </span>
                </div>
              )}
            </div>

            {/* Step-by-Step Instructions */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-xs space-y-2">
              <h5 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
                <span>মোবাইল অ্যাপ দিয়ে পরিশোধ করার নিয়ম:</span>
              </h5>
              <ol className="list-decimal list-inside text-[11px] text-slate-600 dark:text-slate-400 space-y-1 leading-relaxed">
                <li>আপনার ফোনের <strong>বিকাশ, নগদ, সেলফিন বা ব্যাংক অ্যাপ</strong> খুলুন।</li>
                <li><strong>'স্ক্যান কিউআর'</strong> অথবা <strong>'বাংলা কিউআর'</strong> চাপুন।</li>
                <li>উপরের কিউআর কোড স্ক্যান করে আপনার গোপন পিন দিয়ে নিশ্চিত করুন।</li>
                <li>পেমেন্ট সফল হলে স্বয়ংক্রিয়ভাবে মানি রিসিট প্রস্তুত হবে।</li>
              </ol>
            </div>

            {/* Authentic TrxID Confirmation Block (Cashier / Counter Mode) */}
            {showSimulatePayButton && (
              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-100 to-emerald-50 dark:from-slate-900 dark:to-emerald-950/20 border border-emerald-300 dark:border-emerald-800/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>স্ক্যান পরবর্তী পেমেন্ট নিশ্চিতকরণ (TrxID):</span>
                  </span>
                  <span className="text-[10px] text-emerald-700 font-bold bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 rounded-md">
                    যাচাইকৃত আদায়
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {BANGLA_QR_SUPPORTED_APPS.slice(0, 4).map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => setSelectedSimWallet(app.id)}
                      className={`p-1.5 rounded-xl text-center text-[10px] font-black transition-all cursor-pointer border ${
                        selectedSimWallet === app.id
                          ? 'border-emerald-600 ring-2 ring-emerald-500/20 bg-white dark:bg-slate-800 text-emerald-900 dark:text-emerald-200'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 text-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {app.nameBn}
                    </button>
                  ))}
                </div>

                <div>
                  <input
                    type="text"
                    value={manualTrxId}
                    onChange={(e) => {
                      setManualTrxId(e.target.value);
                      if (trxError) setTrxError('');
                    }}
                    placeholder="অভিভাবকের অ্যাপ থেকে প্রাপ্ত TrxID / রেফারেন্স লিখুন..."
                    maxLength={40}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-emerald-600"
                  />
                  {trxError && (
                    <p className="text-[10px] font-semibold text-rose-600 mt-1">{trxError}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleConfirmTrxPayment}
                  disabled={timeLeft <= 0 || manualTrxId.trim().length < 4}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {BANGLA_QR_SUPPORTED_APPS.find((w) => w.id === selectedSimWallet)?.nameBn || 'বাংলা কিউআর'} TrxID দিয়ে পেমেন্ট নিশ্চিত করুন (৳{amount})
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Supported Banking & MFS Ecosystem Ribbon */}
      <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-700">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            সাপোর্টেড ব্যাংক ও এমএফএস ওয়ালেট (Any Bank / MFS App):
          </span>
          <span className="text-[10px] text-emerald-600 font-bold">
            বাংলাদেশ ব্যাংক অনুমোদিত সর্বজনীন ইন্টারঅপারেবল কিউআর
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {BANGLA_QR_SUPPORTED_APPS.map((app) => (
            <div
              key={app.id}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 text-[10px] font-bold text-slate-700 dark:text-slate-300"
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: app.brandColor }}
              />
              <span>{app.nameBn}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
