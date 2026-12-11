import React, { useState, useRef } from 'react';
import { PenTool, RotateCcw, Stamp, Upload } from 'lucide-react';
import { optimizeBrandingAssetToDataUrl, validateImageFileWithMagicBytes } from '../../../utils/fileCompression';
import { safeStorage, fetchWithAuthRetry, invalidateSettingsBundleCache } from '../../../utils/safeStorage';
import { Institution } from '../../../types';

interface SignatureSettingsTabProps {
  institution: Institution;
  isMadrasa: boolean;
  userSignature: string;
  setUserSignature: (sig: string) => void;
  controllerSignature: string;
  setControllerSignature: (sig: string) => void;
  updateInstitution: (data: Partial<Institution>) => void;
  showToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const SignatureSettingsTab: React.FC<SignatureSettingsTabProps> = ({
  institution,
  isMadrasa,
  userSignature,
  setUserSignature,
  controllerSignature,
  setControllerSignature,
  updateInstitution,
  showToast,
}) => {
  const principalSigStorageKey = `cdhnms_principal_signature_${institution.id || 'inst-001'}`;
  const controllerSigStorageKey = `cdhnms_controller_signature_${institution.id || 'inst-001'}`;

  const [isDrawingSig, setIsDrawingSig] = useState<boolean>(false);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawingControllerSig, setIsDrawingControllerSig] = useState<boolean>(false);
  const controllerSigCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const persistSignatureToServer = async (
    assetType: 'sig' | 'controller_sig',
    dataUrl: string,
    successMsg: string
  ) => {
    const targetInstId = institution.id || 'inst-001';
    const storageKey = assetType === 'sig' ? principalSigStorageKey : controllerSigStorageKey;
    const fieldName = assetType === 'sig' ? 'signature_url' : 'controller_signature_url';

    if (assetType === 'sig') {
      setUserSignature(dataUrl);
    } else {
      setControllerSignature(dataUrl);
    }
    safeStorage.setItem(storageKey, dataUrl);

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
        } else {
          setControllerSignature(savedUrl);
        }
        safeStorage.setItem(storageKey, savedUrl);
        updateInstitution({
          [fieldName]: savedUrl,
          ...(serverUpdatedAt ? { updated_at: serverUpdatedAt } : {}),
        } as Partial<Institution>);
        invalidateSettingsBundleCache(targetInstId);
        showToast(successMsg, 'success');
      } else {
        let errMsg = 'সার্ভারে স্বাক্ষর সেভ করতে সমস্যা হয়েছে। অনুগ্রহ করে বৈধ PNG/JPG/WebP ছবি দিন।';
        try {
          const errJson = await res.json();
          if (errJson?.error) errMsg = String(errJson.error);
        } catch {
          // keep fallback error
        }
        showToast(errMsg, 'error');
      }
    } catch {
      showToast('নেটওয়ার্ক ত্রুটির কারণে সার্ভারে স্বাক্ষর সিঙ্ক করা যায়নি।', 'error');
    }
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDrawingSig(true);
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const drawSignature = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawingSig) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawingSig) return;
    setIsDrawingSig(false);
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    void persistSignatureToServer(
      'sig',
      dataUrl,
      'মুহতামিম / অধ্যক্ষের ডিজিটাল স্বাক্ষর সার্ভার ডাটাবেসে সংরক্ষিত হয়েছে!'
    );
  };

  const clearSignatureCanvas = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setUserSignature('');
    safeStorage.removeItem(principalSigStorageKey);
    updateInstitution({ signature_url: '' });
    invalidateSettingsBundleCache(institution.id || 'inst-001');
    showToast('মুহতামিম / অধ্যক্ষের স্বাক্ষর মুছে ফেলা হয়েছে।', 'info');
  };

  const startDrawingController = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDrawingControllerSig(true);
    const canvas = controllerSigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const drawControllerSignature = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawingControllerSig) return;
    const canvas = controllerSigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  const stopDrawingController = () => {
    if (!isDrawingControllerSig) return;
    setIsDrawingControllerSig(false);
    const canvas = controllerSigCanvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    void persistSignatureToServer(
      'controller_sig',
      dataUrl,
      'পরীক্ষা নিয়ন্ত্রক / ইনচার্জের ডিজিটাল স্বাক্ষর সার্ভার ডাটাবেসে সংরক্ষিত হয়েছে!'
    );
  };

  const clearControllerSignatureCanvas = () => {
    const canvas = controllerSigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setControllerSignature('');
    safeStorage.removeItem(controllerSigStorageKey);
    updateInstitution({ controller_signature_url: '' });
    invalidateSettingsBundleCache(institution.id || 'inst-001');
    showToast('পরীক্ষা নিয়ন্ত্রকের স্বাক্ষর মুছে ফেলা হয়েছে।', 'info');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Signature 1: Principal / Muhtamim Signature */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <PenTool className="w-4 h-4 text-emerald-700" />
            <h3 className="text-sm font-black text-slate-900">১. {isMadrasa ? 'মুহতামিম / অধ্যক্ষের স্বাক্ষর' : 'অধ্যক্ষ / প্রধান শিক্ষকের স্বাক্ষর'}</h3>
          </div>
          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-md text-[10px] font-bold">
            স্বয়ংক্রিয় সংযুক্তি
          </span>
        </div>

        <p className="text-xs text-slate-500">
          নিচের ক্যানভাসে সরাসরি মাউস বা টাচস্ক্রিনে স্বাক্ষর আঁকুন অথবা পিএনজি ইমেজ ফাইল আপলোড করুন।
        </p>

        <div className="border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 relative overflow-hidden">
          <canvas
            ref={sigCanvasRef}
            width={400}
            height={130}
            onMouseDown={startDrawing}
            onMouseMove={drawSignature}
            onMouseUp={stopDrawing}
            onMouseLeave={stopDrawing}
            className="w-full h-[130px] cursor-crosshair touch-none"
          />
          {!userSignature && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-slate-400 text-xs">
              এখানে স্বাক্ষর করুন (Sign Here)
            </div>
          )}
        </div>

        <div className="flex items-center justify-between">
          <button
            onClick={clearSignatureCanvas}
            className="text-xs text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ক্যানভাস মুছুন</span>
          </button>

          <label className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>পিএনজি আপলোড</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const check = await validateImageFileWithMagicBytes(file, 10 * 1024 * 1024);
                if (check.ok === false) {
                  showToast(check.error, 'error');
                  return;
                }
                try {
                  const optimized = await optimizeBrandingAssetToDataUrl(file, 'sig');
                  await persistSignatureToServer(
                    'sig',
                    optimized.dataUrl,
                    `স্বাক্ষর অটো-রিসাইজ (${optimized.kbFormatted}) হয়ে সার্ভারে সংরক্ষিত হয়েছে!`
                  );
                } catch (err: any) {
                  showToast(err?.message || 'স্বাক্ষর ফাইল প্রসেস করতে সমস্যা হয়েছে।', 'error');
                }
              }}
            />
          </label>
        </div>

        {userSignature && (
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">বর্তমান সংরক্ষিত স্বাক্ষর:</span>
            <img src={userSignature} alt="Principal Signature" className="h-10 w-auto object-contain" />
          </div>
        )}
      </div>

      {/* Signature 2: Controller / Office Incharge Signature */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <PenTool className="w-4 h-4 text-teal-700" />
            <h3 className="text-sm font-black text-slate-900">২. পরীক্ষা নিয়ন্ত্রক / ইনচার্জের স্বাক্ষর</h3>
          </div>
          <span className="px-2 py-0.5 bg-teal-100 text-teal-800 rounded-md text-[10px] font-bold">
            স্বয়ংক্রিয় সংযুক্তি
          </span>
        </div>

        <p className="text-xs text-slate-500">
          প্রবেশপত্র, মার্কশিট ও সনদের পরীক্ষা নিয়ন্ত্রক বা প্রস্তুতকারীর স্বাক্ষরের জন্য মাউস/টাচে আঁকুন বা আপলোড করুন।
        </p>

        <div className="border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 relative overflow-hidden">
          <canvas
            ref={controllerSigCanvasRef}
            width={400}
            height={130}
            onMouseDown={startDrawingController}
            onMouseMove={drawControllerSignature}
            onMouseUp={stopDrawingController}
            onMouseLeave={stopDrawingController}
            className="w-full h-[130px] cursor-crosshair touch-none"
          />
          {!controllerSignature && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-slate-400 text-xs">
              পরীক্ষা নিয়ন্ত্রকের স্বাক্ষর এখানে আঁকুন (Controller Sign)
            </div>
          )}
        </div>

        <div className="flex items-center justify-between">
          <button
            onClick={clearControllerSignatureCanvas}
            className="text-xs text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ক্যানভাস মুছুন</span>
          </button>

          <label className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>পিএনজি আপলোড</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const check = await validateImageFileWithMagicBytes(file, 10 * 1024 * 1024);
                if (check.ok === false) {
                  showToast(check.error, 'error');
                  return;
                }
                try {
                  const optimized = await optimizeBrandingAssetToDataUrl(file, 'sig');
                  await persistSignatureToServer(
                    'controller_sig',
                    optimized.dataUrl,
                    `পরীক্ষা নিয়ন্ত্রকের স্বাক্ষর অটো-রিসাইজ (${optimized.kbFormatted}) হয়ে সার্ভারে সংরক্ষিত হয়েছে!`
                  );
                } catch (err: any) {
                  showToast(err?.message || 'স্বাক্ষর ফাইল প্রসেস করতে সমস্যা হয়েছে।', 'error');
                }
              }}
            />
          </label>
        </div>

        {controllerSignature && (
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">বর্তমান সংরক্ষিত স্বাক্ষর:</span>
            <img src={controllerSignature} alt="Controller Signature" className="h-10 w-auto object-contain" />
          </div>
        )}
      </div>

      {/* Official Institutional Seal */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Stamp className="w-4 h-4 text-emerald-700" />
            <h3 className="text-sm font-black text-slate-900">৩. প্রাতিষ্ঠানিক অফিশিয়াল সিলমোহর</h3>
          </div>
          <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-md text-[10px] font-bold">
            এমবসড সিকিউরিটি
          </span>
        </div>

        <p className="text-xs text-slate-500">
          প্রতিটি ইস্যুকৃত সনদ ও ডকুমেন্টে এই অফিশিয়াল সিলমোহর স্বয়ংক্রিয়ভাবে খোদাইকৃত অবস্থায় প্রিন্ট হবে।
        </p>

        <div className="flex items-center justify-center p-6 bg-slate-50 rounded-xl border border-slate-200">
          {institution.seal_url ? (
            <img
              src={institution.seal_url}
              alt="Official Seal"
              className="w-28 h-28 object-contain"
            />
          ) : (
            <div className="w-28 h-28 rounded-full border-[3px] border-amber-600 bg-gradient-to-br from-amber-50 to-emerald-50 p-1 flex flex-col items-center justify-center text-center shadow-md">
              <div className="w-full h-full rounded-full border border-dashed border-amber-700/60 flex flex-col items-center justify-center p-1">
                <span className="text-[8px] font-black text-amber-900 leading-tight uppercase line-clamp-1">
                  {institution.name_bn}
                </span>
                <div className="text-amber-700 my-0.5 text-xs">{isMadrasa ? '★ ☪ ★' : '★ ★ ★'}</div>
                <span className="text-[7px] font-extrabold text-emerald-800 tracking-wider">OFFICIAL SEAL</span>
                <span className="text-[6px] text-amber-800 font-mono">EIIN: {institution.eiin || institution.eiin_or_reg_no || institution.code || 'N/A'}</span>
              </div>
            </div>
          )}
        </div>

        <div className="text-center">
          <p className="text-xs font-bold text-slate-700">{institution.name_bn}</p>
          <p className="text-[11px] text-slate-500">{institution.address_bn || institution.address || 'বাংলাদেশ'}</p>
        </div>
      </div>
    </div>
  );
};
