import React, { useState, useEffect } from 'react';
import { AlertTriangle, ShieldAlert, X, Loader2 } from 'lucide-react';

interface TypedConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  warningBullets?: string[];
  confirmPhrase: string;
  confirmButtonLabel: string;
  variant?: 'danger' | 'warning';
  isProcessing?: boolean;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}

export const TypedConfirmModal: React.FC<TypedConfirmModalProps> = ({
  isOpen,
  title,
  description,
  warningBullets,
  confirmPhrase,
  confirmButtonLabel,
  variant = 'danger',
  isProcessing = false,
  onConfirm,
  onClose,
}) => {
  const [typedValue, setTypedValue] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTypedValue('');
    }
  }, [isOpen, confirmPhrase]);

  if (!isOpen) return null;

  const isMatched = typedValue.trim().toUpperCase() === confirmPhrase.trim().toUpperCase();
  const isDanger = variant === 'danger';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMatched || isProcessing) return;
    await onConfirm();
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="typed-confirm-title"
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
        <div
          className={`px-6 py-4 flex items-center justify-between border-b ${
            isDanger ? 'bg-rose-50 border-rose-200' : 'bg-amber-50 border-amber-200'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isDanger ? 'bg-rose-600 text-white' : 'bg-amber-600 text-white'
              }`}
            >
              {isDanger ? <ShieldAlert className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
            </div>
            <h3
              id="typed-confirm-title"
              className={`text-base font-black ${isDanger ? 'text-rose-950' : 'text-amber-950'}`}
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-white/70 transition-colors disabled:opacity-50"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-sm font-medium text-slate-700 leading-relaxed">{description}</p>

          {Array.isArray(warningBullets) && warningBullets.length > 0 && (
            <ul
              className={`text-xs font-semibold space-y-1.5 p-3.5 rounded-2xl border ${
                isDanger
                  ? 'bg-rose-50/70 border-rose-200 text-rose-800'
                  : 'bg-amber-50/70 border-amber-200 text-amber-900'
              }`}
            >
              {warningBullets.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1 w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              নিশ্চিত করতে নিচে হুবহু লিখুন:{' '}
              <span className="font-mono font-black px-2 py-0.5 rounded bg-slate-100 text-slate-900 border border-slate-200 select-all">
                {confirmPhrase}
              </span>
            </label>
            <input
              type="text"
              value={typedValue}
              onChange={(e) => setTypedValue(e.target.value)}
              placeholder={confirmPhrase}
              autoFocus
              disabled={isProcessing}
              className="w-full px-3.5 py-2.5 text-sm font-mono font-bold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isProcessing}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors disabled:opacity-50"
            >
              বাতিল করুন
            </button>
            <button
              type="submit"
              disabled={!isMatched || isProcessing}
              className={`px-5 py-2.5 rounded-xl text-xs font-black text-white flex items-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                isDanger
                  ? 'bg-rose-600 hover:bg-rose-700 shadow-lg shadow-rose-600/20'
                  : 'bg-amber-600 hover:bg-amber-700 shadow-lg shadow-amber-600/20'
              }`}
            >
              {isProcessing && <Loader2 className="w-4 h-4 animate-spin" />}
              {confirmButtonLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
