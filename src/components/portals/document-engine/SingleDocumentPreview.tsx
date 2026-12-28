import React from 'react';
import { Printer } from 'lucide-react';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import { DocTypeOption } from './documentOptions';

interface SingleDocumentPreviewProps {
  selectedDocOption: DocTypeOption;
  liveDocumentData: any;
  zoomLevel: number;
  setZoomLevel: React.Dispatch<React.SetStateAction<number>>;
  onPrint: () => void;
}

export const SingleDocumentPreview: React.FC<SingleDocumentPreviewProps> = ({
  selectedDocOption,
  liveDocumentData,
  zoomLevel,
  setZoomLevel,
  onPrint,
}) => {
  return (
    <div className="lg:col-span-7">
      <div className="bg-slate-200/80 dark:bg-slate-900/80 rounded-2xl border border-slate-300/80 dark:border-slate-800 p-4 sticky top-20 shadow-inner min-h-[720px] flex flex-col">
        {/* Canvas Toolbar */}
        <div className="bg-white dark:bg-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between shadow-xs mb-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse"></span>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
              লাইভ প্রিভিউ: <span className="text-emerald-700 dark:text-emerald-400 font-black">{selectedDocOption.name_bn}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(65, z - 10))}
                className="px-2 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded"
                title="Zoom Out"
              >
                -
              </button>
              <span className="px-2 text-xs font-mono font-bold text-slate-700 dark:text-slate-200">{zoomLevel}%</span>
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(125, z + 10))}
                className="px-2 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded"
                title="Zoom In"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={onPrint}
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>প্রিন্ট</span>
            </button>
          </div>
        </div>

        {/* Printable Document Sheet Canvas */}
        <div className="flex-1 overflow-auto p-2">
          <div
            id="ude-render-canvas"
            style={{
              transform: zoomLevel !== 100 ? `scale(${zoomLevel / 100})` : undefined,
              transformOrigin:
                zoomLevel > 100 || selectedDocOption.id === 'four-semester-result' ? 'top left' : 'top center',
              transition: 'transform 0.2s ease',
            }}
            className={`w-full ${selectedDocOption.id === 'four-semester-result' ? 'max-w-none' : 'max-w-4xl'} mx-auto min-w-0`}
          >
            <DocumentRenderer
              documentType={selectedDocOption.rendererDocType as any}
              data={liveDocumentData}
              hidePrintButton={false}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
