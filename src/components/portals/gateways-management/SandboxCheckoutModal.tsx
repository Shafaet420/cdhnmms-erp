import React, { useState, useEffect } from 'react';
import { Institution, PaymentGatewayConfig } from '../../../types';
import { BanglaQRCodeDisplay } from '../../common/BanglaQRCodeDisplay';
import { CheckCircle2 } from 'lucide-react';

interface SandboxCheckoutModalProps {
  gateway: PaymentGatewayConfig;
  selectedInstitution: Institution;
  institution: Institution;
  onOpenStandeeModal: () => void;
  showToast: (msg: string, type?: any) => void;
  onClose: () => void;
}

export const SandboxCheckoutModal: React.FC<SandboxCheckoutModalProps> = ({
  gateway: simulatedGateway,
  selectedInstitution,
  institution,
  onOpenStandeeModal,
  showToast,
  onClose,
}) => {
  const [simulatedStep, setSimulatedStep] = useState<'input_mobile' | 'input_otp' | 'input_pin' | 'success'>('input_mobile');
  const [simMobile, setSimMobile] = useState(selectedInstitution.phone || '');
  const [simOTP, setSimOTP] = useState('');
  const [simPIN, setSimPIN] = useState('');
  const [simAmount] = useState(500);

  useEffect(() => {
    setSimMobile(selectedInstitution.phone || '');
    setSimulatedStep('input_mobile');
    setSimOTP('');
    setSimPIN('');
  }, [simulatedGateway, selectedInstitution.phone]);

  const handleSimulatePaymentProcess = () => {
    if (simulatedStep === 'input_mobile') {
      setSimulatedStep('input_otp');
    } else if (simulatedStep === 'input_otp') {
      setSimulatedStep('input_pin');
    } else if (simulatedStep === 'input_pin') {
      setSimulatedStep('success');
      showToast(
        `স্যান্ডবক্স টেস্ট: ৳${simAmount} সফলভাবে প্রসেস হয়েছে! ট্রানজ্যাকশন আইডি: TXN-SIM-${Date.now().toString().slice(-6)}`,
        'success'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      {simulatedGateway.provider === 'BanglaQR' ? (
        <div className="w-full max-w-xl my-8">
          <div className="flex justify-end mb-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-full bg-slate-800 text-white hover:bg-slate-700 text-xs font-bold"
            >
              ✕ বন্ধ করুন
            </button>
          </div>
          <BanglaQRCodeDisplay
            amount={simAmount}
            invoiceNo={`TEST-INV-${Date.now().toString().slice(-4)}`}
            studentName="পরীক্ষামূলক শিক্ষার্থী"
            studentRoll="০১"
            merchantName={selectedInstitution.name_en || institution.name_en || 'EDUCATIONAL INSTITUTION'}
            merchantId={simulatedGateway.merchant_id || `BANGLA-QR-${selectedInstitution.code || 'INST'}`}
            terminalId={simulatedGateway.terminal_id?.trim() || 'TID-01'}
            onOpenStandeeModal={() => {
              onClose();
              onOpenStandeeModal();
            }}
            onPaymentSuccess={(info) => {
              showToast(
                `বাংলা কিউআর টেস্ট পেমেন্ট সফল! ট্রানজ্যাকশন আইডি: ${info.transactionId}`,
                'success'
              );
            }}
          />
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700">
          {/* Gateway Brand Header */}
          <div
            className={`p-5 text-white flex items-center justify-between ${
              simulatedGateway.provider === 'bKash'
                ? 'bg-rose-600'
                : simulatedGateway.provider === 'Nagad'
                ? 'bg-amber-600'
                : 'bg-blue-600'
            }`}
          >
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded">
                Sandbox Checkout Simulation
              </span>
              <h3 className="text-xl font-black mt-1">
                {simulatedGateway.provider} Payment
              </h3>
            </div>
            <button
              onClick={onClose}
              className="p-1 text-white/80 hover:text-white rounded-full"
            >
              ✕
            </button>
          </div>

          {/* Modal Body */}
          <div className="p-6 space-y-4 text-xs">
            <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex justify-between items-center font-bold">
              <span className="text-slate-500">মার্চেন্ট:</span>
              <span className="font-mono">{selectedInstitution.name_bn}</span>
            </div>

            <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex justify-between items-center font-bold text-sm">
              <span className="text-slate-500">পেমেন্ট অংক:</span>
              <span className="font-mono text-emerald-600">৳{simAmount}</span>
            </div>

            {simulatedStep === 'input_mobile' && (
              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    আপনার {simulatedGateway.provider} একাউন্ট নম্বর দিন:
                  </label>
                  <input
                    type="text"
                    value={simMobile}
                    onChange={(e) => setSimMobile(e.target.value)}
                    className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 font-mono text-center font-bold text-sm tracking-wider"
                    placeholder="01XXXXXXXXX"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSimulatePaymentProcess}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
                >
                  পরবর্তী ধাপ (OTP পাঠান)
                </button>
              </div>
            )}

            {simulatedStep === 'input_otp' && (
              <div className="space-y-3">
                <div className="text-center text-slate-600 dark:text-slate-300">
                  <p className="text-[11px]">
                    {simMobile} নম্বরে একটি ওটিপি (OTP) পাঠানো হয়েছে:
                  </p>
                  <p className="font-mono text-xs font-bold text-emerald-600 mt-1">
                    (ডেমো ওটিপি: 123456)
                  </p>
                </div>
                <input
                  type="text"
                  value={simOTP}
                  onChange={(e) => setSimOTP(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 font-mono text-center font-black text-lg tracking-widest"
                  placeholder="123456"
                  maxLength={6}
                />
                <button
                  type="button"
                  onClick={handleSimulatePaymentProcess}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
                >
                  যাচাই করুন
                </button>
              </div>
            )}

            {simulatedStep === 'input_pin' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-center font-bold text-slate-700 dark:text-slate-300 mb-1">
                    গোপন পিন (PIN) নম্বর দিন:
                  </label>
                  <input
                    type="password"
                    value={simPIN}
                    onChange={(e) => setSimPIN(e.target.value)}
                    className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 font-mono text-center font-black text-lg tracking-widest"
                    placeholder="•••••"
                    maxLength={5}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSimulatePaymentProcess}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
                >
                  পেমেন্ট সম্পন্ন করুন
                </button>
              </div>
            )}

            {simulatedStep === 'success' && (
              <div className="text-center py-4 space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h4 className="text-base font-bold text-slate-900 dark:text-white">
                  স্যান্ডবক্স পেমেন্ট সফল!
                </h4>
                <p className="text-xs text-slate-500 font-mono">
                  TXN-SIM-{Date.now().toString().slice(-6)}
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs shadow-xs"
                >
                  বন্ধ করুন
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
