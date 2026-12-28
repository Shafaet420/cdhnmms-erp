import React, { useRef } from 'react';
import { X, Printer } from 'lucide-react';

interface PrintPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  landscape?: boolean;
  children: React.ReactNode;
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  isOpen,
  onClose,
  title,
  landscape = false,
  children,
}) => {
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    import('../../utils/printUtils').then(({ printElement }) => printElement(printRef.current, title));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 animate-in fade-in duration-200">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />

      <div
        className={`relative w-full ${
          landscape ? 'max-w-[1200px]' : 'max-w-5xl'
        } max-h-[94dvh] bg-slate-100 dark:bg-slate-900 rounded-2xl shadow-2xl flex flex-col border border-slate-200 dark:border-slate-700 overflow-hidden`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-4 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 shrink-0 no-print">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-lg font-bold text-slate-900 dark:text-white truncate">প্রিন্ট প্রিভিউ: {title}</h2>
            <p className="text-[11px] sm:text-xs text-slate-500 hidden sm:block">প্রিন্ট করার পূর্বে সবকিছু ঠিক আছে কিনা যাচাই করুন</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handlePrint()}
              className="px-3.5 sm:px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 hover:bg-emerald-700 transition-colors shadow-sm cursor-pointer active:scale-95"
            >
              <Printer className="w-4 h-4" />
              প্রিন্ট করুন
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 dark:hover:text-slate-300 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Preview Area */}
        <div className="flex-1 overflow-auto p-3 sm:p-6 bg-slate-100/50 dark:bg-slate-950">
          <div
            className={`mx-auto bg-white shadow-md border border-slate-200 transition-all w-full ${
              landscape ? 'max-w-[305mm]' : 'max-w-[215mm]'
            } min-w-0 overflow-x-auto`}
          >
            {/* The ref container that gets printed */}
            <div ref={printRef} className="w-full min-w-0 h-full bg-white print:p-0 p-4 sm:p-6">
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
