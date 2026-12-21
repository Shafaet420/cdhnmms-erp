import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Safe dialog fallbacks to prevent SecurityError in sandboxed iframes
if (typeof window !== 'undefined') {
  // Suppress opaque cross-origin "Script error." noise (e.g., browser extensions, external fonts/iframes)
  window.addEventListener(
    'error',
    (event: ErrorEvent) => {
      if (
        event.message === 'Script error.' ||
        event.message === 'Script error' ||
        (!event.filename && !event.error && event.lineno === 0)
      ) {
        event.stopImmediatePropagation();
        event.preventDefault();
        return false;
      }
      if (
        typeof event.message === 'string' &&
        (event.message.includes('ResizeObserver loop') ||
          event.message.includes('publickey-credentials') ||
          event.message.includes('WebSocket closed without opened') ||
          event.message.includes('failed to connect to websocket'))
      ) {
        event.stopImmediatePropagation();
        event.preventDefault();
        return false;
      }
    },
    true
  );

  window.addEventListener(
    'unhandledrejection',
    (event: PromiseRejectionEvent) => {
      const reasonStr = String(event.reason?.message || event.reason || '');
      if (
        reasonStr === 'Script error.' ||
        reasonStr === 'Script error' ||
        reasonStr.includes('publickey-credentials') ||
        reasonStr.includes('ResizeObserver loop') ||
        reasonStr.includes('WebSocket closed without opened') ||
        reasonStr.includes('failed to connect to websocket')
      ) {
        event.stopImmediatePropagation();
        event.preventDefault();
      }
    },
    true
  );

  try {
    const origConsoleError = window.console?.error?.bind(window.console);
    if (origConsoleError) {
      window.console.error = (...args: any[]) => {
        const combined = args
          .map((a) => String(a?.message || a?.stack || a || ''))
          .join(' ')
          .trim();
        if (
          combined === 'Script error.' ||
          combined === 'Script error' ||
          combined.includes('WebSocket closed without opened') ||
          combined.includes('failed to connect to websocket') ||
          combined.includes('@vite/client') ||
          combined.includes('Failed to sync institution to server API')
        ) {
          return;
        }
        origConsoleError(...args);
      };
    }
  } catch {}

  try {
    const originalConfirm = window.confirm?.bind(window);
    window.confirm = (msg?: string) => {
      try {
        if (originalConfirm) {
          const res = originalConfirm(msg);
          return Boolean(res);
        }
      } catch {
        return false;
      }
      return false;
    };
  } catch {}

  try {
    const originalAlert = window.alert?.bind(window);
    window.alert = (msg?: any) => {
      try {
        if (originalAlert) originalAlert(msg);
      } catch {
        console.warn('Sandbox blocked window.alert:', msg);
      }
    };
  } catch {}

  try {
    const originalPrompt = window.prompt?.bind(window);
    window.prompt = (msg?: string, _defaultText?: string) => {
      try {
        if (originalPrompt) return originalPrompt(msg, _defaultText);
      } catch {
        console.warn('Sandbox blocked window.prompt:', msg);
      }
      return _defaultText || '';
    };
  } catch {}
  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let reloadingForSwUpdate = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || reloadingForSwUpdate) return;
        try {
          if (window.sessionStorage?.getItem('cdhnms_sw_reloaded') === '1') return;
          window.sessionStorage?.setItem('cdhnms_sw_reloaded', '1');
        } catch {}
        reloadingForSwUpdate = true;
        window.location.reload();
      });
      window.setTimeout(() => {
        try {
          window.sessionStorage?.removeItem('cdhnms_sw_reloaded');
        } catch {}
      }, 15000);
    }
  } catch {}
}

createRoot(document.getElementById('root')!).render(<App />);

