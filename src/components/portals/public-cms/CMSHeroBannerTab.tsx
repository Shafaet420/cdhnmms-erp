import React, { useState, useEffect, useRef } from 'react';
import { Layout, Plus, Save } from 'lucide-react';
import { BannerSlide, Institution, WebsiteConfig } from '../../../types';
import { optimizeCmsImageToDataUrl } from '../../../utils/fileCompression';
import { isSafeClientUrl, isSafeHexColor } from '../../../utils/urlSanitizer';
import { CMSSlideModal, SlideFormState } from './CMSSlideModal';
import { CMSLayoutThemeSelector, WebsiteLayoutTheme } from './hero-banner/CMSLayoutThemeSelector';
import { CMSHeroBannerFormSection } from './hero-banner/CMSHeroBannerFormSection';
import { CMSSliderShowcaseGrid } from './hero-banner/CMSSliderShowcaseGrid';

interface CMSHeroBannerTabProps {
  institution: Institution;
  isMadrasa: boolean;
  websiteConfig: WebsiteConfig;
  updateWebsiteConfig: (config: Partial<WebsiteConfig>) => void;
  showToast: (msg: string, type?: any) => void;
}

const DEFAULT_SLIDE_FORM: SlideFormState = {
  title_bn: '',
  subtitle_bn: '',
  badge: 'ভর্তি চলছে',
  image_url: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=1200&auto=format&fit=crop&q=80',
  link_action: 'apply',
  is_active: true,
};

export const CMSHeroBannerTab: React.FC<CMSHeroBannerTabProps> = ({
  institution,
  isMadrasa,
  websiteConfig,
  updateWebsiteConfig,
  showToast,
}) => {
  const [heroTitle, setHeroTitle] = useState(websiteConfig.hero_title_bn || '');
  const [heroSubtitle, setHeroSubtitle] = useState(websiteConfig.hero_subtitle_bn || '');
  const [primaryColor, setPrimaryColor] = useState(
    isSafeHexColor(websiteConfig.primary_color || institution.theme_color, '#047857')
  );
  const [layoutTheme, setLayoutTheme] = useState<WebsiteLayoutTheme>(
    websiteConfig.layout_theme || (isMadrasa ? 'classic_islamic' : 'modern_academy')
  );
  const [admissionOpen, setAdmissionOpen] = useState<boolean>(websiteConfig.admission_open !== false);
  const [principalMessage, setPrincipalMessage] = useState(
    websiteConfig.principal_message_bn || institution.principal_speech || ''
  );
  const [aboutText, setAboutText] = useState(websiteConfig.about_text_bn || '');
  const [officeHours, setOfficeHours] = useState(
    websiteConfig.office_hours_bn ||
      (isMadrasa
        ? 'শনিবার হতে বৃহস্পতিবার: সকাল ৮:০০ - বিকাল ৪:০০ (শুক্রবার সাপ্তাহিক ছুটি)'
        : 'শনিবার হতে বৃহস্পতিবার: সকাল ৮:৩০ - বিকাল ৪:০০ (শুক্রবার সাপ্তাহিক ছুটি)')
  );
  const [heroBannerImage, setHeroBannerImage] = useState(
    websiteConfig.hero_banner_image || 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=1200&auto=format&fit=crop&q=80'
  );
  const [bannerSlides, setBannerSlides] = useState<BannerSlide[]>(websiteConfig.banner_slides || []);

  const [isSlideModalOpen, setIsSlideModalOpen] = useState(false);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [slideForm, setSlideForm] = useState<SlideFormState>(DEFAULT_SLIDE_FORM);

  const sampleBannerImages = isMadrasa
    ? [
        { label: 'ক্যাম্পাস ভবন ও প্রাঙ্গণ', url: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=1200&auto=format&fit=crop&q=80' },
        { label: 'হিফজুল কুরআন হল', url: 'https://images.unsplash.com/photo-1585036156171-384164a8c675?w=1200&auto=format&fit=crop&q=80' },
        { label: 'কেরাত প্রতিযোগিতা ও মাহফিল', url: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=1200&auto=format&fit=crop&q=80' },
        { label: 'ডিজিটাল কম্পিউটার ল্যাব', url: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=1200&auto=format&fit=crop&q=80' },
        { label: 'বার্ষিক ক্রীড়া ও কসরত উৎসব', url: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=1200&auto=format&fit=crop&q=80' },
      ]
    : [
        { label: 'ক্যাম্পাস ভবন ও প্রাঙ্গণ', url: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=1200&auto=format&fit=crop&q=80' },
        { label: 'আধুনিক শ্রেণিকক্ষ ও পাঠদান', url: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200&auto=format&fit=crop&q=80' },
        { label: 'বিজ্ঞান ও কম্পিউটার ল্যাব', url: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=1200&auto=format&fit=crop&q=80' },
        { label: 'সমাবর্তন ও পুরস্কার বিতরণী', url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1200&auto=format&fit=crop&q=80' },
        { label: 'বার্ষিক ক্রীড়া ও কুচকাওয়াজ', url: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=1200&auto=format&fit=crop&q=80' },
      ];

  const lastTenantIdRef = useRef<string>(institution.id || '');
  const skipNextSyncRef = useRef<boolean>(false);

  useEffect(() => {
    const instChanged = lastTenantIdRef.current !== (institution.id || '');
    if (skipNextSyncRef.current && !instChanged) {
      skipNextSyncRef.current = false;
      return;
    }
    if (!instChanged) {
      return;
    }
    lastTenantIdRef.current = institution.id || '';

    setHeroTitle(websiteConfig.hero_title_bn || '');
    setHeroSubtitle(websiteConfig.hero_subtitle_bn || '');
    setPrimaryColor(isSafeHexColor(websiteConfig.primary_color || institution.theme_color, '#047857'));
    setLayoutTheme(
      websiteConfig.layout_theme ||
        (isMadrasa
          ? 'classic_islamic'
          : institution.category === 'technical_institute' || institution.category === 'college'
          ? 'university_portal'
          : 'modern_academy')
    );
    setAdmissionOpen(websiteConfig.admission_open !== false);
    setPrincipalMessage(websiteConfig.principal_message_bn || institution.principal_speech || '');
    setAboutText(websiteConfig.about_text_bn || '');
    setOfficeHours(
      websiteConfig.office_hours_bn ||
        (isMadrasa
          ? 'শনিবার হতে বৃহস্পতিবার: সকাল ৮:০০ - বিকাল ৪:০০ (শুক্রবার সাপ্তাহিক ছুটি)'
          : 'শনিবার হতে বৃহস্পতিবার: সকাল ৮:৩০ - বিকাল ৪:০০ (শুক্রবার সাপ্তাহিক ছুটি)')
    );
    if (websiteConfig.hero_banner_image) setHeroBannerImage(websiteConfig.hero_banner_image);
    setBannerSlides(websiteConfig.banner_slides || []);
  }, [websiteConfig, institution, isMadrasa]);

  const handleSelectTheme = (themeId: WebsiteLayoutTheme, _title: string) => {
    skipNextSyncRef.current = true;
    setLayoutTheme(themeId);
    updateWebsiteConfig({
      ...websiteConfig,
      layout_theme: themeId,
    });
  };

  const handleBannerFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const optimized = await optimizeCmsImageToDataUrl(file, {
        maxWidth: 1280,
        maxHeight: 720,
        maxTargetBytes: 220 * 1024,
      });
      setHeroBannerImage(optimized.dataUrl);
      showToast(`ব্যানার ছবি অটো-অপটিমাইজ (${optimized.kbFormatted}) হয়ে লোড হয়েছে`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'বৈধ JPG, PNG বা WebP ব্যানার ছবি নির্বাচন করুন।', 'error');
    }
  };

  const handleSlideFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const optimized = await optimizeCmsImageToDataUrl(file, {
        maxWidth: 1280,
        maxHeight: 720,
        maxTargetBytes: 220 * 1024,
      });
      setSlideForm((prev) => ({ ...prev, image_url: optimized.dataUrl }));
      showToast(`স্লাইডার ছবি অটো-অপটিমাইজ (${optimized.kbFormatted}) হয়ে লোড হয়েছে`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'বৈধ JPG, PNG বা WebP স্লাইডার ছবি নির্বাচন করুন।', 'error');
    }
  };

  const handleSaveHeroAndSlider = (e: React.FormEvent) => {
    e.preventDefault();
    if (heroBannerImage.trim() && !isSafeClientUrl(heroBannerImage, true)) {
      showToast('হোম ব্যানার ছবির লিঙ্কটি নিরাপদ নয়। অনুগ্রহ করে বৈধ লিঙ্ক বা আপলোড ব্যবহার করুন।', 'warning');
      return;
    }
    skipNextSyncRef.current = true;
    updateWebsiteConfig({
      hero_title_bn: heroTitle,
      hero_subtitle_bn: heroSubtitle,
      primary_color: isSafeHexColor(primaryColor, '#047857'),
      layout_theme: layoutTheme,
      admission_open: admissionOpen,
      principal_message_bn: principalMessage,
      about_text_bn: aboutText,
      office_hours_bn: officeHours,
      hero_banner_image: heroBannerImage,
      banner_slides: bannerSlides,
    });
  };

  const handleSaveSlide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slideForm.image_url || !isSafeClientUrl(slideForm.image_url, false)) {
      showToast('অনুগ্রহ করে স্লাইডারের বৈধ ও নিরাপদ ছবি নির্বাচন বা লিঙ্ক দিন', 'warning');
      return;
    }

    let nextSlides: BannerSlide[];
    if (editingSlideId) {
      nextSlides = bannerSlides.map((s) =>
        s.id === editingSlideId ? { ...s, ...slideForm } : s
      );
      setEditingSlideId(null);
    } else {
      const newSlide: BannerSlide = {
        id: `slide-${Date.now()}`,
        ...slideForm,
        order: bannerSlides.length + 1,
      };
      nextSlides = [...bannerSlides, newSlide];
    }

    setBannerSlides(nextSlides);
    skipNextSyncRef.current = true;
    updateWebsiteConfig({ banner_slides: nextSlides });
    setIsSlideModalOpen(false);
    setSlideForm(DEFAULT_SLIDE_FORM);
  };

  const handleToggleSlideActive = (id: string) => {
    const nextSlides = bannerSlides.map((s) =>
      s.id === id ? { ...s, is_active: !s.is_active } : s
    );
    setBannerSlides(nextSlides);
    skipNextSyncRef.current = true;
    updateWebsiteConfig({ banner_slides: nextSlides });
  };

  const handleEditSlide = (slide: BannerSlide) => {
    setEditingSlideId(slide.id);
    setSlideForm({
      title_bn: slide.title_bn || '',
      subtitle_bn: slide.subtitle_bn || '',
      badge: slide.badge || 'ভর্তি চলছে',
      image_url: slide.image_url,
      link_action: slide.link_action || 'apply',
      is_active: slide.is_active,
    });
    setIsSlideModalOpen(true);
  };

  const handleDeleteSlide = (id: string) => {
    if (bannerSlides.length <= 1) {
      showToast('স্লাইডারে অন্তত ১টি স্লাইড থাকতে হবে', 'warning');
      return;
    }
    const nextSlides = bannerSlides.filter((s) => s.id !== id);
    setBannerSlides(nextSlides);
    skipNextSyncRef.current = true;
    updateWebsiteConfig({ banner_slides: nextSlides });
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-4">
          <div>
            <h3 className="font-black text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Layout className="w-5 h-5 text-emerald-600" />
              <span>হোম ব্যানার ও স্লাইডার আপলোডার ও ম্যানেজার</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              পাবলিক ওয়েবসাইটের প্রধান ব্যানার ইমেজ, একাধিক স্লাইডার স্লাইড এবং শিরোনাম ও স্লোগান নিয়ন্ত্রণ করুন।
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingSlideId(null);
              setSlideForm(DEFAULT_SLIDE_FORM);
              setIsSlideModalOpen(true);
            }}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন স্লাইড তৈরি / আপলোড করুন</span>
          </button>
        </div>

        <form onSubmit={handleSaveHeroAndSlider} className="space-y-6 text-xs">
          <CMSLayoutThemeSelector layoutTheme={layoutTheme} onSelectTheme={handleSelectTheme} />

          <CMSHeroBannerFormSection
            heroTitle={heroTitle}
            setHeroTitle={setHeroTitle}
            heroSubtitle={heroSubtitle}
            setHeroSubtitle={setHeroSubtitle}
            primaryColor={primaryColor}
            setPrimaryColor={setPrimaryColor}
            admissionOpen={admissionOpen}
            setAdmissionOpen={setAdmissionOpen}
            principalMessage={principalMessage}
            setPrincipalMessage={setPrincipalMessage}
            aboutText={aboutText}
            setAboutText={setAboutText}
            officeHours={officeHours}
            setOfficeHours={setOfficeHours}
            heroBannerImage={heroBannerImage}
            setHeroBannerImage={setHeroBannerImage}
            sampleBannerImages={sampleBannerImages}
            onBannerFileUpload={handleBannerFileUpload}
          />

          <CMSSliderShowcaseGrid
            bannerSlides={bannerSlides}
            onToggleSlideActive={handleToggleSlideActive}
            onEditSlide={handleEditSlide}
            onDeleteSlide={handleDeleteSlide}
          />

          <div className="pt-2">
            <button
              type="submit"
              className="px-8 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-xl shadow-md transition-all flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>হোম ব্যানার ও স্লাইডারের সকল পরিবর্তন সেভ করুন</span>
            </button>
          </div>
        </form>
      </div>

      <CMSSlideModal
        isOpen={isSlideModalOpen}
        editingSlideId={editingSlideId}
        slideForm={slideForm}
        setSlideForm={setSlideForm}
        sampleBannerImages={sampleBannerImages}
        isMadrasa={isMadrasa}
        institution={institution}
        onFileUpload={handleSlideFileUpload}
        onSubmit={handleSaveSlide}
        onClose={() => setIsSlideModalOpen(false)}
      />
    </div>
  );
};
