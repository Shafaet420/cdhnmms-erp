import React, { useState, useEffect } from 'react';
import {
  Edit,
  Film,
  Play,
  Save,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { CMSVideoItem, Institution } from '../../../types';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface CMSVideoTabProps {
  institution: Institution;
  isMadrasa: boolean;
  videoGallery: CMSVideoItem[];
  addVideoItem: (vid: any) => void;
  updateVideoItem: (id: string, data: any) => void;
  deleteVideoItem: (id: string) => void;
  showToast: (msg: string, type?: any) => void;
}

const extractYouTubeId = (url: string) => {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : null;
};

export const CMSVideoTab: React.FC<CMSVideoTabProps> = ({
  institution,
  isMadrasa,
  videoGallery,
  addVideoItem,
  updateVideoItem,
  deleteVideoItem,
  showToast,
}) => {
  const { isSubmitting, runWithLock } = useSubmitLock();
  const [videoForm, setVideoForm] = useState({
    title: '',
    category: (isMadrasa ? 'Quran Recitation' : 'Documentary') as CMSVideoItem['category'],
    video_url: '',
    thumbnail_url: '',
    date: new Date().toISOString().split('T')[0],
    duration: '০৫:০০ মিনিট',
    description: '',
  });
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!editingVideoId) {
      setVideoForm((prev) => ({
        ...prev,
        category: (isMadrasa ? 'Quran Recitation' : 'Documentary') as CMSVideoItem['category'],
      }));
    }
  }, [institution.id, isMadrasa, editingVideoId]);

  const handleVideoUrlChange = (url: string) => {
    const ytId = extractYouTubeId(url);
    if (ytId) {
      setVideoForm((prev) => ({
        ...prev,
        video_url: url,
        thumbnail_url: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
      }));
    } else {
      setVideoForm((prev) => ({
        ...prev,
        video_url: url,
      }));
    }
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoForm.title.trim()) {
      showToast('অনুগ্রহ করে ভিডিওর শিরোনাম লিখুন', 'warning');
      return;
    }
    if (!videoForm.video_url.trim() || !isSafeClientUrl(videoForm.video_url, false)) {
      showToast('অনুগ্রহ করে বৈধ ও নিরাপদ ভিডিওর লিংক বা ইউটিউব URL (https://...) প্রদান করুন', 'warning');
      return;
    }
    if (videoForm.thumbnail_url.trim() && !isSafeClientUrl(videoForm.thumbnail_url, true)) {
      showToast('থাম্বনেইল লিঙ্কটি নিরাপদ নয়। অনুগ্রহ করে বৈধ লিঙ্ক দিন।', 'warning');
      return;
    }

    await runWithLock(async () => {
      const ytId = extractYouTubeId(videoForm.video_url) || undefined;
      const finalThumb = videoForm.thumbnail_url || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : '');

      if (editingVideoId) {
        await updateVideoItem(editingVideoId, {
          title: videoForm.title.trim(),
          category: videoForm.category,
          video_url: videoForm.video_url.trim(),
          youtube_id: ytId,
          thumbnail_url: finalThumb,
          date: videoForm.date,
          duration: videoForm.duration.trim(),
          description: videoForm.description.trim(),
        });
        setEditingVideoId(null);
      } else {
        await addVideoItem({
          institution_id: institution.id,
          title: videoForm.title.trim(),
          category: videoForm.category,
          video_url: videoForm.video_url.trim(),
          youtube_id: ytId,
          thumbnail_url: finalThumb,
          date: videoForm.date,
          duration: videoForm.duration.trim(),
          description: videoForm.description.trim(),
        });
      }

      setVideoForm({
        title: '',
        category: isMadrasa ? 'Quran Recitation' : 'Documentary',
        video_url: '',
        thumbnail_url: '',
        date: new Date().toISOString().split('T')[0],
        duration: '',
        description: '',
      });
    });
  };

  const handleEditVideo = (vid: CMSVideoItem) => {
    setEditingVideoId(vid.id);
    setVideoForm({
      title: vid.title,
      category: vid.category,
      video_url: vid.video_url,
      thumbnail_url: vid.thumbnail_url || '',
      date: vid.date,
      duration: vid.duration || '',
      description: vid.description || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Form: Add / Edit Video */}
      <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
          <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Video className="w-5 h-5 text-emerald-600" />
            <span>{editingVideoId ? 'ভিডিও সম্পাদনা করুন' : 'নতুন ভিডিও আপলোড বা লিংক যোগ করুন'}</span>
          </h3>
          {editingVideoId && (
            <button
              onClick={() => {
                setEditingVideoId(null);
                setVideoForm({
                  title: '',
                  category: isMadrasa ? 'Quran Recitation' : 'Documentary',
                  video_url: '',
                  thumbnail_url: '',
                  date: new Date().toISOString().split('T')[0],
                  duration: '০৫:০০ মিনিট',
                  description: '',
                });
              }}
              className="text-xs text-rose-500 hover:underline flex items-center gap-1 font-bold"
            >
              <X className="w-3.5 h-3.5" /> বাতিল
            </button>
          )}
        </div>

        <form noValidate onSubmit={handleSaveVideo} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              ভিডিওর শিরোনাম (বাংলা) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder={isMadrasa ? 'উদা: বার্ষিক হিফজ সমাপনী পাগড়ি প্রদান ও দোয়ার মাহফিল' : 'উদা: বার্ষিক বিজ্ঞান প্রদর্শনী ও ক্যাম্পাস ডকুমেন্টারি'}
              value={videoForm.title}
              onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              ইউটিউব (YouTube) বা ভিডিও লিঙ্ক (URL) <span className="text-rose-500">*</span>
            </label>
            <input
              type="url"
              required
              placeholder="উদা: https://www.youtube.com/watch?v=..."
              value={videoForm.video_url}
              onChange={(e) => handleVideoUrlChange(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs focus:border-emerald-500 focus:outline-none"
            />
            <span className="text-[10px] text-slate-400 mt-1 block">
              ইউটিউব লিঙ্ক প্রদান করলে স্বয়ংক্রিয়ভাবে ভিডিও থাম্বনেইল ডিটেক্ট হবে।
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">ক্যাটাগরি</label>
              <select
                value={videoForm.category}
                onChange={(e) => setVideoForm({ ...videoForm, category: e.target.value as any })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium"
              >
                <option value="Quran Recitation">{isMadrasa ? 'হিফজ ও কুরআন প্রতিযোগিতা' : 'সহশিক্ষা ও মেধা প্রতিযোগিতা'}</option>
                <option value="Events">{isMadrasa ? 'বার্ষিক মাহফিল ও সমাবেশ' : 'বার্ষিক উৎসব ও সেমিনার'}</option>
                <option value="Documentary">ক্যাম্পাস প্রামাণ্যচিত্র (Documentary)</option>
                <option value="Annual Sports">বার্ষিক ক্রীড়া ও কসরত</option>
                <option value="Lecture">{isMadrasa ? 'নসিহত ও বয়ান' : 'বিশেষ লেকচার ও কর্মশালা'}</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">ভিডিও দৈর্ঘ্য (Duration)</label>
              <input
                type="text"
                placeholder="উদা: ১২:৪৫ মিনিট"
                value={videoForm.duration}
                onChange={(e) => setVideoForm({ ...videoForm, duration: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          </div>

          {videoForm.thumbnail_url && (
            <div className="space-y-1">
              <label className="block font-bold text-slate-700 dark:text-slate-200">থাম্বনেইল প্রিভিউ</label>
              <div className="relative rounded-xl overflow-hidden h-32 border border-slate-200 dark:border-slate-700">
                <img
                  src={videoForm.thumbnail_url}
                  alt="Thumbnail"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                  <div className="w-10 h-10 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-lg">
                    <Play className="w-5 h-5 ml-0.5 fill-current" />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">ভিডিও বিবরণ / সারাংশ</label>
            <textarea
              rows={2}
              placeholder="ভিডিও সম্পর্কে সংক্ষিপ্ত বিবরণ লিখুন..."
              value={videoForm.description}
              onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <ActionSubmitButton
            isSubmitting={isSubmitting}
            label={editingVideoId ? 'ভিডিও তথ্য সংরক্ষণ করুন' : 'ভিডিও গ্যালারিতে যোগ করুন'}
            loadingLabel="সংরক্ষণ হচ্ছে..."
            icon={<Save className="w-4 h-4" />}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl shadow-md text-sm"
          />
        </form>
      </div>

      {/* Right List: All Video Items */}
      <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
        <div className="border-b border-slate-100 dark:border-slate-700 pb-4">
          <h3 className="font-black text-base text-slate-900 dark:text-white">ভিডিও গ্যালারির সকল ভিডিও</h3>
          <p className="text-xs text-slate-500">মোট {videoGallery.length} টি ভিডিও সরাসরি ওয়েবসাইটে দৃশ্যমান</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[700px] overflow-y-auto pr-1">
          {videoGallery.map((vid) => (
            <div
              key={vid.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between"
            >
              <div className="relative h-36 bg-slate-900 flex items-center justify-center">
                {vid.thumbnail_url ? (
                  <img
                    src={vid.thumbnail_url}
                    alt={vid.title}
                    className="w-full h-full object-cover opacity-85"
                  />
                ) : (
                  <Video className="w-10 h-10 text-slate-600" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-between p-3 text-white">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-600 text-white flex items-center gap-1">
                      <Film className="w-3 h-3" />
                      <span>{vid.category}</span>
                    </span>
                    {vid.duration && (
                      <span className="text-[10px] bg-black/70 px-1.5 py-0.5 rounded text-white font-mono">
                        {vid.duration}
                      </span>
                    )}
                  </div>

                  <div>
                    <h4 className="font-bold text-sm text-white line-clamp-1">{vid.title}</h4>
                    <p className="text-[10px] text-slate-300">{vid.date}</p>
                  </div>
                </div>

                {isSafeClientUrl(vid.video_url, false) && (
                  <a
                    href={vid.video_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute inset-0 flex items-center justify-center group"
                  >
                    <div className="w-10 h-10 rounded-full bg-rose-600/90 group-hover:bg-rose-600 text-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-110">
                      <Play className="w-5 h-5 ml-0.5 fill-current" />
                    </div>
                  </a>
                )}
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-between border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => handleEditVideo(vid)}
                  className="text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-emerald-600 flex items-center gap-1 cursor-pointer"
                >
                  <Edit className="w-3.5 h-3.5" /> সম্পাদনা
                </button>
                {confirmDeleteId === vid.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        deleteVideoItem(vid.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 cursor-pointer"
                    >
                      নিশ্চিত?
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold cursor-pointer"
                    >
                      না
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(vid.id)}
                    className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> মুছুন
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
