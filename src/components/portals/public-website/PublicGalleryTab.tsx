import React, { useState } from 'react';
import { Image as ImageIcon, Sparkles, Video } from 'lucide-react';
import { CMSVideoItem } from '../../../types';
import {
  PublicGalleryPhotosPanel,
  PublicGalleryVideosPanel,
} from './PublicGalleryPhotosVideos';
import { PublicGalleryPerformances } from './PublicGalleryPerformances';

interface PublicGalleryTabProps {
  institution: any;
  isMadrasa: boolean;
  galleryAlbums: any[];
  videoGallery: CMSVideoItem[];
  studentPerformances: any[];
  onOpenAlbumLightbox: (album: any, images: string[], index: number) => void;
  setSelectedVideoModal: (video: CMSVideoItem | null) => void;
  setSelectedPerformanceModal: (perf: any) => void;
}

export const PublicGalleryTab: React.FC<PublicGalleryTabProps> = ({
  institution,
  isMadrasa,
  galleryAlbums,
  videoGallery,
  studentPerformances,
  onOpenAlbumLightbox,
  setSelectedVideoModal,
  setSelectedPerformanceModal,
}) => {
  const [galleryViewMode, setGalleryViewMode] = useState<'photos' | 'videos' | 'performances'>('photos');

  const currentInstId = institution?.id || 'inst-001';
  const instGalleryAlbums = (galleryAlbums || []).filter(
    (a) => (a.institution_id || 'inst-001') === currentInstId
  );
  const instVideoGallery = (videoGallery || []).filter(
    (v) => (v.institution_id || 'inst-001') === currentInstId
  );
  const instApprovedPerformances = (studentPerformances || []).filter(
    (p) =>
      (p.institution_id || 'inst-001') === currentInstId &&
      p.is_public === true &&
      String(p.approval_status || '').toLowerCase() === 'approved'
  );

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-8 animate-in fade-in duration-300">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-5">
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
            <ImageIcon className="w-4 h-4 text-emerald-600" />
            ছবি, ফটো ও ভিডিও চিত্রশালা
          </span>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            ক্যাম্পাস স্মৃতি ও ঐতিহাসিক মুহূর্তের চিত্রশালা
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {isMadrasa
              ? 'হিফজ সমাপনী পাগড়ি প্রদান, জাতীয় কেরাত প্রতিযোগিতা, বার্ষিক ক্রীড়া ও প্রাতিষ্ঠানিক পরিবেশ।'
              : 'বার্ষিক ক্রীড়া, সাংস্কৃতিক উৎসব, ল্যাবরেটরি প্রদর্শনী ও প্রাতিষ্ঠানিক পরিবেশ।'}
          </p>
        </div>

        {/* Gallery View Mode Toggle */}
        <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-2xl w-fit">
          <button
            onClick={() => setGalleryViewMode('photos')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              galleryViewMode === 'photos'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>📷 ফটো অ্যালবাম ({instGalleryAlbums.length})</span>
          </button>
          <button
            onClick={() => setGalleryViewMode('videos')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              galleryViewMode === 'videos'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <Video className="w-4 h-4" />
            <span>🎥 ভিডিও গ্যালারি ({instVideoGallery.length})</span>
          </button>
          <button
            onClick={() => setGalleryViewMode('performances')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              galleryViewMode === 'performances'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>🌟 ছাত্র-ছাত্রীদের মেধা ও অর্জন ({instApprovedPerformances.length})</span>
          </button>
        </div>

        {galleryViewMode === 'photos' && (
          <PublicGalleryPhotosPanel
            isMadrasa={isMadrasa}
            galleryAlbums={instGalleryAlbums}
            onOpenAlbumLightbox={onOpenAlbumLightbox}
          />
        )}

        {galleryViewMode === 'videos' && (
          <PublicGalleryVideosPanel
            isMadrasa={isMadrasa}
            videoGallery={instVideoGallery}
            setSelectedVideoModal={setSelectedVideoModal}
          />
        )}

        {galleryViewMode === 'performances' && (
          <PublicGalleryPerformances
            institution={institution}
            isMadrasa={isMadrasa}
            studentPerformances={instApprovedPerformances}
            setSelectedPerformanceModal={setSelectedPerformanceModal}
          />
        )}
      </div>
    </main>
  );
};
