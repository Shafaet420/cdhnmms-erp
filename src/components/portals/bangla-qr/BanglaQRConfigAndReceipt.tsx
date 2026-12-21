import React from 'react';
import { Sliders, Save, Printer, X } from 'lucide-react';
import { printElement } from '../../../utils/printUtils';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import { BanglaQRMerchantConfig } from './BanglaQRHeaderAndTenantBar';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface BanglaQRConfigTabProps {
  merchantConfig: BanglaQRMerchantConfig;
  setMerchantConfig: React.Dispatch<React.SetStateAction<BanglaQRMerchantConfig>>;
  onSaveConfig: (e: React.FormEvent) => void | Promise<void>;
}

export const BanglaQRConfigTab: React.FC<BanglaQRConfigTabProps> = ({
  merchantConfig,
  setMerchantConfig,
  onSaveConfig,
}) => {
  const { isSubmitting, runWithLock } = useSubmitLock();

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runWithLock(() => onSaveConfig(e));
  };

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6">
      <div className="pb-4 border-b border-slate-100 dark:border-slate-700">
        <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Sliders className="w-5 h-5 text-emerald-600" />
          <span>বাংলা কিউআর মার্চেন্ট ও ব্যাংক একাউন্ট কনফিগারেশন</span>
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          বাংলাদেশ ব্যাংক এবং আপনার অধিভুক্ত সেটেলমেন্ট ব্যাংকের তথ্যসমূহ প্রদান করুন।
        </p>
      </div>

      <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              মার্চেন্ট নাম (বাংলা):
            </label>
            <input
              type="text"
              value={merchantConfig.merchant_name_bn}
              onChange={(e) =>
                setMerchantConfig({ ...merchantConfig, merchant_name_bn: e.target.value })
              }
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
              required
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              মার্চেন্ট নাম (English ASCII):
            </label>
            <input
              type="text"
              value={merchantConfig.merchant_name_en}
              onChange={(e) =>
                setMerchantConfig({ ...merchantConfig, merchant_name_en: e.target.value })
              }
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              বাংলা কিউআর মার্চেন্ট আইডি (MID):
            </label>
            <input
              type="text"
              value={merchantConfig.merchant_id}
              onChange={(e) =>
                setMerchantConfig({ ...merchantConfig, merchant_id: e.target.value })
              }
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold"
              required
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              টার্মিনাল আইডি (TID):
            </label>
            <input
              type="text"
              value={merchantConfig.terminal_id}
              onChange={(e) =>
                setMerchantConfig({ ...merchantConfig, terminal_id: e.target.value })
              }
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              মার্চেন্ট ক্যাটাগরি কোড (MCC):
            </label>
            <input
              type="text"
              value={merchantConfig.merchant_category_code}
              readOnly
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              অধিভুক্ত ব্যাংক (Acquiring Bank):
            </label>
            <input
              type="text"
              value={merchantConfig.acquiring_bank}
              onChange={(e) =>
                setMerchantConfig({ ...merchantConfig, acquiring_bank: e.target.value })
              }
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-semibold"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              ব্যাংক হিসাব নম্বর (Settlement A/C):
            </label>
            <input
              type="text"
              value={merchantConfig.bank_account_no}
              onChange={(e) =>
                setMerchantConfig({ ...merchantConfig, bank_account_no: e.target.value })
              }
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              রাউটিং নম্বর (Routing No):
            </label>
            <input
              type="text"
              value={merchantConfig.routing_no}
              onChange={(e) =>
                setMerchantConfig({ ...merchantConfig, routing_no: e.target.value })
              }
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
            />
          </div>
        </div>

        <div className="pt-2">
          <ActionSubmitButton
            isSubmitting={isSubmitting}
            label="মার্চেন্ট সেটিংস সংরক্ষণ করুন"
            loadingLabel="সংরক্ষণ হচ্ছে..."
            icon={<Save className="w-4 h-4" />}
            className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs cursor-pointer"
          />
        </div>
      </form>
    </div>
  );
};

interface BanglaQRReceiptModalProps {
  isOpen: boolean;
  invoice: any;
  className: string;
  onClose: () => void;
}

export const BanglaQRReceiptModal: React.FC<BanglaQRReceiptModalProps> = ({
  isOpen,
  invoice,
  className,
  onClose,
}) => {
  if (!isOpen || !invoice) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50">
          <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <Printer className="text-emerald-600" />
            বাংলা কিউআর মানি রিসিট প্রস্তুত
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                printElement(
                  (document.querySelector('#bangla-qr-receipt-modal .print-area') as HTMLElement) ||
                    document.getElementById('bangla-qr-receipt-modal'),
                  `Fee Receipt - ${invoice?.invoice_no || ''}`
                )
              }
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
              title="রিসিট প্রিন্ট / ডাউনলোড"
            >
              <Printer size={14} />
              <span>প্রিন্ট / PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors text-slate-500 cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div id="bangla-qr-receipt-modal" className="flex-1 p-3 sm:p-6 overflow-y-auto overflow-x-auto bg-slate-100/50 dark:bg-slate-900">
          <DocumentRenderer
            documentType="Fee Receipt"
            data={{
              ...invoice,
              class_name: className,
            }}
          />
        </div>
      </div>
    </div>
  );
};
