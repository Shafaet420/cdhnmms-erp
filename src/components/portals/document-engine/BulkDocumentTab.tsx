import React, { useState, useEffect, useMemo, useRef } from 'react';
import { CheckCircle2, Lock, Printer, Sparkles } from 'lucide-react';
import { printElement } from '../../../utils/printUtils';
import { getLocalIsoDate } from '../../../utils/deletePermissions';
import { Institution } from '../../../types';
import { DocTypeOption, DOCUMENT_OPTIONS } from './documentOptions';
import { BulkStudentTable } from './BulkStudentTable';
import { BulkGridMode, BulkPrintCanvas } from './BulkPrintCanvas';

interface BulkDocumentTabProps {
  institution: Institution;
  classes: any[];
  students: any[];
  exams: any[];
  selectedExamId: string;
  setSelectedExamId: (id: string) => void;
  canManageDocuments?: boolean;
  buildStudentDocumentData: (rawStudent: any, targetDoc: DocTypeOption) => any;
  issueDocument: (doc: any) => Promise<any> | void;
  issueDocumentsBatch?: (
    docs: any[]
  ) => Promise<{ success: boolean; count?: number; error?: string } | boolean>;
  onOpenSinglePreview: (studentId: string, docOption: DocTypeOption) => void;
  showToast: (msg: string, type?: 'success' | 'info' | 'error' | 'warning') => void;
}

const BULK_STUDENT_DOC_IDS = new Set([
  'student-id',
  'admit-card',
  'marksheet',
  'four-semester-result',
  'testimonial',
  'fee-receipt',
]);

const getDefaultGridModeForDoc = (docId: string): BulkGridMode => {
  if (docId === 'student-id') return 'grid_8card';
  if (docId === 'admit-card' || docId === 'fee-receipt') return 'admit_2per_page';
  return 'single_page';
};

export const BulkDocumentTab: React.FC<BulkDocumentTabProps> = ({
  institution,
  classes,
  students,
  exams,
  selectedExamId,
  setSelectedExamId,
  canManageDocuments = true,
  buildStudentDocumentData,
  issueDocument,
  issueDocumentsBatch,
  onOpenSinglePreview,
  showToast,
}) => {
  const [bulkClassId, setBulkClassId] = useState<string>('');
  const [bulkDocId, setBulkDocId] = useState<string>('student-id');
  const [bulkSelectedStudentIds, setBulkSelectedStudentIds] = useState<string[]>([]);
  const [isBulkPrinting, setIsBulkPrinting] = useState<boolean>(false);
  const [isBulkArchiving, setIsBulkArchiving] = useState<boolean>(false);
  const [bulkViewMode, setBulkViewMode] = useState<'table' | 'preview'>('table');
  const [bulkGridMode, setBulkGridMode] = useState<BulkGridMode>('grid_8card');
  const [bulkStudentSearch, setBulkStudentSearch] = useState<string>('');
  const printCleanupRef = useRef<(() => void) | null>(null);

  // Strict tenant isolation: reset selections when institution changes
  useEffect(() => {
    setBulkClassId(classes[0]?.id || '');
    setBulkSelectedStudentIds([]);
    setBulkStudentSearch('');
  }, [institution.id]);

  useEffect(() => {
    if (classes.length === 0) {
      if (bulkClassId) setBulkClassId('');
      return;
    }
    if (!bulkClassId || !classes.some((c) => c.id === bulkClassId)) {
      setBulkClassId(classes[0].id);
    }
  }, [classes, bulkClassId]);

  // Auto-select compatible sheet layout whenever bulk document type changes
  useEffect(() => {
    setBulkGridMode(getDefaultGridModeForDoc(bulkDocId));
  }, [bulkDocId]);

  useEffect(() => {
    return () => {
      printCleanupRef.current?.();
    };
  }, []);

  const lastSelectionScopeRef = useRef<string>('');

  const bulkClassStudents = useMemo(() => {
    if (!bulkClassId) return [];
    return students.filter((s) => s.class_id === bulkClassId);
  }, [students, bulkClassId]);

  useEffect(() => {
    const scopeKey = `${institution.id || ''}::${bulkClassId || ''}`;
    const validIds = new Set(bulkClassStudents.map((s) => s.id));

    if (lastSelectionScopeRef.current !== scopeKey) {
      lastSelectionScopeRef.current = scopeKey;
      setBulkSelectedStudentIds(bulkClassStudents.map((s) => s.id));
      return;
    }

    // Preserve user's manual selection on background sync; only prune IDs no longer in this class
    setBulkSelectedStudentIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [bulkClassStudents, bulkClassId, institution.id]);

  const handleBulkPrint = () => {
    if (bulkSelectedStudentIds.length === 0) return;
    printCleanupRef.current?.();
    setIsBulkPrinting(true);
    showToast('বাল্ক ডকুমেন্টস ও QR কোড প্রিন্টের জন্য প্রস্তুত করা হচ্ছে...', 'info');

    let cancelled = false;
    let fallbackTimer: number | null = null;
    let iframeWinRef: Window | null = null;
    const finishPrinting = () => {
      if (cancelled) return;
      cancelled = true;
      window.removeEventListener('afterprint', onAfterPrint);
      try {
        iframeWinRef?.removeEventListener('afterprint', onAfterPrint);
      } catch {
        // ignore cross-origin or detached iframe
      }
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      setIsBulkPrinting(false);
    };
    const onAfterPrint = () => {
      finishPrinting();
    };
    printCleanupRef.current = finishPrinting;

    const startTime = Date.now();
    const waitForReadyAndPrint = () => {
      if (cancelled) return;
      const element = document.getElementById('bulk-print-canvas');
      if (!element) {
        if (Date.now() - startTime < 2200) {
          window.setTimeout(waitForReadyAndPrint, 80);
          return;
        }
        window.print();
        finishPrinting();
        return;
      }

      const images = Array.from(element.querySelectorAll('img'));
      const allLoaded = images.every((img) => img.complete && img.naturalWidth > 0);
      const pendingQrPlaceholders = element.querySelectorAll('[data-qr-loading="true"]').length;

      if ((!allLoaded || pendingQrPlaceholders > 0) && Date.now() - startTime < 2200) {
        window.setTimeout(waitForReadyAndPrint, 90);
        return;
      }

      window.addEventListener('afterprint', onAfterPrint, { once: true });
      fallbackTimer = window.setTimeout(finishPrinting, 8000);
      printElement(
        element,
        `বাল্ক_${DOCUMENT_OPTIONS.find((d) => d.id === bulkDocId)?.name_bn || 'প্রিন্ট'}`
      );
      const printIframe = document.getElementById('erp-print-iframe') as HTMLIFrameElement | null;
      if (printIframe?.contentWindow) {
        iframeWinRef = printIframe.contentWindow;
        try {
          iframeWinRef.addEventListener('afterprint', onAfterPrint, { once: true });
        } catch {
          // ignore
        }
      }
    };

    window.setTimeout(waitForReadyAndPrint, 180);
  };

  const handleBulkArchive = async () => {
    if (!canManageDocuments) {
      showToast('বাল্ক ডকুমেন্ট আর্কাইভ করার অনুমতি শুধুমাত্র অ্যাডমিন বা অনুমোদিত কর্মকর্তার রয়েছে।', 'warning');
      return;
    }
    if (isBulkArchiving || bulkSelectedStudentIds.length === 0) return;

    if (!institution?.id) {
      showToast('প্রতিষ্ঠান শনাক্ত করা যায়নি। অনুগ্রহ করে পুনরায় প্রতিষ্ঠান নির্বাচন করুন।', 'error');
      return;
    }

    const targetDoc = DOCUMENT_OPTIONS.find((d) => d.id === bulkDocId) || DOCUMENT_OPTIONS[0];
    const todayIso = getLocalIsoDate();
    const docsToArchive = bulkSelectedStudentIds
      .map((id) => {
        const raw = students.find((item) => item.id === id);
        if (!raw) return null;
        const payload = buildStudentDocumentData(raw, targetDoc);
        const recipientId = String(payload?.student_id || payload?.recipient_id || raw.student_id || raw.id || '').trim();
        const recipientName = String(payload?.student_name_bn || payload?.recipient_name || raw.name_bn || '').trim();
        if (!recipientId || !recipientName) return null;
        return {
          institution_id: institution.id,
          document_type: targetDoc.rendererDocType as any,
          recipient_id: recipientId,
          recipient_name: recipientName,
          class_or_designation: payload?.class_name || '',
          serial_no: payload?.serial_no,
          qr_token: payload?.qr_token,
          issue_date: todayIso,
          status: 'Valid' as const,
          digital_signature_present: true,
          meta_payload: {
            ...payload,
            document_code: targetDoc.id,
          },
        };
      })
      .filter(Boolean) as any[];

    if (docsToArchive.length === 0) {
      showToast('আর্কাইভ করার মতো কোনো বৈধ শিক্ষার্থী পাওয়া যায়নি।', 'error');
      return;
    }

    setIsBulkArchiving(true);
    try {
      if (issueDocumentsBatch) {
        const CHUNK_SIZE = 250;
        let savedTotal = 0;
        let failed = false;
        for (let offset = 0; offset < docsToArchive.length; offset += CHUNK_SIZE) {
          const chunk = docsToArchive.slice(offset, offset + CHUNK_SIZE);
          const res = await issueDocumentsBatch(chunk);
          const ok = typeof res === 'boolean' ? res : Boolean(res?.success);
          if (!ok) {
            failed = true;
            break;
          }
          savedTotal += typeof res === 'object' && typeof res?.count === 'number' ? res.count : chunk.length;
        }
        if (!failed) {
          showToast(
            `নির্বাচিত ${savedTotal || docsToArchive.length} জন শিক্ষার্থীর ডকুমেন্ট সফলভাবে আর্কাইভে সংরক্ষিত হয়েছে!`,
            'success'
          );
        } else if (savedTotal > 0) {
          showToast(
            `${savedTotal}/${docsToArchive.length}টি ডকুমেন্ট আর্কাইভ হয়েছে; পরবর্তী ব্যাচ সংরক্ষণে ত্রুটি হয়েছে।`,
            'warning'
          );
        }
      } else {
        let savedTotal = 0;
        for (const doc of docsToArchive) {
          const res = await issueDocument(doc);
          if (res === undefined || res?.success !== false) {
            savedTotal += 1;
          }
        }
        if (savedTotal > 0) {
          showToast(
            `নির্বাচিত ${savedTotal} জন শিক্ষার্থীর ডকুমেন্ট সফলভাবে আর্কাইভে সংরক্ষিত হয়েছে!`,
            savedTotal === docsToArchive.length ? 'success' : 'warning'
          );
        }
      }
    } finally {
      setIsBulkArchiving(false);
    }
  };

  const targetDoc = DOCUMENT_OPTIONS.find((d) => d.id === bulkDocId) || DOCUMENT_OPTIONS[0];
  const isIdCardDoc = bulkDocId === 'student-id';
  const isCompactDoc = bulkDocId === 'admit-card' || bulkDocId === 'fee-receipt';

  return (
    <div className="space-y-6">
      {/* Header / Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">শ্রেণি নির্বাচন:</label>
            <select
              value={bulkClassId}
              onChange={(e) => setBulkClassId(e.target.value)}
              className="text-xs font-bold p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl min-w-[200px]"
            >
              {classes.length === 0 ? (
                <option value="">কোনো শ্রেণি পাওয়া যায়নি</option>
              ) : (
                classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_bn || c.name} ({students.filter((s) => s.class_id === c.id).length} জন)
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">ডকুমেন্টের ধরন:</label>
            <select
              value={bulkDocId}
              onChange={(e) => setBulkDocId(e.target.value)}
              className="text-xs font-bold p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl min-w-[200px]"
            >
              {DOCUMENT_OPTIONS.filter((doc) => BULK_STUDENT_DOC_IDS.has(doc.id)).map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.id === 'four-semester-result'
                    ? `${doc.name_bn} (${doc.badge})`
                    : doc.name_bn}
                </option>
              ))}
            </select>
          </div>

          {['admit-card', 'marksheet', 'testimonial'].includes(bulkDocId) && (
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">পরীক্ষা নির্বাচন:</label>
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="text-xs font-bold p-2.5 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-200 rounded-xl min-w-[200px]"
              >
                {exams.length === 0 ? (
                  <option value="">কোনো পরীক্ষা নেই</option>
                ) : (
                  exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title_bn || ex.title}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">প্রিন্ট শিট লেআউট (A4):</label>
            <select
              value={bulkGridMode}
              onChange={(e) => setBulkGridMode(e.target.value as BulkGridMode)}
              className="text-xs font-bold p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl min-w-[220px]"
            >
              <option value="grid_8card" disabled={!isIdCardDoc}>
                A4 পেজে ৮টি করে আইডি কার্ড (Page-Break সহ)
              </option>
              <option value="admit_2per_page" disabled={!isCompactDoc && !isIdCardDoc}>
                A4 পেজে ২টি করে প্রবেশপত্র/রসিদ (Page-Break সহ)
              </option>
              <option value="grid_2col" disabled={!isIdCardDoc && !isCompactDoc}>
                A4 মাল্টি-কার্ড গ্রিড (২ কলাম)
              </option>
              <option value="single_page">পৃথক পৃষ্ঠা (প্রতি পৃষ্ঠায় ১টি ডকুমেন্ট)</option>
            </select>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setBulkViewMode('table')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                bulkViewMode === 'table'
                  ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              তালিকা ভিউ
            </button>
            <button
              type="button"
              onClick={() => setBulkViewMode('preview')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                bulkViewMode === 'preview'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>লাইভ শিট প্রিভিউ ({bulkSelectedStudentIds.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleBulkArchive}
            disabled={!canManageDocuments || isBulkArchiving || bulkSelectedStudentIds.length === 0}
            title={!canManageDocuments ? 'শুধুমাত্র অ্যাডমিন বা অনুমোদিত কর্মকর্তা আর্কাইভ করতে পারবেন' : undefined}
            className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-xl font-bold text-xs border border-slate-300 dark:border-slate-700 flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {canManageDocuments ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <Lock className="w-4 h-4 text-slate-400" />
            )}
            <span>
              {isBulkArchiving ? 'সংরক্ষণ হচ্ছে...' : `বাল্ক আর্কাইভ (${bulkSelectedStudentIds.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={handleBulkPrint}
            disabled={isBulkPrinting || bulkSelectedStudentIds.length === 0}
            className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-black text-xs shadow-md shadow-emerald-900/15 flex items-center gap-2 transition-all disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            <span>
              {isBulkPrinting
                ? 'প্রিন্ট প্রস্তুত হচ্ছে...'
                : `এক ক্লিকে সকল প্রিন্ট (${bulkSelectedStudentIds.length} জন)`}
            </span>
          </button>
        </div>
      </div>

      {/* Students Table or Live Batch Print Preview */}
      {bulkViewMode === 'table' && (
        <BulkStudentTable
          bulkClassStudents={bulkClassStudents}
          bulkSelectedStudentIds={bulkSelectedStudentIds}
          setBulkSelectedStudentIds={setBulkSelectedStudentIds}
          bulkStudentSearch={bulkStudentSearch}
          setBulkStudentSearch={setBulkStudentSearch}
          targetDoc={targetDoc}
          onOpenSinglePreview={onOpenSinglePreview}
        />
      )}

      <BulkPrintCanvas
        bulkViewMode={bulkViewMode}
        bulkGridMode={bulkGridMode}
        bulkDocId={bulkDocId}
        bulkSelectedStudentIds={bulkSelectedStudentIds}
        students={students}
        targetDoc={targetDoc}
        buildStudentDocumentData={buildStudentDocumentData}
        isBulkPrinting={isBulkPrinting}
      />
    </div>
  );
};

