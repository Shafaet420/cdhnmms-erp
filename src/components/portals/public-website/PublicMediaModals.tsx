import React from 'react';
import { Award, ChevronLeft, ChevronRight, Film, Play, Video, X } from 'lucide-react';
import { CMSVideoItem } from '../../../types';
import { extractSafeYouTubeId, isSafeClientUrl } from '../../../utils/urlSanitizer';

interface PublicMediaModalsProps {
  isMadrasa: boolean;
  selectedVideoModal: CMSVideoItem | null;
  setSelectedVideoModal: (video: CMSVideoItem | null) => void;
  activeAlbum: any;
  lightboxImages: string[];
  lightboxIndex: number | null;
  setLightboxIndex: React.Dispatch<React.SetStateAction<number | null>>;
  selectedPerformanceModal: any;
  setSelectedPerformanceModal: (perf: any) => void;
  studentPerformances?: any[];
  likeStudentPerformance: (id: string) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const PublicMediaModals: React.FC<PublicMediaModalsProps> = ({
  isMadrasa,
  selectedVideoModal,
  setSelectedVideoModal,
  activeAlbum,
  lightboxImages,
  lightboxIndex,
  setLightboxIndex,
  selectedPerformanceModal,
  setSelectedPerformanceModal,
  studentPerformances = [],
  likeStudentPerformance,
}) => {
  const livePerformanceModal = selectedPerformanceModal
    ? studentPerformances.find((p) => p.id === selectedPerformanceModal.id) || selectedPerformanceModal
    : null;

  return (
    <>
      {/* Interactive Video Player Modal */}
      {selectedVideoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in">
          <div className="relative w-full max-w-3xl bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-700/80">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950 text-white">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-rose-600/30 text-rose-400">
                  <Film className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="font-bold text-sm text-white line-clamp-1">{selectedVideoModal.title}</h4>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span>{selectedVideoModal.category}</span>
                    <span>•</span>
                    <span>{selectedVideoModal.date}</span>
                    {selectedVideoModal.duration && (
                      <>
                        <span>•</span>
                        <span>{selectedVideoModal.duration}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setSelectedVideoModal(null)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Video Player */}
            <div className="relative aspect-video bg-black flex items-center justify-center">
              {(() => {
                const vidUrl = selectedVideoModal.video_url || '';
                const ytId =
                  extractSafeYouTubeId(selectedVideoModal.youtube_id) ||
                  extractSafeYouTubeId(vidUrl);

                if (ytId) {
                  return (
                    <iframe
                      src={`https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`}
                      title={selectedVideoModal.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  );
                }

                if (
                  isSafeClientUrl(vidUrl, false) &&
                  (vidUrl.endsWith('.mp4') || vidUrl.endsWith('.webm') || vidUrl.includes('blob:') || vidUrl.startsWith('/api/'))
                ) {
                  return (
                    <video
                      src={vidUrl}
                      controls
                      autoPlay
                      className="w-full h-full object-contain"
                    />
                  );
                }

                return (
                  <div className="p-8 text-center text-slate-400 space-y-3">
                    <Video className="w-12 h-12 mx-auto text-slate-600" />
                    <p className="text-xs text-white font-bold">{selectedVideoModal.title}</p>
                    {isSafeClientUrl(vidUrl, false) ? (
                      <a
                        href={vidUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-700 shadow-md"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>সরাসরি ভিডিও প্লেয়ারে খুলুন</span>
                      </a>
                    ) : (
                      <p className="text-xs text-amber-400">বৈধ ভিডিও লিঙ্ক পাওয়া যায়নি।</p>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Footer / Description */}
            {selectedVideoModal.description && (
              <div className="p-4 bg-slate-950/70 border-t border-slate-800 text-xs text-slate-300">
                <p>{selectedVideoModal.description}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Lightbox Photo Viewer Modal */}
      {lightboxIndex !== null && lightboxImages.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in">
          <button
            onClick={() => setLightboxIndex(null)}
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/20 hover:bg-white/40 text-white transition-colors z-10"
          >
            <X className="w-6 h-6" />
          </button>

          {lightboxImages.length > 1 && (
            <button
              onClick={() =>
                setLightboxIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : lightboxImages.length - 1))
              }
              className="absolute left-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/20 hover:bg-white/40 text-white transition-colors z-10"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}

          {lightboxImages.length > 1 && (
            <button
              onClick={() =>
                setLightboxIndex((prev) => (prev !== null && prev < lightboxImages.length - 1 ? prev + 1 : 0))
              }
              className="absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/20 hover:bg-white/40 text-white transition-colors z-10"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          )}

          <div className="max-w-4xl max-h-[85vh] flex flex-col items-center">
            {isSafeClientUrl(lightboxImages[lightboxIndex], false) ? (
              <img
                src={lightboxImages[lightboxIndex]}
                alt={`Gallery Image ${lightboxIndex + 1}`}
                className="max-w-full max-h-[75vh] object-contain rounded-2xl shadow-2xl border border-white/10"
              />
            ) : (
              <div className="p-8 text-center text-amber-300 text-xs bg-slate-900/80 rounded-2xl border border-white/10">
                বৈধ ছবির লিংক পাওয়া যায়নি।
              </div>
            )}
            <div className="mt-4 flex items-center justify-between w-full text-white text-xs font-bangla px-2">
              <span className="font-bold">{activeAlbum?.title || 'ফটো গ্যালারি'}</span>
              <span className="bg-white/20 px-3 py-1 rounded-full text-xs font-mono">
                {lightboxIndex + 1} / {lightboxImages.length}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Student Performance Details / Player Modal */}
      {livePerformanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                    {livePerformanceModal.category}
                  </span>
                  {livePerformanceModal.appreciation_badge && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-400 text-slate-950 flex items-center gap-1">
                      <Award size={10} />
                      {livePerformanceModal.appreciation_badge}
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white mt-1">
                  {livePerformanceModal.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedPerformanceModal(null)}
                className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 bg-slate-100/50 dark:bg-slate-950/30">
              <div className="rounded-2xl overflow-hidden bg-black flex items-center justify-center max-h-[50vh]">
                {livePerformanceModal.media_type === 'video' ? (
                  (() => {
                    const mUrl = String(livePerformanceModal.media_url || '');
                    const ytId = extractSafeYouTubeId(mUrl);
                    if (ytId) {
                      return (
                        <iframe
                          src={`https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`}
                          title={livePerformanceModal.title}
                          className="w-full aspect-video border-0 max-h-[50vh]"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      );
                    }
                    if (isSafeClientUrl(mUrl, false)) {
                      return (
                        <video
                          controls
                          autoPlay
                          src={mUrl}
                          className="w-full max-h-[50vh] object-contain"
                        />
                      );
                    }
                    return (
                      <div className="p-8 text-center text-amber-400 text-xs">
                        বৈধ ভিডিও লিঙ্ক পাওয়া যায়নি।
                      </div>
                    );
                  })()
                ) : isSafeClientUrl(livePerformanceModal.media_url, false) ? (
                  <img
                    src={livePerformanceModal.media_url}
                    alt={livePerformanceModal.title}
                    className="w-full max-h-[50vh] object-contain"
                  />
                ) : (
                  <div className="p-8 text-center text-amber-400 text-xs">
                    বৈধ ছবির লিঙ্ক পাওয়া যায়নি।
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="text-slate-400">অংশগ্রহণকারী:</span>{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {livePerformanceModal.student_names?.join(', ') || 'শিক্ষার্থী'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400">তারিখ:</span>{' '}
                    <span className="font-mono">{livePerformanceModal.performance_date}</span>
                  </div>
                  {livePerformanceModal.score !== undefined && (
                    <div className="font-bold text-amber-500">
                      স্কোর: {livePerformanceModal.score} / ১০০
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => likeStudentPerformance(livePerformanceModal.id)}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold hover:bg-rose-100 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                  >
                    ❤️ {isMadrasa ? 'মাশাআল্লাহ' : 'অভিনন্দন'} ({livePerformanceModal.likes_count || 0})
                  </button>
                </div>

                {livePerformanceModal.remarks && (
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl text-xs text-emerald-900 dark:text-emerald-200 border border-emerald-100 dark:border-emerald-800/40 italic">
                    "{livePerformanceModal.remarks}"
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
