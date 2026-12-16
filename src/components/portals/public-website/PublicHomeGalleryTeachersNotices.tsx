import React from 'react';
import {
  Award,
  UserPlus,
  ArrowRight,
  GraduationCap,
  Image as ImageIcon,
} from 'lucide-react';
import heroCampusImg from '../../../assets/images/madrasah_campus_hero_1790856913447.jpg';
import { PublicWebsiteTab } from './types';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { EmployeeAvatar } from '../../common/EmployeeAvatar';

interface PublicHomeGalleryTeachersNoticesProps {
  institution: any;
  isMadrasa: boolean;
  galleryAlbums: any[];
  activeTeachers: any[];
  notices: any[];
  setActiveTab: (tab: PublicWebsiteTab) => void;
  onOpenAlbumLightbox: (album: any, images: string[], index: number) => void;
  setSelectedTeacherModal: (teacher: any) => void;
  setSelectedPublicNotice: (notice: any) => void;
}

export const PublicHomeGalleryTeachersNotices: React.FC<PublicHomeGalleryTeachersNoticesProps> = ({
  institution,
  isMadrasa,
  galleryAlbums,
  activeTeachers,
  notices,
  setActiveTab,
  onOpenAlbumLightbox,
  setSelectedTeacherModal,
  setSelectedPublicNotice,
}) => {
  return (
    <>
      {/* 2. PHOTO GALLERY HIGHLIGHTS */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-emerald-600" />
              স্মৃতিময় মুহূর্ত ও আয়োজন
            </span>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              ক্যাম্পাস ও ফটো গ্যালারি
            </h3>
          </div>
          <button
            onClick={() => setActiveTab('gallery')}
            className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 flex items-center gap-1 group self-start sm:self-auto"
          >
            <span>সম্পূর্ণ গ্যালারি দেখুন</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {(galleryAlbums || [])
            .filter((a) => (a.institution_id || 'inst-001') === (institution?.id || 'inst-001'))
            .slice(0, 3)
            .map((album) => {
            const safeImages = (Array.isArray(album.images) ? album.images : []).filter((img: string) =>
              isSafeClientUrl(img, false)
            );
            const albumCover =
              (album.cover_image && isSafeClientUrl(album.cover_image, false) ? album.cover_image : '') ||
              safeImages[0] ||
              heroCampusImg;
            const albumImgList = safeImages.length > 0 ? safeImages : [albumCover];
            return (
              <div
                key={album.id}
                onClick={() => onOpenAlbumLightbox({ ...album, cover_image: albumCover }, albumImgList, 0)}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-md hover:border-emerald-500/50 transition-all cursor-pointer group"
              >
                <div className="relative h-44 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <img
                    src={albumCover}
                    alt={album.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent flex flex-col justify-end p-4 text-white">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600/90 text-white w-fit mb-1">
                      {album.category}
                    </span>
                    <h4 className="font-bold text-sm text-white group-hover:text-emerald-300 transition-colors">
                      {album.title}
                    </h4>
                    <div className="flex items-center justify-between text-[11px] text-slate-300 mt-1">
                      <span>{album.date}</span>
                      <span className="flex items-center gap-1">
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>{albumImgList.length} টি ছবি</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Dynamic Active Teachers Showcase from Database */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-emerald-600" />
              {isMadrasa ? 'দক্ষ ও অভিজ্ঞ ওলামায়ে কেরাম ও শিক্ষকবৃন্দ' : 'দক্ষ ও অভিজ্ঞ শিক্ষক পরিষদ'}
            </span>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              আমাদের শ্রদ্ধেয় শিক্ষকমণ্ডলী
            </h3>
          </div>
          <button
            onClick={() => setActiveTab('teachers')}
            className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 flex items-center gap-1 group self-start sm:self-auto"
          >
            <span>সকল শিক্ষক তালিকা ({activeTeachers.length})</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {activeTeachers.slice(0, 4).map((teacher) => (
            <div
              key={teacher.id}
              onClick={() => setSelectedTeacherModal(teacher)}
              className={`bg-white dark:bg-slate-900 rounded-2xl border overflow-hidden shadow-xs hover:shadow-md transition-all cursor-pointer group flex flex-col ${
                teacher.is_principal
                  ? 'border-amber-400/80 dark:border-amber-500/60 ring-1 ring-amber-400/30 hover:border-amber-500'
                  : 'border-slate-200 dark:border-slate-800 hover:border-emerald-500/50'
              }`}
            >
              <div className="relative aspect-[4/4.2] sm:aspect-auto sm:h-52 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <EmployeeAvatar
                  photoUrl={teacher.photo_url}
                  gender={teacher.gender}
                  name={teacher.name_bn}
                  variant="card"
                  className="w-full h-full border-0"
                  imgClassName="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                />
                {teacher.is_principal ? (
                  <div className="absolute top-2 right-2 px-2.5 py-0.5 rounded-full bg-amber-600 text-white text-[9px] sm:text-[10px] font-bold shadow-xs flex items-center gap-1">
                    <Award className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    <span>{isMadrasa ? 'মুহতামিম / প্রধান' : 'প্রতিষ্ঠান প্রধান'}</span>
                  </div>
                ) : (
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[9px] sm:text-[10px] font-bold shadow-xs">
                    সক্রিয় শিক্ষক
                  </div>
                )}
              </div>
              <div className="p-3 sm:p-4 space-y-1.5 sm:space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors line-clamp-1">
                    {teacher.name_bn}
                  </h4>
                  <p className="text-[10px] sm:text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5 line-clamp-1">
                    {teacher.designation}
                  </p>
                </div>

                <div className="space-y-1 sm:space-y-1.5 pt-1.5 sm:pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] sm:text-[11px]">
                  <div className="flex items-start gap-1 text-slate-600 dark:text-slate-300">
                    <Award className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-500 shrink-0 mt-0.5" />
                    <span className="line-clamp-1 font-medium">{teacher.qualification}</span>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] text-slate-400">
                    <span className="truncate">{teacher.department}</span>
                    {teacher.experience_years !== undefined &&
                      teacher.experience_years !== null &&
                      Number.isFinite(Number(teacher.experience_years)) && (
                        <span className="shrink-0">{teacher.experience_years} বছর</span>
                      )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Latest Notices & Circulars Feed (Connected to Notice Module) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              প্রাতিষ্ঠানিক নোটিশ বোর্ড
            </span>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              সর্বশেষ নোটিশ ও প্রজ্ঞাপন
            </h3>
          </div>
          <button
            onClick={() => setActiveTab('notices')}
            className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 flex items-center gap-1 group self-start sm:self-auto"
          >
            <span>সকল নোটিশ দেখুন</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(notices || [])
            .filter(
              (n) =>
                n.is_published !== false &&
                n.published_to_web !== false &&
                n.distribute_to_web !== false &&
                n.is_public !== false &&
                (n.institution_id || 'inst-001') === (institution?.id || 'inst-001')
            )
            .slice(0, 3)
            .map((notice) => (
              <div
                key={notice.id}
                onClick={() => setSelectedPublicNotice(notice)}
                className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="px-2 py-0.5 rounded-md font-bold bg-emerald-100/80 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                      {notice.category}
                    </span>
                    <span className="text-slate-400 font-mono text-[10px]">
                      {notice.publish_date}
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors line-clamp-2">
                    {notice.title_bn || notice.title}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {notice.content_bn || notice.content}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 mt-3">
                  <span>স্মারক: {notice.notice_no || `${institution.code || 'INST'}/বিজ্ঞপ্তি/${institution.current_session || '২০২৬'}`}</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-bold group-hover:underline">
                    পড়ুন →
                  </span>
                </div>
              </div>
            ))}
        </div>
      </section>

      {/* Quick CTA Banner */}
      <section className="bg-gradient-to-r from-emerald-800 to-teal-900 rounded-3xl p-6 sm:p-10 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-1.5 text-center md:text-left">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
            নতুন শিক্ষাবর্ষে সীমিত আসন
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-white">
            {isMadrasa
              ? 'আপনার সন্তানের দ্বীনি ও উজ্জ্বল ভবিষ্যতের পথ সুগম করুন'
              : 'আপনার সন্তানের মেধা বিকাশ ও উজ্জ্বল ভবিষ্যতের পথ সুগম করুন'}
          </h3>
          <p className="text-xs sm:text-sm text-emerald-100/90">
            অনলাইনে সরাসরি ভর্তি ফরম পূরণ করুন এবং তাৎক্ষণিক ট্র্যাকিং স্লিপ সংগ্রহ করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={() => setActiveTab('apply')}
            className="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs sm:text-sm shadow-md transition-all hover:scale-105 flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4 text-slate-950" />
            <span>ভর্তি ফরম পূরণ করুন</span>
          </button>
          <button
            onClick={() => setActiveTab('contact')}
            className="px-5 py-3 bg-white/20 hover:bg-white/30 text-white font-bold rounded-xl text-xs sm:text-sm transition-all"
          >
            সরাসরি যোগাযোগ
          </button>
        </div>
      </section>
    </>
  );
};
