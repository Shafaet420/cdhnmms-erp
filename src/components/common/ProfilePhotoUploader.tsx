import React, { useRef, useState } from 'react';
import { Camera, Link2, Loader2, Trash2, Upload } from 'lucide-react';
import { compressImageToDataUrl, isImageFile } from '../../utils/fileCompression.ts';
import { isSafeClientUrl } from '../../utils/urlSanitizer.ts';
import { EmployeeAvatar } from './EmployeeAvatar.tsx';

interface ProfilePhotoUploaderProps {
  photoUrl: string;
  gender?: string | null;
  name?: string;
  onChange: (nextUrl: string) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  disabled?: boolean;
  compact?: boolean;
}

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

export const ProfilePhotoUploader: React.FC<ProfilePhotoUploaderProps> = ({
  photoUrl,
  gender,
  name,
  onChange,
  showToast,
  disabled = false,
  compact = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');

  const hasPhoto = Boolean(photoUrl && photoUrl.trim());
  const isFemale = String(gender ?? '').trim().toLowerCase() === 'female';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || disabled) return;

    if (file.size > MAX_PHOTO_BYTES) {
      showToast('ছবির সাইজ ১০ মেগাবাইটের কম হতে হবে।', 'error');
      return;
    }
    if (!isImageFile(file)) {
      showToast('শুধুমাত্র JPG, PNG বা WebP ছবি আপলোড করা যাবে।', 'error');
      return;
    }

    setUploading(true);
    try {
      const compressed = await compressImageToDataUrl(file, 400, 0.75);
      onChange(compressed);
      showToast('প্রোফাইল ছবি সফলভাবে নির্বাচন করা হয়েছে।', 'success');
    } catch (err: any) {
      showToast(err?.message || 'ছবি প্রসেস করতে সমস্যা হয়েছে। অন্য ছবি চেষ্টা করুন।', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      showToast('অনুগ্রহ করে একটি বৈধ ছবির লিংক দিন।', 'error');
      return;
    }
    if (!isSafeClientUrl(trimmed, false)) {
      showToast('অনিরাপদ বা অবৈধ ছবির লিংক। https:// লিংক ব্যবহার করুন।', 'error');
      return;
    }
    onChange(trimmed);
    setUrlDraft('');
    setShowUrlInput(false);
    showToast('ছবির লিংক যুক্ত হয়েছে।', 'success');
  };

  const handleRemove = () => {
    if (disabled) return;
    onChange('');
    setShowUrlInput(false);
    setUrlDraft('');
    showToast('প্রোফাইল ছবি সরানো হয়েছে। পর্দাশীল ডিফল্ট আইকন দেখানো হবে।', 'info');
  };

  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-slate-50/70 ${
        compact ? 'p-3' : 'p-4'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="relative self-start sm:self-center">
          <EmployeeAvatar
            photoUrl={photoUrl}
            gender={gender}
            name={name}
            variant="square"
            className={compact ? 'w-16 h-16 shadow-sm' : 'w-20 h-20 shadow-sm'}
          />
          {!disabled && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              title="নতুন ছবি আপলোড করুন"
              className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center shadow-md border-2 border-white transition-colors disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-slate-700">
            প্রোফাইল ছবি (ঐচ্ছিক)
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
            {hasPhoto
              ? 'JPG, PNG বা WebP ছবি অটো-কম্প্রেস হয়ে সেভ হবে। চাইলে ছবি মুছে পর্দাশীল ডিফল্ট আইকন রাখতে পারবেন।'
              : isFemale
                ? 'ছবি না দিলে মহিলা শিক্ষিকা/স্টাফের জন্য ইসলামিক মুখাবয়বহীন (চোখ-নাক-মুখ ব্যতীত) পর্দাশীল আইকন দেখাবে।'
                : 'ছবি না দিলে পুরুষ শিক্ষক/স্টাফের জন্য মার্জিত মুখাবয়বহীন আইকন দেখাবে।'}
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2 mt-2.5">
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              {hasPhoto ? 'ছবি পরিবর্তন করুন' : 'ছবি আপলোড করুন'}
            </button>

            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => setShowUrlInput(prev => !prev)}
              className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <Link2 className="w-3.5 h-3.5" />
              ছবির লিংক
            </button>

            {hasPhoto && (
              <button
                type="button"
                disabled={disabled || uploading}
                onClick={handleRemove}
                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                ছবি মুছুন
              </button>
            )}
          </div>

          {showUrlInput && !disabled && (
            <div className="mt-2.5 flex items-center gap-2">
              <input
                type="url"
                value={urlDraft}
                onChange={e => setUrlDraft(e.target.value)}
                placeholder="https://example.com/photo.jpg"
                className="flex-1 min-w-0 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={handleApplyUrl}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold shrink-0"
              >
                যুক্ত করুন
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
