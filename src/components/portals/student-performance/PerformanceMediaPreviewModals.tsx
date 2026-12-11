import React from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { StudentPerformance } from '../../../types';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { extractYouTubeId } from './studentPerformanceHelpers';

interface PerformanceMediaPreviewModalsProps {
  activeVideoModal: StudentPerformance | null;
  onCloseVideo: () => void;
  activePhotoModal: StudentPerformance | null;
  onClosePhoto: () => void;
}

const VALID_YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export const PerformanceMediaPreviewModals: React.FC<PerformanceMediaPreviewModalsProps> = ({
  activeVideoModal,
  onCloseVideo,
  activePhotoModal,
  onClosePhoto,
}) => {
  const safePhotoUrl =
    activePhotoModal && isSafeClientUrl(activePhotoModal.media_url, false)
      ? activePhotoModal.media_url
      : null;

  return (
    <>
      {/* VIDEO PLAYER MODAL */}
      {activeVideoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          onClick={onCloseVideo}
        >
          <div
            className="bg-slate-900 rounded-3xl p-4 sm:p-6 w-full max-w-4xl shadow-2xl border border-slate-800 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-white border-b border-slate-800 pb-3">
              <div className="min-w-0 pr-4">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-600 text-white inline-block mb-1">
                  ভিডিও পারফরম্যান্স
                </span>
                <h3 className="font-bold text-base truncate">{activeVideoModal.title}</h3>
                <p className="text-xs text-slate-400">
                  শিক্ষার্থী: {(activeVideoModal.student_names || []).join(', ')} • তারিখ: {activeVideoModal.performance_date}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseVideo}
                className="p-2 text-slate-400 hover:text-white rounded-full bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative aspect-video rounded-2xl overflow-hidden bg-black shadow-inner flex items-center justify-center">
              {(() => {
                const rawUrl = activeVideoModal.media_url;
                const ytId = extractYouTubeId(rawUrl);
                if (ytId && VALID_YOUTUBE_ID_RE.test(ytId)) {
                  return (
                    <iframe
                      src={`https://www.youtube.com/embed/${ytId}?autoplay=1`}
                      title={activeVideoModal.title}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    ></iframe>
                  );
                }
                if (isSafeClientUrl(rawUrl, false)) {
                  return (
                    <video src={rawUrl} controls autoPlay className="w-full h-full object-contain">
                      আপনার ব্রাউজারে ভিডিও প্লেব্যাক সমর্থন করে না।
                    </video>
                  );
                }
                return (
                  <div className="p-6 text-center text-slate-300 space-y-2">
                    <ShieldAlert className="w-8 h-8 text-amber-400 mx-auto" />
                    <p className="text-sm font-bold">ভিডিও লিঙ্কটি নিরাপদ বা বৈধ নয়</p>
                    <p className="text-xs text-slate-400">
                      নিরাপত্তার স্বার্থে এই মিডিয়াটি প্রদর্শন করা যায়নি।
                    </p>
                  </div>
                );
              })()}
            </div>

            {activeVideoModal.remarks && (
              <div className="p-3 rounded-2xl bg-slate-800/80 text-xs text-slate-300 border border-slate-700">
                <span className="font-bold text-emerald-400 block mb-0.5">
                  উস্তাদের প্রশংসা ({activeVideoModal.uploaded_by_name || 'শিক্ষক'}):
                </span>
                <p className="italic">"{activeVideoModal.remarks}"</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PHOTO LIGHTBOX MODAL */}
      {activePhotoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4"
          onClick={onClosePhoto}
        >
          <div
            className="bg-slate-900 rounded-3xl p-4 sm:p-6 w-full max-w-3xl shadow-2xl border border-slate-800 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-white border-b border-slate-800 pb-3">
              <div className="min-w-0 pr-4">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white inline-block mb-1">
                  ছবি ও ক্যালিগ্রাফি প্রদর্শনী
                </span>
                <h3 className="font-bold text-base truncate">{activePhotoModal.title}</h3>
                <p className="text-xs text-slate-400">
                  শিক্ষার্থী: {(activePhotoModal.student_names || []).join(', ')} • {activePhotoModal.performance_date}
                </p>
              </div>
              <button
                type="button"
                onClick={onClosePhoto}
                className="p-2 text-slate-400 hover:text-white rounded-full bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative min-h-[200px] max-h-[65vh] rounded-2xl overflow-hidden bg-black flex items-center justify-center">
              {safePhotoUrl ? (
                <img
                  src={safePhotoUrl}
                  alt={activePhotoModal.title}
                  className="max-h-[65vh] w-auto object-contain mx-auto rounded-xl"
                />
              ) : (
                <div className="p-6 text-center text-slate-300 space-y-2">
                  <ShieldAlert className="w-8 h-8 text-amber-400 mx-auto" />
                  <p className="text-sm font-bold">ছবির লিঙ্কটি নিরাপদ বা বৈধ নয়</p>
                  <p className="text-xs text-slate-400">
                    নিরাপত্তার স্বার্থে এই ছবিটি প্রদর্শন করা যায়নি।
                  </p>
                </div>
              )}
            </div>

            {activePhotoModal.remarks && (
              <div className="p-3 rounded-2xl bg-slate-800/80 text-xs text-slate-300 border border-slate-700">
                <span className="font-bold text-emerald-400 block mb-0.5">
                  শিক্ষকের মন্তব্য ({activePhotoModal.uploaded_by_name || 'উস্তাদ'}):
                </span>
                <p className="italic">"{activePhotoModal.remarks}"</p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
