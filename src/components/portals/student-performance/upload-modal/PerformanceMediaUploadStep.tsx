import React from 'react';
import { CheckCircle2, Image as ImageIcon, Play, RotateCcw, Upload, Video } from 'lucide-react';

interface PerformanceMediaUploadStepProps {
  formMediaType: 'photo' | 'video';
  setFormMediaType: (val: 'photo' | 'video') => void;
  formMediaUrl: string;
  setFormMediaUrl: (val: string) => void;
  formThumbnailUrl: string;
  setFormThumbnailUrl: (val: string) => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onVideoFileUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isUploadingVideo?: boolean;
  uploadedVideoInfo?: string;
  onVideoUrlInput: (url: string) => void;
}

export const PerformanceMediaUploadStep: React.FC<PerformanceMediaUploadStepProps> = ({
  formMediaType,
  setFormMediaType,
  formMediaUrl,
  setFormMediaUrl,
  formThumbnailUrl,
  setFormThumbnailUrl,
  onFileUpload,
  onVideoFileUpload,
  isUploadingVideo = false,
  uploadedVideoInfo = '',
  onVideoUrlInput,
}) => {
  return (
    <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs">
          ২
        </div>
        <label className="font-black text-sm text-slate-900 dark:text-white">
          ছবি অথবা ভিডিও আপলোড <span className="text-rose-500">*</span>
        </label>
      </div>

      {/* Media Type Switcher */}
      <div className="flex p-1 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 max-w-xs">
        <button
          type="button"
          onClick={() => setFormMediaType('photo')}
          className={`flex-1 py-2 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
            formMediaType === 'photo'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          <span>ছবি (Photo)</span>
        </button>
        <button
          type="button"
          onClick={() => setFormMediaType('video')}
          className={`flex-1 py-2 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
            formMediaType === 'video'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Video className="w-4 h-4" />
          <span>ভিডিও (Video / YouTube)</span>
        </button>
      </div>

      {/* Media Upload Fields */}
      {formMediaType === 'photo' ? (
        <div className="space-y-3">
          <label className="cursor-pointer flex flex-col items-center justify-center p-6 border-2 border-dashed border-emerald-500/50 rounded-2xl bg-white dark:bg-slate-900 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 transition-colors">
            <Upload className="w-8 h-8 text-emerald-600 mb-2" />
            <span className="font-bold text-slate-800 dark:text-slate-200">
              মোবাইল বা কম্পিউটার থেকে ছবি নির্বাচন করুন
            </span>
            <span className="text-[11px] text-slate-400 mt-1">PNG, JPG, WEBP (অটো-অপটিমাইজ হবে)</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onFileUpload}
              className="hidden"
            />
          </label>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              অথবা ছবির সরাসরি ওয়েব লিঙ্ক (Image URL)
            </label>
            <input
              type="url"
              placeholder={
                formMediaUrl.startsWith('data:')
                  ? 'অপটিমাইজড ছবি সংযুক্ত আছে (বদলাতে নতুন URL দিন)'
                  : 'https://images.unsplash.com/photo-...'
              }
              value={formMediaUrl.startsWith('data:') ? '' : formMediaUrl}
              onChange={(e) => {
                setFormMediaUrl(e.target.value);
                setFormThumbnailUrl(e.target.value);
              }}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {onVideoFileUpload && (
            <label
              className={`cursor-pointer flex flex-col items-center justify-center p-5 border-2 border-dashed border-rose-400/70 rounded-2xl bg-white dark:bg-slate-900 hover:bg-rose-50/40 dark:hover:bg-rose-950/20 transition-colors ${
                isUploadingVideo ? 'opacity-70 pointer-events-none' : ''
              }`}
            >
              {isUploadingVideo ? (
                <RotateCcw className="w-7 h-7 text-rose-600 animate-spin mb-2" />
              ) : (
                <Video className="w-7 h-7 text-rose-600 mb-2" />
              )}
              <span className="font-bold text-slate-800 dark:text-slate-200 text-center">
                {isUploadingVideo
                  ? 'ভিডিও সার্ভারে আপলোড ও থাম্বনেইল তৈরি হচ্ছে...'
                  : 'মোবাইল বা কম্পিউটার থেকে সরাসরি ভিডিও আপলোড করুন'}
              </span>
              <span className="text-[11px] text-slate-400 mt-1 text-center">
                MP4, WebM বা MOV (সর্বোচ্চ ২৫ মেগাবাইট • নিরাপদ সার্ভার স্ট্রিমিং)
              </span>
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                onChange={onVideoFileUpload}
                disabled={isUploadingVideo}
                className="hidden"
              />
            </label>
          )}

          {uploadedVideoInfo && (
            <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="truncate">{uploadedVideoInfo}</span>
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              অথবা ইউটিউব ভিডিও লিঙ্ক / সরাসরি ভিডিও URL <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="উদা: https://www.youtube.com/watch?v=..."
              value={formMediaUrl.startsWith('data:') ? '' : formMediaUrl}
              onChange={(e) => onVideoUrlInput(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              ভিডিও কভার ছবি (Thumbnail URL)
            </label>
            <input
              type="url"
              placeholder={
                formThumbnailUrl.startsWith('data:')
                  ? 'ভিডিও থেকে স্বয়ংক্রিয় কভার ছবি তৈরি হয়েছে'
                  : 'অটো জেনারেট না হলে কভার ছবির লিঙ্ক দিন...'
              }
              value={formThumbnailUrl.startsWith('data:') ? '' : formThumbnailUrl}
              onChange={(e) => setFormThumbnailUrl(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>
      )}

      {/* Media Preview Box */}
      {formMediaUrl && (
        <div className="relative rounded-2xl overflow-hidden h-36 bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
          {formMediaType === 'video' && !formThumbnailUrl && formMediaUrl.startsWith('/api/media/performances/') ? (
            <video
              src={formMediaUrl}
              muted
              playsInline
              preload="metadata"
              className="w-full h-full object-cover opacity-90"
            />
          ) : (
            <img
              src={formThumbnailUrl || formMediaUrl}
              alt="Preview"
              className="w-full h-full object-cover opacity-90"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          )}
          <div className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-bold">
            {formMediaType === 'video' ? 'ভিডিও প্রিভিউ' : 'ছবি প্রিভিউ'}
          </div>
          {formMediaType === 'video' && (
            <div className="absolute w-10 h-10 rounded-full bg-rose-600 text-white flex items-center justify-center">
              <Play className="w-5 h-5 ml-0.5 fill-current" />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
