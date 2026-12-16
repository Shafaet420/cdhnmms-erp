import React, { useState, useRef } from 'react';
import { Lock, PenTool, RotateCcw, Stamp, Upload } from 'lucide-react';
import { optimizeBrandingAssetToDataUrl, validateImageFileWithMagicBytes } from '../../../utils/fileCompression';
import { safeStorage, fetchWithAuthRetry, invalidateSettingsBundleCache } from '../../../utils/safeStorage';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { Institution } from '../../../types';

interface SignatureSettingsTabProps {
  institution: Institution;
  isMadrasa: boolean;
  userSignature: string;
  setUserSignature: (sig: string) => void;
  controllerSignature: string;
  setControllerSignature: (sig: string) => void;
  canEditSignatures?: boolean;
  updateInstitution: (data: Partial<Institution>) => void;
  showToast: (msg: string, type?: 'success' | 'info' | 'error' | 'warning') => void;
}

function getScaledCanvasPoint(canvas: HTMLCanvasElement, e: React.PointerEvent<HTMLCanvasElement>) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
  const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY,
  };
}

export const SignatureSettingsTab: React.FC<SignatureSettingsTabProps> = ({
  institution,
  isMadrasa,
  userSignature,
  setUserSignature,
  controllerSignature,
  setControllerSignature,
  canEditSignatures = false,
  updateInstitution,
  showToast,
}) => {
  const targetInstId = institution.id || 'inst-001';
  const principalSigStorageKey = `cdhnms_principal_signature_${targetInstId}`;
  const controllerSigStorageKey = `cdhnms_controller_signature_${targetInstId}`;

  const [isDrawingSig, setIsDrawingSig] = useState<boolean>(false);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sigHasStrokeRef = useRef<boolean>(false);

  const [isDrawingControllerSig, setIsDrawingControllerSig] = useState<boolean>(false);
  const controllerSigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerHasStrokeRef = useRef<boolean>(false);

  const persistAssetToServer = async (
    assetType: 'sig' | 'controller_sig' | 'seal',
    dataUrl: string,
    successMsg: string
  ) => {
    if (!canEditSignatures) {
      showToast('অননুমোদিত: কেবল অধ্যক্ষ বা প্রতিষ্ঠান অ্যাডমিন স্বাক্ষর ও সিলমোহর পরিবর্তন করতে পারবেন।', 'error');
      return;
    }

    const fieldName =
      assetType === 'sig'
        ? 'signature_url'
        : assetType === 'controller_sig'
        ? 'controller_signature_url'
        : 'seal_url';
    const prevValue =
      assetType === 'sig'
        ? userSignature
        : assetType === 'controller_sig'
        ? controllerSignature
        : institution.seal_url || '';

    if (assetType === 'sig') {
      setUserSignature(dataUrl);
      safeStorage.setItem(principalSigStorageKey, dataUrl);
    } else if (assetType === 'controller_sig') {
      setControllerSignature(dataUrl);
      safeStorage.setItem(controllerSigStorageKey, dataUrl);
    }

    try {
      const res = await fetchWithAuthRetry(
        '/api/settings/upload-asset',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ assetType, dataUrl }),
        },
        targetInstId
      );
      if (res.ok) {
        const json = await res.json();
        const savedUrl = json?.data?.dataUrl || dataUrl;
        const serverUpdatedAt = json?.data?.institution?.updated_at;
        if (assetType === 'sig') {
          setUserSignature(savedUrl);
          safeStorage.setItem(principalSigStorageKey, savedUrl);
        } else if (assetType === 'controller_sig') {
          setControllerSignature(savedUrl);
          safeStorage.setItem(controllerSigStorageKey, savedUrl);
        }
        updateInstitution({
          [fieldName]: savedUrl,
          ...(serverUpdatedAt ? { updated_at: serverUpdatedAt } : {}),
        } as Partial<Institution>);
        invalidateSettingsBundleCache(targetInstId);
        showToast(successMsg, 'success');
      } else {
        if (assetType === 'sig') {
          setUserSignature(prevValue);
          if (prevValue) safeStorage.setItem(principalSigStorageKey, prevValue);
          else safeStorage.removeItem(principalSigStorageKey);
        } else if (assetType === 'controller_sig') {
          setControllerSignature(prevValue);
          if (prevValue) safeStorage.setItem(controllerSigStorageKey, prevValue);
          else safeStorage.removeItem(controllerSigStorageKey);
        }
        let errMsg = 'সার্ভারে অ্যাসেট সেভ করতে সমস্যা হয়েছে। অনুগ্রহ করে বৈধ PNG/JPG/WebP ছবি দিন।';
        try {
          const errJson = await res.json();
          if (errJson?.error) errMsg = String(errJson.error);
        } catch {
          // fallback message
        }
        showToast(errMsg, 'error');
      }
    } catch {
      if (assetType === 'sig') {
        setUserSignature(prevValue);
        if (prevValue) safeStorage.setItem(principalSigStorageKey, prevValue);
        else safeStorage.removeItem(principalSigStorageKey);
      } else if (assetType === 'controller_sig') {
        setControllerSignature(prevValue);
        if (prevValue) safeStorage.setItem(controllerSigStorageKey, prevValue);
        else safeStorage.removeItem(controllerSigStorageKey);
      }
      showToast('নেটওয়ার্ক ত্রুটির কারণে সার্ভারে সিঙ্ক করা যায়নি। পূর্বের স্বাক্ষর বহাল রাখা হয়েছে।', 'error');
    }
  };

  const handlePointerDown = (
    kind: 'sig' | 'controller_sig',
    e: React.PointerEvent<HTMLCanvasElement>
  ) => {
    if (!canEditSignatures) return;
    const canvas = kind === 'sig' ? sigCanvasRef.current : controllerSigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const { x, y } = getScaledCanvasPoint(canvas, e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    if (kind === 'sig') {
      sigHasStrokeRef.current = false;
      setIsDrawingSig(true);
    } else {
      controllerHasStrokeRef.current = false;
      setIsDrawingControllerSig(true);
    }
  };

  const handlePointerMove = (
    kind: 'sig' | 'controller_sig',
    e: React.PointerEvent<HTMLCanvasElement>
  ) => {
    const drawing = kind === 'sig' ? isDrawingSig : isDrawingControllerSig;
    if (!drawing || !canEditSignatures) return;
    const canvas = kind === 'sig' ? sigCanvasRef.current : controllerSigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getScaledCanvasPoint(canvas, e);
    ctx.lineTo(x, y);
    ctx.strokeStyle = kind === 'sig' ? '#064e3b' : '#0f766e';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    if (kind === 'sig') sigHasStrokeRef.current = true;
    else controllerHasStrokeRef.current = true;
  };

  const handlePointerUp = (
    kind: 'sig' | 'controller_sig',
    e: React.PointerEvent<HTMLCanvasElement>
  ) => {
    const drawing = kind === 'sig' ? isDrawingSig : isDrawingControllerSig;
    if (!drawing) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (kind === 'sig') setIsDrawingSig(false);
    else setIsDrawingControllerSig(false);

    // Guard: ignore accidental click with no actual drawn stroke so saved signature is never overwritten with blank canvas
    const drewStroke = kind === 'sig' ? sigHasStrokeRef.current : controllerHasStrokeRef.current;
    if (!drewStroke) return;

    const canvas = kind === 'sig' ? sigCanvasRef.current : controllerSigCanvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    void persistAssetToServer(
      kind,
      dataUrl,
      kind === 'sig'
        ? 'মুহতামিম / অধ্যক্ষের ডিজিটাল স্বাক্ষর সার্ভার ডাটাবেসে সংরক্ষিত হয়েছে!'
        : 'পরীক্ষা নিয়ন্ত্রক / ইনচার্জের ডিজিটাল স্বাক্ষর সার্ভার ডাটাবেসে সংরক্ষিত হয়েছে!'
    );
  };

  const handleClearAsset = (kind: 'sig' | 'controller_sig' | 'seal') => {
    if (!canEditSignatures) return;
    if (kind === 'sig') {
      const canvas = sigCanvasRef.current;
      canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
      sigHasStrokeRef.current = false;
      setUserSignature('');
      safeStorage.removeItem(principalSigStorageKey);
      updateInstitution({ signature_url: '' });
      invalidateSettingsBundleCache(targetInstId);
      showToast('মুহতামিম / অধ্যক্ষের স্বাক্ষর মুছে ফেলা হয়েছে।', 'info');
    } else if (kind === 'controller_sig') {
      const canvas = controllerSigCanvasRef.current;
      canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
      controllerHasStrokeRef.current = false;
      setControllerSignature('');
      safeStorage.removeItem(controllerSigStorageKey);
      updateInstitution({ controller_signature_url: '' });
      invalidateSettingsBundleCache(targetInstId);
      showToast('পরীক্ষা নিয়ন্ত্রকের স্বাক্ষর মুছে ফেলা হয়েছে।', 'info');
    } else {
      updateInstitution({ seal_url: '' });
      invalidateSettingsBundleCache(targetInstId);
      showToast('কাস্টম প্রাতিষ্ঠানিক সিলমোহর মুছে ডিফল্ট সিল চালু করা হয়েছে।', 'info');
    }
  };

  const handleUploadFile = async (
    kind: 'sig' | 'controller_sig' | 'seal',
    file: File | undefined
  ) => {
    if (!file || !canEditSignatures) return;
    const check = await validateImageFileWithMagicBytes(file, 10 * 1024 * 1024);
    if (check.ok === false) {
      showToast(check.error, 'error');
      return;
    }
    try {
      const optType = kind === 'seal' ? 'seal' : 'sig';
      const optimized = await optimizeBrandingAssetToDataUrl(file, optType);
      const label =
        kind === 'sig'
          ? 'অধ্যক্ষের স্বাক্ষর'
          : kind === 'controller_sig'
          ? 'পরীক্ষা নিয়ন্ত্রকের স্বাক্ষর'
          : 'প্রাতিষ্ঠানিক সিলমোহর';
      await persistAssetToServer(
        kind,
        optimized.dataUrl,
        `${label} অটো-রিসাইজ (${optimized.kbFormatted}) হয়ে সার্ভারে সংরক্ষিত হয়েছে!`
      );
    } catch (err: any) {
      showToast(err?.message || 'ইমেজ ফাইল প্রসেস করতে সমস্যা হয়েছে।', 'error');
    }
  };

  const safePrincipalSig = userSignature && isSafeClientUrl(userSignature, true) ? userSignature : '';
  const safeControllerSig = controllerSignature && isSafeClientUrl(controllerSignature, true) ? controllerSignature : '';
  const safeSealUrl = institution.seal_url && isSafeClientUrl(institution.seal_url, true) ? institution.seal_url : '';

  return (
    <div className="space-y-4">
      {!canEditSignatures && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2 font-semibold">
          <Lock className="w-4 h-4 shrink-0" />
          <span>শুধুমাত্র অধ্যক্ষ বা প্রতিষ্ঠান অ্যাডমিন ডিজিটাল স্বাক্ষর ও সিলমোহর পরিবর্তন করতে পারবেন। আপনি বর্তমানে শুধুমাত্র প্রিভিউ দেখতে পাচ্ছেন।</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Signature 1: Principal / Muhtamim Signature */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <PenTool className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                ১. {isMadrasa ? 'মুহতামিম / অধ্যক্ষের স্বাক্ষর' : 'অধ্যক্ষ / প্রধান শিক্ষকের স্বাক্ষর'}
              </h3>
            </div>
            <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 rounded-md text-[10px] font-bold">
              স্বয়ংক্রিয় সংযুক্তি
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            নিচের ক্যানভাসে সরাসরি মাউস, পেন বা টাচস্ক্রিনে স্বাক্ষর আঁকুন অথবা পিএনজি ইমেজ ফাইল আপলোড করুন।
          </p>

          <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 relative overflow-hidden">
            <canvas
              ref={sigCanvasRef}
              width={400}
              height={130}
              onPointerDown={(e) => handlePointerDown('sig', e)}
              onPointerMove={(e) => handlePointerMove('sig', e)}
              onPointerUp={(e) => handlePointerUp('sig', e)}
              onPointerCancel={(e) => handlePointerUp('sig', e)}
              className={`w-full h-[130px] touch-none ${canEditSignatures ? 'cursor-crosshair' : 'cursor-not-allowed opacity-70'}`}
            />
            {!safePrincipalSig && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-slate-400 text-xs">
                এখানে স্বাক্ষর করুন (Mouse / Touch)
              </div>
            )}
          </div>

          {canEditSignatures && (
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleClearAsset('sig')}
                className="text-xs text-rose-600 dark:text-rose-400 hover:text-rose-700 font-bold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>স্বাক্ষর মুছুন</span>
              </button>

              <label className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>ইমেজ আপলোড</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    void handleUploadFile('sig', file);
                  }}
                />
              </label>
            </div>
          )}

          {safePrincipalSig && (
            <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">বর্তমান সংরক্ষিত স্বাক্ষর:</span>
              <div className="bg-white px-2 py-1 rounded border border-slate-200">
                <img src={safePrincipalSig} alt="Principal Signature" className="h-10 w-auto object-contain" />
              </div>
            </div>
          )}
        </div>

        {/* Signature 2: Controller / Office Incharge Signature */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <PenTool className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h3 className="text-sm font-black text-slate-900 dark:text-white">২. পরীক্ষা নিয়ন্ত্রক / ইনচার্জের স্বাক্ষর</h3>
            </div>
            <span className="px-2 py-0.5 bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-300 rounded-md text-[10px] font-bold">
              স্বয়ংক্রিয় সংযুক্তি
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            প্রবেশপত্র, মার্কশিট ও সনদের পরীক্ষা নিয়ন্ত্রক বা প্রস্তুতকারীর স্বাক্ষরের জন্য মাউস/টাচে আঁকুন বা আপলোড করুন।
          </p>

          <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 relative overflow-hidden">
            <canvas
              ref={controllerSigCanvasRef}
              width={400}
              height={130}
              onPointerDown={(e) => handlePointerDown('controller_sig', e)}
              onPointerMove={(e) => handlePointerMove('controller_sig', e)}
              onPointerUp={(e) => handlePointerUp('controller_sig', e)}
              onPointerCancel={(e) => handlePointerUp('controller_sig', e)}
              className={`w-full h-[130px] touch-none ${canEditSignatures ? 'cursor-crosshair' : 'cursor-not-allowed opacity-70'}`}
            />
            {!safeControllerSig && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-slate-400 text-xs">
                পরীক্ষা নিয়ন্ত্রকের স্বাক্ষর এখানে আঁকুন (Mouse / Touch)
              </div>
            )}
          </div>

          {canEditSignatures && (
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleClearAsset('controller_sig')}
                className="text-xs text-rose-600 dark:text-rose-400 hover:text-rose-700 font-bold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>স্বাক্ষর মুছুন</span>
              </button>

              <label className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>ইমেজ আপলোড</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    void handleUploadFile('controller_sig', file);
                  }}
                />
              </label>
            </div>
          )}

          {safeControllerSig && (
            <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">বর্তমান সংরক্ষিত স্বাক্ষর:</span>
              <div className="bg-white px-2 py-1 rounded border border-slate-200">
                <img src={safeControllerSig} alt="Controller Signature" className="h-10 w-auto object-contain" />
              </div>
            </div>
          )}
        </div>

        {/* Official Institutional Seal */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Stamp className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <h3 className="text-sm font-black text-slate-900 dark:text-white">৩. প্রাতিষ্ঠানিক অফিশিয়াল সিলমোহর</h3>
            </div>
            <span className="px-2 py-0.5 bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 rounded-md text-[10px] font-bold">
              এমবসড সিকিউরিটি
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            প্রতিটি ইস্যুকৃত সনদ ও ডকুমেন্টে এই অফিশিয়াল সিলমোহর স্বয়ংক্রিয়ভাবে প্রিন্ট হবে। স্বচ্ছ PNG সিল আপলোড করতে পারবেন।
          </p>

          <div className="flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-200 dark:border-slate-700">
            {safeSealUrl ? (
              <img src={safeSealUrl} alt="Official Seal" className="w-28 h-28 object-contain" />
            ) : (
              <div className="w-28 h-28 rounded-full border-[3px] border-amber-600 bg-gradient-to-br from-amber-50 to-emerald-50 p-1 flex flex-col items-center justify-center text-center shadow-md">
                <div className="w-full h-full rounded-full border border-dashed border-amber-700/60 flex flex-col items-center justify-center p-1">
                  <span className="text-[8px] font-black text-amber-900 leading-tight uppercase line-clamp-1">
                    {institution.name_bn}
                  </span>
                  <div className="text-amber-700 my-0.5 text-xs">{isMadrasa ? '★ ☪ ★' : '★ ★ ★'}</div>
                  <span className="text-[7px] font-extrabold text-emerald-800 tracking-wider">OFFICIAL SEAL</span>
                  <span className="text-[6px] text-amber-800 font-mono">
                    EIIN: {institution.eiin || institution.eiin_or_reg_no || institution.code || 'N/A'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {canEditSignatures && (
            <div className="flex items-center justify-between">
              {safeSealUrl ? (
                <button
                  type="button"
                  onClick={() => handleClearAsset('seal')}
                  className="text-xs text-rose-600 dark:text-rose-400 hover:text-rose-700 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>ডিফল্ট সিল</span>
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">স্বয়ংক্রিয় ডিজিটাল সিল সক্রিয়</span>
              )}

              <label className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>সিল আপলোড</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    void handleUploadFile('seal', file);
                  }}
                />
              </label>
            </div>
          )}

          <div className="text-center">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{institution.name_bn}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{institution.address_bn || institution.address || 'বাংলাদেশ'}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
