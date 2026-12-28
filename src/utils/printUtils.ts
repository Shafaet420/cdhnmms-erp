import { escapeHtmlText, isSafeClientUrl } from './urlSanitizer';

function scrubPrintNode(root: HTMLElement) {
  root.querySelectorAll('script, iframe, object, embed, base, meta, style').forEach((node) => node.remove());
  const walk = [root, ...Array.from(root.querySelectorAll<HTMLElement>('*'))];
  for (const el of walk) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on') || name === 'srcdoc') {
        el.removeAttribute(attr.name);
        continue;
      }
      if ((name === 'href' || name === 'src' || name === 'xlink:href' || name === 'formaction') && attr.value) {
        const val = attr.value.trim();
        if (/^(javascript|vbscript):/i.test(val) || /^data:(text\/html|image\/svg\+xml)/i.test(val)) {
          el.removeAttribute(attr.name);
        }
      }
    }
  }
}

export const printElement = (element: HTMLElement | null, title: string = 'Document') => {
  if (!element) {
    window.print();
    return;
  }

  // If an outer modal wrapper (e.g. PrintPreviewModal) wrapping a single .print-area is passed, target .print-area directly
  let targetSource = element;
  if (
    !element.classList.contains('print-area') &&
    element.id !== 'bulk-print-canvas' &&
    element.querySelectorAll('.print-area').length === 1
  ) {
    const innerSheet = element.querySelector<HTMLElement>('.print-area');
    if (innerSheet) {
      targetSource = innerSheet;
    }
  }

  const isLandscape =
    targetSource.dataset?.printOrientation === 'landscape' ||
    Boolean(targetSource.querySelector('[data-print-orientation="landscape"]'));

  // Clone element while preserving its exact native dimensions and layout
  const clone = targetSource.cloneNode(true) as HTMLElement;
  if (clone.id === 'ude-render-canvas') {
    clone.style.transform = 'none';
  }
  clone.querySelectorAll<HTMLElement>('.erp-mobile-scale-viewport, .erp-mobile-scale-stage').forEach((el) => {
    el.style.transform = 'none';
    el.style.width = '';
    el.style.height = '';
    el.style.overflow = 'visible';
  });
  clone.querySelectorAll<HTMLElement>('.no-print').forEach((el) => {
    el.remove();
  });

  // Ensure all cloned images have their fully resolved absolute/data URLs from the live DOM
  const originalImages = Array.from(targetSource.querySelectorAll<HTMLImageElement>('img'));
  const clonedImages = Array.from(clone.querySelectorAll<HTMLImageElement>('img'));
  clonedImages.forEach((img, idx) => {
    const orig = originalImages[idx];
    if (orig) {
      const resolvedSrc = orig.currentSrc || orig.src || orig.getAttribute('src') || '';
      if (resolvedSrc && isSafeClientUrl(resolvedSrc, false)) {
        img.src = resolvedSrc;
      } else {
        img.removeAttribute('src');
      }
      if (orig.style.display === 'none') {
        img.style.display = 'none';
      }
    }
    img.loading = 'eager';
    img.decoding = 'sync';
  });

  // Strip executable elements and inline event handlers before injecting into print contexts
  scrubPrintNode(clone);

  // 1. Prepare direct-print root in main document (strictly hidden unless body.is-printing-element is set)
  let directRoot = document.getElementById('erp-direct-print-root');
  if (!directRoot) {
    directRoot = document.createElement('div');
    directRoot.id = 'erp-direct-print-root';
    directRoot.style.display = 'none';
    document.body.appendChild(directRoot);
  }
  directRoot.innerHTML = '';
  directRoot.appendChild(clone.cloneNode(true));

  const cleanupDirectPrint = () => {
    document.body.classList.remove('is-printing-element');
    const dynStyle = document.getElementById('erp-dynamic-print-orientation');
    if (dynStyle && dynStyle.parentNode) {
      dynStyle.parentNode.removeChild(dynStyle);
    }
    if (directRoot) {
      directRoot.style.display = 'none';
    }
  };

  if (isLandscape) {
    let dynStyle = document.getElementById('erp-dynamic-print-orientation') as HTMLStyleElement | null;
    if (!dynStyle) {
      dynStyle = document.createElement('style');
      dynStyle.id = 'erp-dynamic-print-orientation';
      document.head.appendChild(dynStyle);
    }
    dynStyle.textContent = '@media print { @page { size: A4 landscape; margin: 4mm; } }';
  } else {
    const staleStyle = document.getElementById('erp-dynamic-print-orientation');
    if (staleStyle && staleStyle.parentNode) {
      staleStyle.parentNode.removeChild(staleStyle);
    }
  }

  // 2. Prepare offscreen print iframe (using opacity: 0 instead of visibility: hidden so browser decodes all images)
  const existingIframe = document.getElementById('erp-print-iframe') as HTMLIFrameElement | null;
  if (existingIframe && existingIframe.parentNode) {
    existingIframe.parentNode.removeChild(existingIframe);
  }

  const iframe = document.createElement('iframe');
  iframe.id = 'erp-print-iframe';
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = isLandscape ? '1200px' : '1024px';
  iframe.style.height = isLandscape ? '900px' : '1400px';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentWindow?.document;
  if (!iframeDoc) {
    directRoot.style.display = 'block';
    document.body.classList.add('is-printing-element');
    window.addEventListener('afterprint', cleanupDirectPrint, { once: true });
    setTimeout(cleanupDirectPrint, 15000);
    window.print();
    return;
  }

  // Extract all active CSS rules synchronously from document.styleSheets so Tailwind classes apply immediately
  const inlineCssChunks: string[] = [];
  Array.from(document.styleSheets).forEach((sheet) => {
    try {
      const rules = sheet.cssRules;
      if (rules) {
        for (let i = 0; i < rules.length; i++) {
          inlineCssChunks.push(rules[i].cssText);
        }
      }
    } catch {
      // Cross-origin stylesheet (e.g. Google Fonts); preserved via link tags below
    }
  });

  const styleTags = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
    .map((el) => el.outerHTML)
    .join('\n');

  const safeBaseHref = escapeHtmlText(`${window.location.origin}/`);
  const safeTitle = escapeHtmlText(title || 'Document');

  iframeDoc.open();
  iframeDoc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <base href="${safeBaseHref}" />
        <title>${safeTitle}</title>
        ${styleTags}
        <style id="erp-compiled-css">
          ${inlineCssChunks.join('\n').replace(/<\/style/gi, '<\\/style')}
        </style>
        <style id="erp-print-page-rules">
          @page {
            size: ${isLandscape ? 'A4 landscape' : 'A4 portrait'};
            margin: 4mm;
          }
          html, body {
            background: white !important;
            color: #0f172a !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print { display: none !important; }
          .erp-mobile-scale-viewport,
          .erp-mobile-scale-stage {
            width: auto !important;
            height: auto !important;
            transform: none !important;
            overflow: visible !important;
          }
          .print-area { overflow: visible !important; }
          .page-break {
            page-break-after: always !important;
            break-after: page !important;
          }
        </style>
      </head>
      <body>
        ${clone.outerHTML}
      </body>
    </html>
  `);
  iframeDoc.close();

  let hasPrinted = false;
  const triggerPrint = () => {
    if (hasPrinted) return;
    hasPrinted = true;

    // Always arm body.is-printing-element before printing (hidden on @media screen, active on @media print)
    // so mobile browsers (Android Chrome / iOS Safari) that print the top-level window print ONLY #erp-direct-print-root
    if (directRoot) {
      directRoot.style.display = '';
    }
    document.body.classList.add('is-printing-element');
    window.addEventListener('afterprint', cleanupDirectPrint, { once: true });
    iframe.contentWindow?.addEventListener('afterprint', cleanupDirectPrint, { once: true });
    setTimeout(cleanupDirectPrint, 15000);

    try {
      const isMobileUa =
        typeof navigator !== 'undefined' &&
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
      if (isMobileUa) {
        window.print();
      } else {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      }
    } catch (e) {
      console.warn('Iframe print restricted, falling back to window.print():', e);
      try {
        window.print();
      } catch (winPrintErr) {
        console.warn('Direct window.print() restricted:', winPrintErr);
        cleanupDirectPrint();
      }
    }
  };

  // Wait for stylesheets, fonts, and decoded images inside iframe before opening print preview
  const linkElements = Array.from(iframeDoc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'));
  const imageElements = Array.from(iframeDoc.images || []);

  const waitForLinks = Promise.all(
    linkElements.map(
      (link) =>
        new Promise<void>((resolve) => {
          if (link.sheet) {
            resolve();
          } else {
            link.addEventListener('load', () => resolve(), { once: true });
            link.addEventListener('error', () => resolve(), { once: true });
          }
        })
    )
  );

  const waitForImages = Promise.all(
    imageElements.map(
      (img) =>
        new Promise<void>((resolve) => {
          const finish = () => {
            if (typeof img.decode === 'function') {
              img.decode().catch(() => {}).finally(() => resolve());
            } else {
              resolve();
            }
          };
          if (img.complete) {
            finish();
          } else {
            img.addEventListener('load', finish, { once: true });
            img.addEventListener('error', () => resolve(), { once: true });
          }
        })
    )
  );

  const waitForFonts =
    iframeDoc.fonts && typeof iframeDoc.fonts.ready?.then === 'function'
      ? iframeDoc.fonts.ready.catch(() => {})
      : Promise.resolve();

  Promise.all([waitForLinks, waitForImages, waitForFonts]).then(() => {
    setTimeout(triggerPrint, 200);
  });

  // Safety timeout in case an external resource hangs
  setTimeout(triggerPrint, 1200);
};

