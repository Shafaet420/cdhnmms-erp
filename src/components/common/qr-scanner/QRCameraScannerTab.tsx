import React from 'react';
import {
  CameraOff,
  SwitchCamera,
  Zap,
  ZapOff,
  Upload,
  RefreshCw,
  FileCheck,
} from 'lucide-react';
import { QRVerificationResult } from './qrScannerHelpers';

interface QRCameraScannerTabProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  isCameraActive: boolean;
  cameraError: string | null;
  facingMode: 'environment' | 'user';
  isTorchOn: boolean;
  hasTorchSupport: boolean;
  verificationResult: QRVerificationResult | null;
  startCamera: (facing?: 'environment' | 'user') => void;
  toggleFacingMode: () => void;
  toggleTorch: () => void;
  handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleRescan: () => void;
}

export const QRCameraScannerTab: React.FC<QRCameraScannerTabProps> = ({
  videoRef,
  canvasRef,
  isCameraActive,
  cameraError,
  facingMode,
  isTorchOn,
  hasTorchSupport,
  verificationResult,
  startCamera,
  toggleFacingMode,
  toggleTorch,
  handleFileUpload,
  handleRescan,
}) => {
  return (
    <div className="space-y-3">
      {/* Camera Viewport Frame */}
      <div className="relative w-full aspect-4/3 sm:aspect-16/10 rounded-2xl overflow-hidden bg-slate-950 border-2 border-slate-300 dark:border-slate-700 shadow-inner flex items-center justify-center">
        {/* Hidden canvas for decoding */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Video element */}
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="w-full h-full object-cover"
        />

        {/* Overlay Scanning Guide Reticle */}
        {isCameraActive && !verificationResult && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="relative w-56 h-56 sm:w-64 sm:h-64 border-2 border-emerald-400/70 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
              {/* Corner markers */}
              <span className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-emerald-400 rounded-tl-lg" />
              <span className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-emerald-400 rounded-tr-lg" />
              <span className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-emerald-400 rounded-bl-lg" />
              <span className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-emerald-400 rounded-br-lg" />

              {/* Laser scanner line */}
              <div className="absolute left-2 right-2 top-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_8px_#34d399] animate-bounce" />
            </div>
          </div>
        )}

        {/* Camera Inactive / Error Fallback */}
        {(!isCameraActive || cameraError) && (
          <div className="absolute inset-0 bg-slate-900/90 flex flex-col items-center justify-center p-6 text-center text-white space-y-3">
            <CameraOff className="w-12 h-12 text-rose-400 animate-pulse" />
            <div>
              <h4 className="font-bold text-sm text-rose-300">
                {cameraError ? 'ক্যামেরা চালু হয়নি' : 'ক্যামেরা শুরু হচ্ছে...'}
              </h4>
              <p className="text-xs text-slate-300 mt-1 max-w-sm">
                {cameraError || 'অনুগ্রহ করে ব্রাউজারে ক্যামেরার অনুমতি প্রদান করুন।'}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={() => startCamera()}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>পুনরায় চেষ্টা করুন</span>
              </button>

              <label className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs">
                <Upload className="w-3.5 h-3.5 text-emerald-400" />
                <span>ছবি দিয়ে স্ক্যান করুন</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        )}

        {/* Top Overlay Controls Bar */}
        {isCameraActive && (
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-auto">
            <span className="px-2.5 py-1 rounded-full bg-slate-950/70 backdrop-blur-md text-emerald-400 text-[10px] font-bold border border-emerald-500/30 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              লাইভ ক্যামেরা সক্রিয়
            </span>

            <div className="flex items-center gap-2">
              {hasTorchSupport && (
                <button
                  onClick={toggleTorch}
                  className={`p-2 rounded-xl backdrop-blur-md transition-colors cursor-pointer ${
                    isTorchOn
                      ? 'bg-amber-400 text-slate-900 font-bold shadow-md'
                      : 'bg-slate-950/70 text-white hover:bg-slate-900 border border-white/20'
                  }`}
                  title={isTorchOn ? 'ফ্ল্যাশলাইট বন্ধ করুন' : 'ফ্ল্যাশলাইট চালু করুন'}
                >
                  {isTorchOn ? <Zap className="w-4 h-4" /> : <ZapOff className="w-4 h-4" />}
                </button>
              )}

              <button
                onClick={toggleFacingMode}
                className="p-2 rounded-xl bg-slate-950/70 backdrop-blur-md text-white hover:bg-slate-900 border border-white/20 transition-colors cursor-pointer"
                title={facingMode === 'environment' ? 'সামনের ক্যামেরায় পরিবর্তন' : 'পেছনের ক্যামেরায় পরিবর্তন'}
              >
                <SwitchCamera className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Scanning status indicator */}
      <div className="flex items-center justify-between text-xs px-1">
        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 text-[11px]">
          <FileCheck className="w-3.5 h-3.5 text-emerald-600" />
          কিউআর কোডটি ফ্রেমের ভেতরে সোজা রাখুন
        </span>

        {verificationResult && (
          <button
            onClick={handleRescan}
            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>নতুন কিউআর স্ক্যান করুন</span>
          </button>
        )}
      </div>
    </div>
  );
};
