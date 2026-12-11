import React, { useState, useEffect } from 'react';
import {
  Building,
  Award,
  UserPlus,
  Search,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import heroCampusImg from '../../../../assets/images/madrasah_campus_hero_1790856913447.jpg';
import { HeroSlideItem, LayoutTheme, PublicWebsiteTab } from '../types';

interface PublicHomeHeroBannerProps {
  institution: any;
  websiteConfig: any;
  isMadrasa: boolean;
  activeLayoutTheme: LayoutTheme;
  activeSlides: HeroSlideItem[];
  setActiveTab: (tab: PublicWebsiteTab) => void;
}

export const PublicHomeHeroBanner: React.FC<PublicHomeHeroBannerProps> = ({
  institution,
  websiteConfig,
  isMadrasa,
  activeLayoutTheme,
  activeSlides,
  setActiveTab,
}) => {
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [isSlidePaused, setIsSlidePaused] = useState(false);

  useEffect(() => {
    if (activeSlides.length <= 1 || isSlidePaused) return;
    const interval = setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % activeSlides.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [activeSlides.length, isSlidePaused]);

  const safeSlideIndex = currentSlideIndex < activeSlides.length ? currentSlideIndex : 0;
  const currentSlide = activeSlides[safeSlideIndex];

  return (
    <section
      onMouseEnter={() => setIsSlidePaused(true)}
      onMouseLeave={() => setIsSlidePaused(false)}
      className="relative rounded-3xl overflow-hidden shadow-2xl bg-slate-950 text-white min-h-[460px] sm:min-h-[520px] flex items-center group/hero"
    >
      {/* Campus Photo / Slider Background with smooth transition */}
      <div className="absolute inset-0">
        <img
          key={currentSlide?.image_url || 'hero-bg'}
          src={currentSlide?.image_url || websiteConfig.hero_banner_image || heroCampusImg}
          alt={currentSlide?.title_bn || institution.name_bn || 'ক্যাম্পাস ব্যানার'}
          className="w-full h-full object-cover object-center scale-105 transition-all duration-1000 ease-out"
        />
        {/* Theme-aware rich gradient overlay so text remains razor sharp and readable */}
        <div
          className={`absolute inset-0 ${
            activeLayoutTheme === 'university_portal'
              ? 'bg-gradient-to-r from-slate-950/95 via-blue-950/90 to-indigo-950/55'
              : activeLayoutTheme === 'modern_academy'
              ? 'bg-gradient-to-r from-slate-950/95 via-teal-950/88 to-slate-900/45'
              : 'bg-gradient-to-r from-slate-950/95 via-emerald-950/90 to-emerald-950/55'
          }`}
        ></div>
      </div>

      <div className="relative z-10 w-full p-6 sm:p-10 lg:p-12 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        {/* Left Column: Heading & CTAs */}
        <div className="md:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-900/80 backdrop-blur-md border border-emerald-400/40 text-amber-300 text-xs font-bold shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {currentSlide?.badge
                ? `${currentSlide?.badge} · ${institution.name_en || institution.code || 'Institution'}`
                : `স্বাগতম · Welcome to ${institution.name_en || institution.code || 'Institution'}`}
            </span>
          </div>

          <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black leading-tight text-white drop-shadow-sm transition-all duration-300">
            {currentSlide?.title_bn || websiteConfig.hero_title_bn || institution.name_bn}
          </h2>

          <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed max-w-xl font-medium line-clamp-3">
            {currentSlide?.subtitle_bn ||
              websiteConfig.hero_subtitle_bn ||
              institution.motto_bn ||
              (isMadrasa
                ? 'কুরআনুল কারীমের নূর, সহীহ তাজবীদ ও সুদৃঢ় নৈতিকতার সাথে আধুনিক বাংলা, ইংরেজি ও গণিত শিক্ষার এক অনুপম মারকাজ।'
                : 'নৈতিক মূল্যবোধ, বিজ্ঞানমনস্ক চেতনা ও আধুনিক শিক্ষার সমন্বয়ে আদর্শ বিদ্যাপীঠ।')}
          </p>

          {/* Quick Info Badges */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-emerald-200 pt-1">
            <span className="flex items-center gap-1.5 bg-black/40 backdrop-blur-xs px-2.5 py-1 rounded-lg border border-white/10">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {isMadrasa
                  ? 'বেফাক ও মাদ্রাসা শিক্ষা বোর্ড অনুমোদিত কারিকুলাম'
                  : 'জাতীয় শিক্ষাক্রম ও শিক্ষা বোর্ড অনুমোদিত পাঠ্যক্রম'}
              </span>
            </span>
            <span className="flex items-center gap-1.5 bg-black/40 backdrop-blur-xs px-2.5 py-1 rounded-lg border border-white/10">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>সুপরিসর ও মনোরম নিজস্ব ক্যাম্পাস</span>
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => {
                const action = currentSlide?.link_action;
                if (action === 'gallery') setActiveTab('gallery');
                else if (action === 'academic') setActiveTab('academic');
                else if (action === 'events') setActiveTab('events');
                else setActiveTab('apply');
              }}
              className="px-5 py-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-xl text-xs sm:text-sm shadow-xl shadow-amber-500/20 transition-all hover:scale-105 flex items-center gap-2"
            >
              <UserPlus className="w-4 h-4 text-slate-950" />
              <span>অনলাইন ভর্তি আবেদন</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => setActiveTab('tracking')}
              className="px-4 py-3 bg-white/15 hover:bg-white/25 text-white font-bold rounded-xl text-xs sm:text-sm backdrop-blur-md border border-white/20 transition-all flex items-center gap-1.5"
            >
              <Search className="w-4 h-4 text-emerald-300" />
              <span>ভর্তি ট্র্যাকিং</span>
            </button>

            <button
              onClick={() => setActiveTab('results')}
              className="px-4 py-3 bg-emerald-900/70 hover:bg-emerald-800 text-emerald-100 font-bold rounded-xl text-xs sm:text-sm border border-emerald-500/40 backdrop-blur-md transition-all flex items-center gap-1.5"
            >
              <Award className="w-4 h-4 text-amber-300" />
              <span>ফলাফল অনুসন্ধান</span>
            </button>
          </div>
        </div>

        {/* Right Column: Featured Campus Photo & Active Slide Frame */}
        <div className="hidden md:block md:col-span-5">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-2.5 border border-white/20 shadow-2xl space-y-2 group">
            <div className="relative rounded-xl overflow-hidden h-56 sm:h-64 bg-slate-900">
              <img
                key={safeSlideIndex}
                src={currentSlide?.image_url || websiteConfig.hero_banner_image || heroCampusImg}
                alt={currentSlide?.title_bn || 'স্লাইডার ব্যানার'}
                className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute top-2.5 left-2.5 bg-emerald-950/85 backdrop-blur-xs text-amber-300 px-2.5 py-1 rounded-lg text-[10px] font-bold border border-emerald-700/50 flex items-center gap-1 shadow-sm">
                <Building className="w-3 h-3 text-amber-400" />
                <span>{currentSlide?.badge || 'প্রধান ক্যাম্পাস ভবন'}</span>
              </div>

              <div className="absolute bottom-2.5 right-2.5 bg-black/70 backdrop-blur-xs text-white px-2 py-0.5 rounded-md text-[10px] font-mono font-bold">
                {safeSlideIndex + 1} / {activeSlides.length}
              </div>
            </div>

            <div className="p-2 text-white flex items-center justify-between text-xs">
              <div className="truncate max-w-[200px]">
                <h4 className="font-bold truncate text-amber-200">
                  {currentSlide?.title_bn || institution.name_bn}
                </h4>
                <p className="text-[10px] text-emerald-200 truncate">
                  {currentSlide?.subtitle_bn ||
                    (isMadrasa ? 'মনোরম ও আদর্শ দ্বীনি পরিবেশ' : 'মনোরম ও আধুনিক শিক্ষাবান্ধব ক্যাম্পাস')}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setCurrentSlideIndex((prev) => (prev - 1 + activeSlides.length) % activeSlides.length)}
                  className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"
                  title="পূর্ববর্তী স্লাইড"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentSlideIndex((prev) => (prev + 1) % activeSlides.length)}
                  className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"
                  title="পরবর্তী স্লাইড"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Slider Navigation Dots and Controls at Bottom */}
      {activeSlides.length > 1 && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-black/50 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 shadow-lg">
          <button
            type="button"
            onClick={() => setCurrentSlideIndex((prev) => (prev - 1 + activeSlides.length) % activeSlides.length)}
            className="p-1 text-white/80 hover:text-white transition-colors"
            title="পূর্ববর্তী স্লাইড"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <div className="flex items-center gap-1.5">
            {activeSlides.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentSlideIndex(idx)}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx === safeSlideIndex
                    ? 'w-6 bg-amber-400 shadow-xs'
                    : 'w-2 bg-white/40 hover:bg-white/80'
                }`}
                title={`স্লাইড ${idx + 1}`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => setCurrentSlideIndex((prev) => (prev + 1) % activeSlides.length)}
            className="p-1 text-white/80 hover:text-white transition-colors"
            title="পরবর্তী স্লাইড"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </section>
  );
};
