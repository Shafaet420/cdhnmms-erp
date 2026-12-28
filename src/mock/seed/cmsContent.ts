import type {
  CMSNotice,
  CMSNewsEvent,
  CMSDownloadItem,
  WebsiteConfig,
} from "../../types/index.ts";

export const initialNotices: CMSNotice[] = [];

export const initialNewsEvents: CMSNewsEvent[] = [];

export const initialDownloads: CMSDownloadItem[] = [];

export const initialWebsiteConfig: WebsiteConfig = {
  hero_title_bn: '',
  hero_subtitle_bn: '',
  hero_title_en: '',
  hero_subtitle_en: '',
  hero_banner_image: '',
  banner_slides: [],
  primary_color: '#047857',
  admission_open: true,
  about_text_bn: '',
  principal_message_bn: '',
  office_hours_bn: 'শনিবার হতে বৃহস্পতিবার: সকাল ৮:০০ - বিকাল ৪:০০ (শুক্রবার সাপ্তাহিক ছুটি)',
};
