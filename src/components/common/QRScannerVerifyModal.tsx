import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import jsQR from 'jsqr';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import { QrCode, X, Key, Camera, Upload } from 'lucide-react';
import { DEFAULT_INSTITUTION_HMAC_SALT } from '../../utils/securityCrypto';
import { validateImageFileWithMagicBytes } from '../../utils/fileCompression';
import {
  QRVerificationResult,
  verifyQRToken,
  verifyQRTokenWithServer,
  buildSampleQRTokens,
} from './qr-scanner/qrScannerHelpers';
import { QRCameraScannerTab } from './qr-scanner/QRCameraScannerTab';
import { QRUploadAndManualTabs } from './qr-scanner/QRUploadAndManualTabs';
import { QRVerificationResultCard } from './qr-scanner/QRVerificationResultCard';

interface QRScannerVerifyModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialToken?: string | null;
}

export const QRScannerVerifyModal: React.FC<QRScannerVerifyModalProps> = ({ isOpen, onClose, initialToken }) => {
  const { institution, issuedDocuments, securitySettings, playBiometricBeep, showToast } = useERP();
  const { students, teachers, staffList = [], classes = [] } = useAcademic();
  const { invoices } = useFinance();

  const [activeTab, setActiveTab] = useState<'camera' | 'manual' | 'upload'>('camera');

  const [tokenInput, setTokenInput] = useState('');
  const [verificationResult, setVerificationResult] = useState<QRVerificationResult | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [tamperError, setTamperError] = useState<string | null>(null);
  const [copiedLiveUrl, setCopiedLiveUrl] = useState(false);
  const [isFullScreenPage, setIsFullScreenPage] = useState<boolean>(Boolean(initialToken));

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [isTorchOn, setIsTorchOn] = useState(false);
  const [hasTorchSupport, setHasTorchSupport] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const isScanningRef = useRef<boolean>(false);

  const currentHmacSalt = securitySettings?.hmac_secret_salt || DEFAULT_INSTITUTION_HMAC_SALT;

  const stopCamera = useCallback(() => {
    isScanningRef.current = false;
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    setIsTorchOn(false);
  }, []);

  const verifyReqSeqRef = useRef<number>(0);

  const handleVerify = useCallback(
    (token: string) => {
      const trimmed = token.trim();
      if (!trimmed) return;

      const reqId = ++verifyReqSeqRef.current;
      setCopiedLiveUrl(false);

      const localCheck = verifyQRToken(trimmed, {
        currentHmacSalt,
        institution,
        students,
        teachers,
        staffList,
        classes,
        issuedDocuments,
        invoices,
      });

      // Skip server call for Bangla QR EMVCo strings (verified via CRC16 locally)
      const isBanglaQr =
        trimmed.startsWith('000101') || trimmed.startsWith('000201') || trimmed.includes('com.bb.banglaqr');
      const isSignedPayload = trimmed.startsWith('CDH-SIG:v1:');
      const deferLocalSignedTamper = isSignedPayload && Boolean(localCheck.tamperError) && !isBanglaQr;

      // For HMAC-signed QR codes, wait for authoritative server verification before displaying
      // a tamper error so non-admin/public scanners don't flash false tamper errors on rotated salts.
      if (deferLocalSignedTamper) {
        setHasSearched(false);
        setTamperError(null);
        setVerificationResult(null);
      } else {
        setHasSearched(true);
        setTamperError(localCheck.tamperError);
        setVerificationResult(localCheck.result);
      }

      if (!isBanglaQr) {
        void verifyQRTokenWithServer(trimmed, institution?.id || 'inst-001').then((serverCheck) => {
          if (verifyReqSeqRef.current !== reqId) return;
          setHasSearched(true);
          if (!serverCheck) {
            if (deferLocalSignedTamper) {
              setTamperError(localCheck.tamperError);
              setVerificationResult(localCheck.result);
            }
            return;
          }
          setTamperError(serverCheck.tamperError);
          setVerificationResult(serverCheck.result);
        });
      }
    },
    [currentHmacSalt, institution, classes, invoices, issuedDocuments, students, teachers, staffList]
  );

  const scanFrame = useCallback(() => {
    if (!isScanningRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });

        if (code && code.data) {
          isScanningRef.current = false;
          if (playBiometricBeep) {
            playBiometricBeep('success');
          }
          setTokenInput(code.data);
          handleVerify(code.data);
          return;
        }
      }
    }
    animFrameRef.current = requestAnimationFrame(scanFrame);
  }, [playBiometricBeep, handleVerify]);

  const startCamera = useCallback(
    async (facing: 'environment' | 'user' = facingMode) => {
      stopCamera();
      setCameraError(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'আপনার ব্রাউজারে সরাসরি ক্যামেরা এক্সেস সমর্থিত নয় বা আইফ্রেম পলিসির কারণে ক্যামেরা ব্লক রয়েছে। নিচে থেকে "ছবি আপলোড করুন" অথবা "টোকেন সার্চ" ব্যবহার করুন।'
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          const constraints: MediaStreamConstraints = {
            video: {
              facingMode: { ideal: facing },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          };
          stream = await navigator.mediaDevices.getUserMedia(constraints);
        } catch (constraintErr: any) {
          console.warn('Constrained camera request failed, attempting generic video fallback:', constraintErr);
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          try {
            await videoRef.current.play();
          } catch (playErr) {
            console.warn('Video play auto-start issue (interaction needed):', playErr);
          }
        }

        setIsCameraActive(true);

        const track = stream.getVideoTracks()[0];
        if (track && typeof track.getCapabilities === 'function') {
          const capabilities = track.getCapabilities() as any;
          setHasTorchSupport(Boolean(capabilities?.torch));
        }

        isScanningRef.current = true;
        animFrameRef.current = requestAnimationFrame(scanFrame);
      } catch (err: any) {
        console.warn('Camera initiation error:', err);
        setIsCameraActive(false);
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setCameraError(
            'ক্যামেরা ব্যবহারের অনুমতি বাতিল (Blocked) রয়েছে। ব্রাউজারের অ্যাড্রেস বারের ক্যামেরা/লক আইকনে ক্লিক করে "Allow" করুন। অথবা নিচে "ছবি আপলোড করুন" বাটনে ক্লিক করে কিউআর কোডের ফটো দিয়ে সরাসরি স্ক্যান করুন।'
          );
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          setCameraError('আপনার ডিভাইসে কোনো সক্রিয় ক্যামেরা বা ওয়েবক্যাম খুঁজে পাওয়া যায়নি। কিউআর কোডের ছবি আপলোড করতে পারেন।');
        } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
          setCameraError('ক্যামেরাটি অন্য কোনো অ্যাপ্লিকেশনে ব্যবহৃত হচ্ছে। অনুগ্রহ করে অন্যান্য অ্যাপ বন্ধ করে পুনরায় চেষ্টা করুন।');
        } else {
          setCameraError(err.message || 'ক্যামেরা চালু করতে সমস্যা হয়েছে। নিচে "ছবি আপলোড করুন" ব্যবহার করতে পারেন।');
        }
      }
    },
    [facingMode, scanFrame, stopCamera]
  );

  const toggleFacingMode = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    startCamera(nextFacing);
  };

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;
    try {
      const nextTorch = !isTorchOn;
      await (track as any).applyConstraints({ advanced: [{ torch: nextTorch }] });
      setIsTorchOn(nextTorch);
    } catch {
      console.warn('Torch toggle not supported on this device track');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const check = await validateImageFileWithMagicBytes(file, 10 * 1024 * 1024);
    if (!check.ok) {
      const errMsg = check.error || 'অবৈধ ছবি ফাইল! শুধুমাত্র JPG, PNG বা WebP ছবি আপলোড করুন।';
      setTamperError(errMsg);
      setVerificationResult(null);
      setHasSearched(true);
      showToast?.(errMsg, 'error');
      return;
    }

    const img = new Image();
    const reader = new FileReader();
    reader.onerror = () => {
      setTamperError('ছবি ফাইলটি পড়া সম্ভব হয়নি। অনুগ্রহ করে সঠিক JPG/PNG/WebP ছবি দিন।');
      setVerificationResult(null);
      setHasSearched(true);
    };
    reader.onload = (event) => {
      img.onerror = () => {
        setTamperError('ফাইলটি বৈধ ছবি হিসেবে ডিকোড করা যায়নি। অনুগ্রহ করে পরিষ্কার কিউআর ছবি দিন।');
        setVerificationResult(null);
        setHasSearched(true);
      };
      img.onload = () => {
        const maxDim = 1200;
        let targetWidth = img.width;
        let targetHeight = img.height;
        if (targetWidth > maxDim || targetHeight > maxDim) {
          if (targetWidth > targetHeight) {
            targetHeight = Math.round((targetHeight * maxDim) / targetWidth);
            targetWidth = maxDim;
          } else {
            targetWidth = Math.round((targetWidth * maxDim) / targetHeight);
            targetHeight = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
          const imgData = ctx.getImageData(0, 0, targetWidth, targetHeight);
          const code = jsQR(imgData.data, targetWidth, targetHeight, {
            inversionAttempts: 'dontInvert',
          });
          if (code && code.data) {
            if (playBiometricBeep) playBiometricBeep('success');
            setTokenInput(code.data);
            handleVerify(code.data);
          } else {
            const codeInverted = jsQR(imgData.data, targetWidth, targetHeight, {
              inversionAttempts: 'onlyInvert',
            });
            if (codeInverted && codeInverted.data) {
              if (playBiometricBeep) playBiometricBeep('success');
              setTokenInput(codeInverted.data);
              handleVerify(codeInverted.data);
            } else {
              setTamperError('ছবিতে কোনো স্পষ্ট কিউআর কোড পাওয়া যায়নি। অনুগ্রহ করে পরিষ্কার ও ভালো রেজোলিউশনের ছবি দিন।');
              setVerificationResult(null);
              setHasSearched(true);
            }
          }
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleRescan = () => {
    setVerificationResult(null);
    setHasSearched(false);
    setTamperError(null);
    setTokenInput('');
    if (activeTab === 'camera') {
      isScanningRef.current = true;
      animFrameRef.current = requestAnimationFrame(scanFrame);
    }
  };

  useEffect(() => {
    if (isOpen && initialToken && initialToken.trim()) {
      stopCamera();
      setActiveTab('manual');
      setIsFullScreenPage(true);
      setTokenInput(initialToken.trim());
      handleVerify(initialToken.trim());
      return;
    }
    if (isOpen && activeTab === 'camera') {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, activeTab, initialToken, startCamera, stopCamera, handleVerify]);

  const sampleTokens = useMemo(
    () =>
      buildSampleQRTokens(
        institution,
        students,
        teachers,
        classes,
        issuedDocuments,
        currentHmacSalt
      ),
    [institution, students, teachers, classes, issuedDocuments, currentHmacSalt]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in"
      onClick={() => {
        stopCamera();
        onClose();
      }}
    >
      <div
        className={`w-full bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col transition-all ${
          isFullScreenPage
            ? 'h-screen max-h-screen max-w-4xl sm:rounded-3xl'
            : 'max-w-xl rounded-3xl max-h-[90dvh]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-4 bg-emerald-800 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/10 rounded-xl">
              <QrCode className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base">লাইভ কিউআর স্ক্যানার ও সত্যতা যাচাই</h3>
                <span className="bg-emerald-600 text-[10px] font-mono px-2 py-0.5 rounded-full font-bold">HMAC-SHA256</span>
              </div>
              <p className="text-xs text-emerald-100 opacity-90">
                ক্যামেরা দিয়ে কার্ড, প্রবেশপত্র ও রশিদের কিউআর সরাসরি স্ক্যান করুন
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-lg text-emerald-100 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            title="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Selector Tabs */}
        <div className="flex items-center border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-4 pt-2 gap-2 flex-shrink-0">
          <button
            onClick={() => {
              setActiveTab('camera');
              handleRescan();
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'camera'
                ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-900 rounded-t-xl shadow-2xs'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>লাইভ ক্যামেরা</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('upload');
              stopCamera();
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'upload'
                ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-900 rounded-t-xl shadow-2xs'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>ছবি আপলোড</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('manual');
              stopCamera();
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'manual'
                ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-900 rounded-t-xl shadow-2xs'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>টোকেন সার্চ ও ল্যাব</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {activeTab === 'camera' && (
            <QRCameraScannerTab
              videoRef={videoRef}
              canvasRef={canvasRef}
              isCameraActive={isCameraActive}
              cameraError={cameraError}
              facingMode={facingMode}
              isTorchOn={isTorchOn}
              hasTorchSupport={hasTorchSupport}
              verificationResult={verificationResult}
              startCamera={startCamera}
              toggleFacingMode={toggleFacingMode}
              toggleTorch={toggleTorch}
              handleFileUpload={handleFileUpload}
              handleRescan={handleRescan}
            />
          )}

          <QRUploadAndManualTabs
            activeTab={activeTab}
            tokenInput={tokenInput}
            setTokenInput={setTokenInput}
            handleVerify={handleVerify}
            handleFileUpload={handleFileUpload}
            sampleTokens={sampleTokens}
          />

          <QRVerificationResultCard
            hasSearched={hasSearched}
            verificationResult={verificationResult}
            tamperError={tamperError}
            institutionNameBn={institution.name_bn}
            tokenInput={tokenInput}
            isFullScreenPage={isFullScreenPage}
            setIsFullScreenPage={setIsFullScreenPage}
            copiedLiveUrl={copiedLiveUrl}
            setCopiedLiveUrl={setCopiedLiveUrl}
            showToast={showToast}
          />
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between flex-shrink-0">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Key className="w-3 h-3 text-emerald-600" />
            ট্যাম্পার-প্রুফ ক্রিপ্টোগ্রাফিক কিউআর ইঞ্জিন সক্রিয়
          </span>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors cursor-pointer"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
};
