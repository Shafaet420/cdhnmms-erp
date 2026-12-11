import React from 'react';
import { Edit, Sliders, Trash2 } from 'lucide-react';
import { BannerSlide } from '../../../../types';

interface CMSSliderShowcaseGridProps {
  bannerSlides: BannerSlide[];
  onToggleSlideActive: (id: string) => void;
  onEditSlide: (slide: BannerSlide) => void;
  onDeleteSlide: (id: string) => void;
}

export const CMSSliderShowcaseGrid: React.FC<CMSSliderShowcaseGridProps> = ({
  bannerSlides,
  onToggleSlideActive,
  onEditSlide,
  onDeleteSlide,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
          <Sliders className="w-4 h-4 text-emerald-600" />
          <span>হোমপেজ স্লাইডার স্লাইডসমূহ ({bannerSlides.length} টি)</span>
        </h4>
        <span className="text-[11px] text-slate-500">
          ওয়েবসাইটের প্রচ্ছদে স্বয়ংক্রিয়ভাবে পরিবর্তিত হবে
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {bannerSlides.map((slide, idx) => (
          <div
            key={slide.id || idx}
            className={`p-3 rounded-2xl border transition-all ${
              slide.is_active
                ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 shadow-xs'
                : 'bg-slate-100/60 dark:bg-slate-900/60 border-dashed border-slate-300 dark:border-slate-700 opacity-60'
            }`}
          >
            <div className="relative rounded-xl overflow-hidden h-32 bg-slate-100 dark:bg-slate-900 mb-2">
              <img src={slide.image_url} alt={slide.title_bn || 'স্লাইড'} className="w-full h-full object-cover" />
              {slide.badge && (
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-slate-950 shadow-xs">
                  {slide.badge}
                </span>
              )}
              <span className="absolute bottom-1 right-2 px-2 py-0.5 rounded text-[10px] bg-black/70 text-white font-mono">
                স্লাইড #{idx + 1}
              </span>
            </div>

            <div className="space-y-1">
              <h5 className="font-bold text-xs text-slate-900 dark:text-white line-clamp-1">
                {slide.title_bn || 'শিরোনামহীন স্লাইড'}
              </h5>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                {slide.subtitle_bn || 'সাবটাইটেল নেই'}
              </p>
            </div>

            <div className="pt-2 mt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => onToggleSlideActive(slide.id)}
                className={`px-2 py-1 rounded-lg font-bold text-[10px] ${
                  slide.is_active
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                {slide.is_active ? 'সক্রিয় (Active)' : 'নিষ্ক্রিয়'}
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onEditSlide(slide)}
                  className="p-1 text-slate-600 hover:text-emerald-600 rounded"
                >
                  <Edit className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSlide(slide.id)}
                  className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
