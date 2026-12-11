import React, { useState } from 'react';
import { Film, Image as ImageIcon, Play, Video } from 'lucide-react';
import { CMSVideoItem } from '../../../types';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';

interface PublicGalleryPhotosPanelProps {
  isMadrasa: boolean;
  galleryAlbums: any[];
  onOpenAlbumLightbox: (album: any, images: string[], index: number) => void;
}

export const PublicGalleryPhotosPanel: React.FC<PublicGalleryPhotosPanelProps> = ({
  isMadrasa,
  galleryAlbums,
  onOpenAlbumLightbox,
}) => {
  const [selectedGalleryCategory, setSelectedGalleryCategory] = useState<string>('all');

  const filteredAlbums = galleryAlbums.filter(
    (alb) => selectedGalleryCategory === 'all' || alb.category === selectedGalleryCategory
  );

  return (
    <div className="space-y-6">
      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5 pb-2">
        {[
          { id: 'all', label: 'সকল ছবি ও অ্যালবাম' },
          { id: 'Campus', label: 'ক্যাম্পাস ও পরিবেশ' },
          { id: 'Quran Recitation', label: isMadrasa ? 'হিফজ ও কুরআন প্রতিযোগিতা' : 'একাডেমিক ও মেধা প্রতিযোগিতা' },
          { id: 'Annual Sports', label: 'বার্ষিক ক্রীড়া' },
          { id: 'Prize Giving', label: 'পুরস্কার বিতরণী ও সমাবর্তন' },
          { id: 'Events', label: isMadrasa ? 'ইভেন্টস ও মাহফিল' : 'ইভেন্টস ও উৎসব' },
        ].map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedGalleryCategory(cat.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              selectedGalleryCategory === cat.id
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Albums Grid */}
      <div className="space-y-8">
        {filteredAlbums.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <ImageIcon className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700" />
            <p className="font-bold text-sm">এই ক্যাটাগরিতে কোনো অ্যালবাম নেই</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAlbums.map((album) => {
              const safeImages = (Array.isArray(album.images) ? album.images : []).filter((img: string) =>
                isSafeClientUrl(img, false)
              );
              const safeCover = isSafeClientUrl(album.cover_image, false)
                ? album.cover_image
                : safeImages[0] || '';
              const lightboxList = safeImages.length > 0 ? safeImages : safeCover ? [safeCover] : [];
              return (
              <div
                key={album.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-md hover:border-emerald-500/50 transition-all flex flex-col group"
              >
                <div
                  onClick={() => lightboxList.length > 0 && onOpenAlbumLightbox(album, lightboxList, 0)}
                  className="relative h-52 bg-slate-100 dark:bg-slate-800 overflow-hidden cursor-pointer"
                >
                  {safeCover ? (
                    <img
                      src={safeCover}
                      alt={album.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <ImageIcon className="w-10 h-10 opacity-40" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex flex-col justify-end p-4 text-white">
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white w-fit mb-1">
                      {album.category}
                    </span>
                    <h3 className="font-bold text-base text-white group-hover:text-emerald-300 transition-colors">
                      {album.title}
                    </h3>
                    <div className="flex items-center justify-between text-xs text-slate-300 mt-1">
                      <span>তারিখ: {album.date}</span>
                      <span className="flex items-center gap-1">
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>{lightboxList.length} টি ছবি</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Thumbnails preview */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 overflow-x-auto">
                  {safeImages.map((img: string, imgIdx: number) => (
                    <img
                      key={imgIdx}
                      src={img}
                      alt={`Thumbnail ${imgIdx + 1}`}
                      onClick={() => onOpenAlbumLightbox(album, lightboxList, imgIdx)}
                      className="w-12 h-12 rounded-lg object-cover cursor-pointer hover:opacity-80 transition-opacity border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ))}
                  <button
                    onClick={() => lightboxList.length > 0 && onOpenAlbumLightbox(album, lightboxList, 0)}
                    className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0 ml-auto px-2"
                  >
                    সব দেখুন →
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

interface PublicGalleryVideosPanelProps {
  isMadrasa: boolean;
  videoGallery: CMSVideoItem[];
  setSelectedVideoModal: (video: CMSVideoItem | null) => void;
}

export const PublicGalleryVideosPanel: React.FC<PublicGalleryVideosPanelProps> = ({
  isMadrasa,
  videoGallery,
  setSelectedVideoModal,
}) => {
  const [selectedVideoCategory, setSelectedVideoCategory] = useState<string>('all');

  const filteredVideos = videoGallery.filter(
    (vid) => selectedVideoCategory === 'all' || vid.category === selectedVideoCategory
  );

  return (
    <div className="space-y-6">
      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5 pb-2">
        {[
          { id: 'all', label: 'সকল ভিডিও' },
          { id: 'Quran Recitation', label: isMadrasa ? 'হিফজ ও কুরআন প্রতিযোগিতা' : 'একাডেমিক ও মেধা প্রতিযোগিতা' },
          { id: 'Documentary', label: 'ক্যাম্পাস প্রামাণ্যচিত্র' },
          { id: 'Annual Sports', label: 'বার্ষিক ক্রীড়া ও কসরত' },
          { id: 'Events', label: isMadrasa ? 'বার্ষিক মাহফিল ও সমাবেশ' : 'বার্ষিক অনুষ্ঠান ও সমাবেশ' },
          { id: 'Lecture', label: isMadrasa ? 'নসিহত ও বয়ান' : 'সেমিনার ও লেকচার' },
        ].map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedVideoCategory(cat.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              selectedVideoCategory === cat.id
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Videos Grid */}
      <div className="space-y-8">
        {filteredVideos.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <Video className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700" />
            <p className="font-bold text-sm">এই ক্যাটাগরিতে কোনো ভিডিও নেই</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredVideos.map((video) => (
              <div
                key={video.id}
                onClick={() => setSelectedVideoModal(video)}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-lg hover:border-emerald-500/50 transition-all flex flex-col group cursor-pointer"
              >
                <div className="relative h-48 bg-slate-900 overflow-hidden">
                  <img
                    src={
                      video.thumbnail_url && isSafeClientUrl(video.thumbnail_url, false)
                        ? video.thumbnail_url
                        : 'https://images.unsplash.com/photo-1585036156171-384164a8c675?w=800&auto=format&fit=crop&q=80'
                    }
                    alt={video.title}
                    className="w-full h-full object-cover group-hover:scale-105 opacity-90 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-between p-3.5 text-white">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-600 text-white shadow-xs">
                        {video.category}
                      </span>
                      {video.duration && (
                        <span className="text-[10px] bg-black/80 px-2 py-0.5 rounded-md text-white font-mono">
                          {video.duration}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-center my-auto">
                      <div className="w-12 h-12 rounded-full bg-rose-600/90 group-hover:bg-rose-600 group-hover:scale-110 text-white flex items-center justify-center shadow-xl transition-all">
                        <Play className="w-6 h-6 ml-0.5 fill-current" />
                      </div>
                    </div>

                    <div className="text-xs text-slate-300">
                      <span>তারিখ: {video.date}</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors line-clamp-2">
                    {video.title}
                  </h3>
                  {video.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {video.description}
                    </p>
                  )}
                  <div className="pt-2 flex items-center justify-between text-xs font-bold text-emerald-600 dark:text-emerald-400 border-t border-slate-100 dark:border-slate-800">
                    <span className="flex items-center gap-1">
                      <Film className="w-3.5 h-3.5" /> ভিডিও প্লে করুন
                    </span>
                    <span>ভিডিও দেখুন →</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
