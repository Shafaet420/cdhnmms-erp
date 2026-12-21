import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Synchronous double-click guard + React loading state for async/sync form submits.
 * Uses a ref lock so even sub-millisecond rapid clicks cannot fire duplicate requests.
 */
export function useSubmitLock(minFeedbackMs = 220) {
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const runWithLock = useCallback(
    async <T,>(task: () => Promise<T> | T): Promise<T | undefined> => {
      if (inFlightRef.current) return undefined;
      inFlightRef.current = true;
      setIsSubmitting(true);
      const startedAt = Date.now();
      try {
        const result = await task();
        const elapsed = Date.now() - startedAt;
        if (minFeedbackMs > 0 && elapsed < minFeedbackMs) {
          await new Promise((resolve) => setTimeout(resolve, minFeedbackMs - elapsed));
        }
        return result;
      } finally {
        inFlightRef.current = false;
        if (mountedRef.current) {
          setIsSubmitting(false);
        }
      }
    },
    [minFeedbackMs]
  );

  return { isSubmitting, runWithLock };
}

interface ActionSubmitButtonProps {
  isSubmitting: boolean;
  label: string;
  loadingLabel?: string;
  icon?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  type?: 'submit' | 'button';
  onClick?: () => void;
  title?: string;
}

export const ActionSubmitButton: React.FC<ActionSubmitButtonProps> = ({
  isSubmitting,
  label,
  loadingLabel = 'সংরক্ষণ হচ্ছে...',
  icon,
  className = '',
  disabled = false,
  type = 'submit',
  onClick,
  title,
}) => (
  <button
    type={type}
    disabled={disabled || isSubmitting}
    aria-busy={isSubmitting}
    onClick={onClick}
    title={title}
    className={`inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] disabled:opacity-65 disabled:cursor-not-allowed ${className}`}
  >
    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : icon}
    <span>{isSubmitting ? loadingLabel : label}</span>
  </button>
);
