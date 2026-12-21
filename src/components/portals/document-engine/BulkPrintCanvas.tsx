import React from 'react';
import { Layers } from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import {
  isHorizontalIdCardTemplate,
  resolveRoleIdCardTemplateId,
} from '../../common/document-renderer/idCardTemplateCatalog';
import { toBengaliDigits } from '../../../services/documentEngine';
import { DocTypeOption } from './documentOptions';

export type BulkGridMode = 'grid_8card' | 'admit_2per_page' | 'grid_2col' | 'single_page';

interface BulkPrintCanvasProps {
  bulkViewMode: 'table' | 'preview';
  bulkGridMode: BulkGridMode;
  bulkDocId: string;
  bulkSelectedStudentIds: string[];
  students: any[];
  targetDoc: DocTypeOption;
  buildStudentDocumentData: (rawStudent: any, targetDoc: DocTypeOption) => any;
  isBulkPrinting: boolean;
}

export const BulkPrintCanvas: React.FC<BulkPrintCanvasProps> = ({
  bulkViewMode,
  bulkGridMode,
  bulkDocId,
  bulkSelectedStudentIds,
  students,
  targetDoc,
  buildStudentDocumentData,
  isBulkPrinting,
}) => {
  const { institution } = useERP();
  const isHorizontalIdCard =
    (bulkDocId === 'student-id' || targetDoc.category === 'id_card') &&
    isHorizontalIdCardTemplate(resolveRoleIdCardTemplateId(targetDoc.rendererDocType, institution));

  return (
    <>
      {bulkViewMode === 'preview' && (
        <div className="bg-slate-200/70 dark:bg-slate-900/80 rounded-2xl border border-slate-300 dark:border-slate-800 p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>
                লাইভ বাল্ক প্রিন্ট শিট প্রিভিউ — মোট নির্বাচিত: {toBengaliDigits(bulkSelectedStudentIds.length)} জন শিক্ষার্থী
              </span>
            </div>
            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-3 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800">
              {bulkGridMode === 'grid_8card'
                ? isHorizontalIdCard
                  ? 'লেআউট: A4 পেজে ৪ জোড়া (৮ পিঠ) হরাইজন্টাল আইডি কার্ড'
                  : 'লেআউট: A4 পেজে ৮টি করে আইডি কার্ড (পেজ-ব্রেকসহ)'
                : bulkGridMode === 'admit_2per_page'
                ? 'লেআউট: A4 পেজে ২টি করে প্রবেশপত্র/রসিদ (পেজ-ব্রেকসহ)'
                : bulkGridMode === 'grid_2col'
                ? 'লেআউট: A4 ২-কলাম প্রিন্ট গ্রিড'
                : 'লেআউট: পৃথক পৃষ্ঠা (প্রতি পৃষ্ঠায় ১টি ডকুমেন্ট)'}
            </span>
          </div>

          {bulkSelectedStudentIds.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center text-slate-500 dark:text-slate-400 font-bold text-sm">
              প্রিভিউ দেখার জন্য অনুগ্রহ করে তালিকা থেকে কমপক্ষে ১ জন শিক্ষার্থী নির্বাচন করুন।
            </div>
          ) : (
            <div
              className={
                (bulkGridMode === 'grid_8card' || bulkGridMode === 'grid_2col') && !isHorizontalIdCard
                  ? 'grid grid-cols-1 xl:grid-cols-2 gap-6 items-start'
                  : 'space-y-6'
              }
            >
              {bulkSelectedStudentIds.map((id, idx) => {
                const raw = students.find((item) => item.id === id);
                if (!raw) return null;
                const payload = buildStudentDocumentData(raw, targetDoc);
                return (
                  <div
                    key={id}
                    className="bg-white rounded-2xl p-4 shadow-md border border-slate-200/80 overflow-x-auto"
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-3 pb-2 border-b border-slate-100">
                      <span>
                        #{toBengaliDigits(idx + 1)} • {raw.name_bn} (রোল: {toBengaliDigits(raw.roll_no)})
                      </span>
                      <span className="font-mono text-emerald-700">{payload.serial_no}</span>
                    </div>
                    <DocumentRenderer
                      documentType={targetDoc.rendererDocType as any}
                      data={payload}
                      hidePrintButton={true}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Hidden Print Container for Bulk Generation */}
      {isBulkPrinting && (
        <div id="bulk-print-canvas" className="print-only">
          {bulkGridMode === 'grid_8card' ? (
            Array.from({
              length: Math.ceil(bulkSelectedStudentIds.length / (isHorizontalIdCard ? 4 : 8)),
            }).map((_, pageIdx, pagesArr) => {
              const perPage = isHorizontalIdCard ? 4 : 8;
              const pageSlice = bulkSelectedStudentIds.slice(pageIdx * perPage, pageIdx * perPage + perPage);
              return (
                <div
                  key={`batch-8-${pageIdx}`}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: isHorizontalIdCard ? '1fr' : 'repeat(2, 1fr)',
                    gap: isHorizontalIdCard ? '12px' : '8px',
                    alignItems: 'start',
                    pageBreakAfter: pageIdx === pagesArr.length - 1 ? 'auto' : 'always',
                    breakAfter: pageIdx === pagesArr.length - 1 ? 'auto' : 'page',
                  }}
                >
                  {pageSlice.map((id) => {
                    const raw = students.find((item) => item.id === id);
                    if (!raw) return null;
                    const payload = buildStudentDocumentData(raw, targetDoc);
                    return (
                      <div
                        key={id}
                        style={{
                          breakInside: 'avoid',
                          pageBreakInside: 'avoid',
                          transform: isHorizontalIdCard ? 'scale(0.96)' : 'scale(0.7)',
                          transformOrigin: 'top center',
                        }}
                      >
                        <DocumentRenderer
                          documentType={targetDoc.rendererDocType as any}
                          data={payload}
                          hidePrintButton={true}
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })
          ) : bulkGridMode === 'admit_2per_page' ||
            (bulkGridMode === 'grid_2col' && (bulkDocId === 'admit-card' || bulkDocId === 'fee-receipt')) ? (
            Array.from({ length: Math.ceil(bulkSelectedStudentIds.length / 2) }).map((_, pageIdx, pagesArr) => {
              const pageSlice = bulkSelectedStudentIds.slice(pageIdx * 2, pageIdx * 2 + 2);
              return (
                <div
                  key={`batch-2-${pageIdx}`}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                    pageBreakAfter: pageIdx === pagesArr.length - 1 ? 'auto' : 'always',
                    breakAfter: pageIdx === pagesArr.length - 1 ? 'auto' : 'page',
                  }}
                >
                  {pageSlice.map((id) => {
                    const raw = students.find((item) => item.id === id);
                    if (!raw) return null;
                    const payload = buildStudentDocumentData(raw, targetDoc);
                    return (
                      <div key={id} style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}>
                        <DocumentRenderer
                          documentType={targetDoc.rendererDocType as any}
                          data={payload}
                          hidePrintButton={true}
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })
          ) : bulkGridMode === 'grid_2col' && bulkDocId === 'student-id' ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isHorizontalIdCard ? '1fr' : 'repeat(2, 1fr)',
                gap: '14px',
                alignItems: 'start',
              }}
            >
              {bulkSelectedStudentIds.map((id) => {
                const raw = students.find((item) => item.id === id);
                if (!raw) return null;
                const payload = buildStudentDocumentData(raw, targetDoc);
                return (
                  <div
                    key={id}
                    style={{
                      breakInside: 'avoid',
                      pageBreakInside: 'avoid',
                      marginBottom: '12px',
                      transform: isHorizontalIdCard ? 'scale(0.96)' : 'scale(0.72)',
                      transformOrigin: 'top center',
                    }}
                  >
                    <DocumentRenderer
                      documentType={targetDoc.rendererDocType as any}
                      data={payload}
                      hidePrintButton={true}
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            bulkSelectedStudentIds.map((id, index) => {
              const raw = students.find((item) => item.id === id);
              if (!raw) return null;
              const payload = buildStudentDocumentData(raw, targetDoc);

              return (
                <div key={id} style={{ pageBreakAfter: index === bulkSelectedStudentIds.length - 1 ? 'auto' : 'always' }}>
                  <DocumentRenderer
                    documentType={targetDoc.rendererDocType as any}
                    data={payload}
                    hidePrintButton={true}
                  />
                </div>
              );
            })
          )}
        </div>
      )}
    </>
  );
};
