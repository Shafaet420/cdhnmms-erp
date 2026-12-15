import React, { useRef, useState, useEffect } from 'react';
import { useERP } from '../../context/ERPContext';
import { createBanglaQRDataUrl, BANGLA_QR_SUPPORTED_APPS } from '../../utils/banglaQR';
import { printElement } from '../../utils/printUtils';
import {
  Printer,
  X,
  ShieldCheck,
  Building2,
  QrCode,
  AlertTriangle,
} from 'lucide-react';

export interface BanglaQRStandeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  institutionId?: string;
}

export const BanglaQRStandeeModal: React.FC<BanglaQRStandeeModalProps> = ({
  isOpen,
  onClose,
  institutionId,
}) => {
  const { institution, institutions, getInstitutionPaymentGateways, currentUserRole, currentUserRoles = [] } = useERP();
  const printRef = useRef<HTMLDivElement>(null);

  const isSuperAdmin = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');

  const [selectedInstId, setSelectedInstId] = useState<string>(() => {
    return isSuperAdmin ? (institutionId || institution.id || 'inst-001') : institution.id;
  });
  const [qrUrl, setQrUrl] = useState<string>('');

  useEffect(() => {
    if (!isSuperAdmin) {
      setSelectedInstId(institution.id);
    } else if (institutionId) {
      setSelectedInstId(institutionId);
    } else if (institution?.id) {
      setSelectedInstId(institution.id);
    }
  }, [institutionId, institution?.id, isOpen, isSuperAdmin]);

  const targetInst = institutions.find((i) => i.id === selectedInstId) || institution;
  const instGateways = getInstitutionPaymentGateways(selectedInstId);
  const banglaQRGateway = instGateways.find((g) => g.provider === 'BanglaQR');
  const configuredMerchantId = banglaQRGateway?.merchant_id?.trim() || '';
  const merchantId = configuredMerchantId || `BANGLA-QR-${targetInst?.code || 'INST'}`;
  const terminalId = banglaQRGateway?.terminal_id?.trim() || 'TID-01';
  const bankName = banglaQRGateway?.bank_name?.trim() || '';
  const bankAccountNo = banglaQRGateway?.bank_account_no?.trim() || '';
  const isGatewayConfigured = Boolean(configuredMerchantId && bankAccountNo);

  useEffect(() => {
    if (!isOpen) return;
    if (!isGatewayConfigured) {
      setQrUrl('');
      return;
    }
    const resolvedCity = (targetInst.address_en?.split(',').pop()?.trim() || 'Bangladesh').slice(0, 15);
    createBanglaQRDataUrl(
      {
        merchantName: targetInst.name_en || 'Educational Institution',
        merchantId: configuredMerchantId,
        terminalId,
        city: resolvedCity,
        categoryCode: '8211',
        isDynamic: false, // Static standee for counter
      },
      360
    ).then((url) => setQrUrl(url));
  }, [isOpen, isGatewayConfigured, selectedInstId, targetInst, configuredMerchantId, terminalId]);

  const handlePrint = () => {
    if (!isGatewayConfigured) return;
    printElement(printRef.current, `Bangla-QR-Standee-${targetInst.code || 'INST'}`);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col my-auto max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Bar */}
        <div className="p-4 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white leading-tight">
                বাংলা কিউআর কাউন্টার ডিসপ্লে স্ট্যান্ডি
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                প্রতিষ্ঠান-আইসোলেটেড এক্রিলিক ডেস্ক স্ট্যান্ডি প্রিন্টার
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Institution Switcher (Super Admin Only) */}
            {isSuperAdmin && institutions.length > 1 && (
              <select
                value={selectedInstId}
                onChange={(e) => setSelectedInstId(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 max-w-[200px] truncate"
                title="প্রতিষ্ঠান পরিবর্তন করুন (সুপার অ্যাডমিন)"
              >
                {institutions.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name_bn}
                  </option>
                ))}
              </select>
            )}

            <button
              onClick={handlePrint}
              disabled={!isGatewayConfigured}
              title={!isGatewayConfigured ? 'আগে পেমেন্ট গেটওয়ে সেটিংস থেকে মার্চেন্ট আইডি ও ব্যাংক হিসাব নম্বর সংরক্ষণ করুন' : 'স্ট্যান্ডি প্রিন্ট করুন'}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center gap-2 shadow-xs transition-all cursor-pointer shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট করুন</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Unconfigured BanglaQR Warning Banner */}
        {!isGatewayConfigured && (
          <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>সতর্কতা:</strong> এই প্রতিষ্ঠানের জন্য বাংলা কিউআর মার্চেন্ট আইডি বা ব্যাংক হিসাব নম্বর এখনো সেট করা হয়নি। কাউন্টারে প্রিন্ট করে বসানোর আগে <strong>পেমেন্ট গেটওয়ে সেটিংস</strong> থেকে আসল তথ্য সংরক্ষণ করুন।
            </p>
          </div>
        )}

        {/* Printable Standee Sheet */}
        <div className="p-6 bg-slate-200/60 dark:bg-slate-950 overflow-y-auto max-h-[80vh] flex justify-center">
          <div
            ref={printRef}
            className="w-full max-w-[480px] bg-white text-slate-900 rounded-3xl p-8 border-4 border-emerald-700 shadow-2xl relative overflow-hidden"
            style={{ minHeight: '680px' }}
          >
            {/* Top Ornamental Edge */}
            <div className="absolute top-0 inset-x-0 h-3 bg-gradient-to-r from-emerald-800 via-rose-600 to-emerald-800" />

            {/* Institution Brand Header */}
            <div className="text-center pt-2 pb-4 border-b-2 border-emerald-100">
              <div className="flex justify-center items-center gap-2 mb-1.5">
                {targetInst.logo_url ? (
                  <img
                    src={targetInst.logo_url}
                    alt={targetInst.name_bn}
                    className="w-12 h-12 rounded-full object-cover border border-emerald-500"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-emerald-800 text-white flex items-center justify-center font-black">
                    <Building2 className="w-6 h-6" />
                  </div>
                )}
              </div>
              <h2 className="text-xl font-black text-emerald-950 leading-tight">
                {targetInst.name_bn}
              </h2>
              <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wide">
                {targetInst.name_en || 'EDUCATIONAL INSTITUTION'}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {targetInst.address_bn || targetInst.address || 'বাংলাদেশ'} • কোড: {targetInst.code} • ফোন: {targetInst.phone}
              </p>
            </div>

            {/* Official Bangladesh Bank Bangla QR Banner */}
            <div className="my-5 p-3 rounded-2xl bg-gradient-to-r from-emerald-800 via-teal-800 to-emerald-900 text-white text-center shadow-md">
              <div className="flex items-center justify-center gap-2 mb-1">
                <div className="w-7 h-7 rounded-full bg-rose-600 flex items-center justify-center border border-white">
                  <span className="text-[10px] font-black">কিউআর</span>
                </div>
                <span className="text-lg font-black tracking-wide">
                  বাংলা কিউআর (BANGLA QR)
                </span>
              </div>
              <p className="text-[11px] text-emerald-100 font-bold">
                বাংলাদেশ ব্যাংক অনুমোদিত জাতীয় সর্বজনীন পেমেন্ট কিউআর
              </p>
              <p className="text-[10px] text-emerald-200 mt-0.5">
                যেকোনো ব্যাংক বা মোবাইল ব্যাংকিং অ্যাপ দিয়ে স্ক্যান করে ফি পরিশোধ করুন
              </p>
            </div>

            {/* Centered Large QR Code */}
            <div className="flex flex-col items-center justify-center py-2">
              <div className="p-4 rounded-3xl bg-emerald-50/60 border-2 border-emerald-600 shadow-md relative">
                {!isGatewayConfigured ? (
                  <div className="w-56 h-56 flex flex-col items-center justify-center text-center p-4 bg-amber-50 rounded-2xl border border-dashed border-amber-400 text-amber-900">
                    <AlertTriangle className="w-10 h-10 text-amber-600 mb-2" />
                    <span className="text-xs font-extrabold">বাংলা কিউআর কনফিগার করা হয়নি</span>
                    <span className="text-[10px] text-amber-800 mt-1 leading-relaxed">
                      আসল মার্চেন্ট আইডি (MID) ও ব্যাংক হিসাব নম্বর সেভ করার পর স্ক্যানযোগ্য কিউআর ও প্রিন্ট চালু হবে।
                    </span>
                  </div>
                ) : qrUrl ? (
                  <>
                    <img
                      src={qrUrl}
                      alt="Bangla QR"
                      className="w-56 h-56 object-contain block mx-auto"
                    />
                    {/* Center Badge */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-12 h-12 rounded-full bg-white shadow-lg border-2 border-emerald-700 flex flex-col items-center justify-center p-0.5">
                        <div className="w-5 h-5 rounded-full bg-rose-600 flex items-center justify-center">
                          <span className="text-[7px] font-black text-white">কিউআর</span>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="w-56 h-56 flex items-center justify-center">
                    <QrCode className="w-16 h-16 text-emerald-600 animate-spin" />
                  </div>
                )}
              </div>

              {/* Tagline */}
              <div className="mt-2 text-center">
                <span className="text-xs font-black text-emerald-950 uppercase tracking-wider">
                  স্ক্যান করুন • ফি পরিশোধ করুন
                </span>
              </div>
            </div>

            {/* Merchant Account Details */}
            <div className="my-4 p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500 font-bold">মার্চেন্ট নাম:</span>
                <span className="font-bold text-slate-800">{targetInst.name_bn}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-bold">মার্চেন্ট আইডি (MID):</span>
                <span className="font-mono font-bold text-emerald-800">{merchantId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-bold">টার্মিনাল আইডি:</span>
                <span className="font-mono font-bold text-slate-700">{terminalId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-bold">সেটেলমেন্ট ব্যাংক:</span>
                <span className={`font-bold ${bankName ? 'text-slate-700' : 'text-amber-700'}`}>
                  {bankName || 'কনফিগার করা হয়নি'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-bold">হিসাব নম্বর:</span>
                <span className={`font-mono font-bold ${bankAccountNo ? 'text-slate-700' : 'text-amber-700 font-sans'}`}>
                  {bankAccountNo || 'কনফিগার করা হয়নি'}
                </span>
              </div>
            </div>

            {/* Anti-cross payment notice */}
            <div className="p-2 bg-emerald-50 rounded-xl border border-emerald-200 text-[10px] text-emerald-900 text-center font-bold">
              ✓ আইসোলেটেড পেমেন্ট ব্যবস্থা: এই কিউআরের অর্থ সরাসরি {targetInst.name_bn}-এর অ্যাকাউন্টে জমা হবে।
            </div>

            {/* Scanning Guide for Guardians */}
            <div className="mb-4 text-[10px] text-slate-700 space-y-1 bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100">
              <p className="font-bold text-emerald-900">অভিভাবকদের জন্য নির্দেশনা:</p>
              <p>১. আপনার বিকাশ, নগদ, সেলফিন বা যেকোনো ব্যাংকিং অ্যাপে প্রবেশ করুন।</p>
              <p>২. 'বাংলা কিউআর / স্ক্যান কিউআর' মেন্যু সিলেক্ট করে এই কোডটি স্ক্যান করুন।</p>
              <p>৩. টাকার পরিমাণ ও রেফারেন্সে শিক্ষার্থীর রোল/নাম লিখে পিন দিয়ে সম্পন্ন করুন।</p>
            </div>

            {/* Supported Wallets Row */}
            <div className="pt-3 border-t-2 border-emerald-100">
              <p className="text-[9px] font-bold text-center text-slate-400 uppercase tracking-widest mb-2">
                অনুমোদিত পেমেন্ট পার্টনার ও ওয়ালেট
              </p>
              <div className="grid grid-cols-5 gap-1 text-center">
                {BANGLA_QR_SUPPORTED_APPS.map((app) => (
                  <div
                    key={app.id}
                    className="p-1 rounded bg-slate-50 border border-slate-200 text-[9px] font-bold text-slate-700 truncate"
                  >
                    {app.nameBn}
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Security Mark */}
            <div className="mt-4 pt-2 text-center text-[9px] text-slate-400 flex items-center justify-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-600" />
              <span>বাংলাদেশ ব্যাংক ন্যাশনাল পেমেন্ট সুইচ বাংলাদেশ (NPSB) সুরক্ষিত</span>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-100 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
          <span className="text-slate-500">
            A4 অথবা A5 কাগজে কালার প্রিন্ট করে ক্যাশ কাউন্টারে অ্যাক্রিলিক ফ্রেমের ভিতর প্রদর্শন করুন।
          </span>
          <button
            onClick={handlePrint}
            disabled={!isGatewayConfigured}
            title={!isGatewayConfigured ? 'আগে পেমেন্ট গেটওয়ে সেটিংস থেকে মার্চেন্ট আইডি ও ব্যাংক হিসাব নম্বর সংরক্ষণ করুন' : 'স্ট্যান্ডি প্রিন্ট করুন'}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold flex items-center gap-2 cursor-pointer shadow-md"
          >
            <Printer className="w-4 h-4" />
            <span>প্রিন্ট করুন</span>
          </button>
        </div>
      </div>
    </div>
  );
};
