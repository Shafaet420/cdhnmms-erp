import React, { useState } from 'react';
import { useERP } from '../../context/ERPContext';
import {
  Layout,
  Eye,
  FileText,
  Image as ImageIcon,
  Globe,
  Bell,
  Calendar,
  Video,
  ExternalLink,
  Building2,
  Copy,
} from 'lucide-react';
import { CMSEventsTab } from './public-cms/CMSEventsTab';
import { CMSGalleryTab } from './public-cms/CMSGalleryTab';
import { CMSVideoTab } from './public-cms/CMSVideoTab';
import { CMSHeroBannerTab } from './public-cms/CMSHeroBannerTab';
import { CMSNoticesTab } from './public-cms/CMSNoticesTab';
import { CMSDownloadsTab } from './public-cms/CMSDownloadsTab';
import { AccessDeniedShield } from '../common/AccessDeniedShield';

const CMS_ALLOWED_ROLES = [
  'super_admin',
  'institution_admin',
  'principal',
  'vice_principal',
  'madrasa_admin',
  'nurani_admin',
  'hifz_admin',
  'school_admin',
  'cadet_admin',
  'coaching_admin',
  'branch_admin',
  'office_staff',
];

export const PublicWebsiteCMS: React.FC = () => {
  const {
    institution,
    institutions = [],
    switchInstitution,
    websiteConfig,
    updateWebsiteConfig,
    notices: allNotices,
    addNotice,
    updateNotice,
    deleteNotice,
    newsEvents: allNewsEvents,
    addNewsEvent,
    updateNewsEvent,
    deleteNewsEvent,
    galleryAlbums: allGalleryAlbums,
    addGalleryAlbum,
    updateGalleryAlbum,
    deleteGalleryAlbum,
    videoGallery: allVideoGallery = [],
    addVideoItem,
    updateVideoItem,
    deleteVideoItem,
    downloads: allDownloads = [],
    addDownload,
    updateDownload,
    deleteDownload,
    showToast,
    setCurrentView,
    getPublicLink,
    copyPublicLink,
    currentUserDetails,
    currentUserRole,
    currentUserRoles = [],
  } = useERP();

  const currentInstId = institution.id || 'inst-001';
  const notices = (allNotices || []).filter((n) => (n.institution_id || 'inst-001') === currentInstId);
  const newsEvents = (allNewsEvents || []).filter((e) => (e.institution_id || 'inst-001') === currentInstId);
  const galleryAlbums = (allGalleryAlbums || []).filter((a) => (a.institution_id || 'inst-001') === currentInstId);
  const videoGallery = (allVideoGallery || []).filter((v) => (v.institution_id || 'inst-001') === currentInstId);
  const downloads = (allDownloads || []).filter((d) => (d.institution_id || 'inst-001') === currentInstId);

  // Strict Super Admin verification against authentic authenticated user record
  const isSuperAdmin = Boolean(
    currentUserDetails && (
      (Array.isArray(currentUserDetails.roles) && currentUserDetails.roles.includes('super_admin')) ||
      currentUserDetails.role === 'super_admin' ||
      (currentUserDetails.type === 'admin' && currentUserDetails.id === 'admin')
    )
  );

  const isMadrasa =
    !institution?.category ||
    ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(
      institution.category
    );

  const [activeTab, setActiveTab] = useState<'events' | 'gallery' | 'video' | 'hero' | 'notices' | 'downloads'>('events');

  const canManageCMS = Boolean(
    isSuperAdmin ||
      CMS_ALLOWED_ROLES.includes(String(currentUserRole || '')) ||
      (Array.isArray(currentUserRoles) && currentUserRoles.some((r) => CMS_ALLOWED_ROLES.includes(String(r))))
  );

  if (!canManageCMS) {
    return (
      <AccessDeniedShield
        attemptedView="website_cms"
        userRole={currentUserRole}
        userRoles={currentUserRoles}
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner / Navigation */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 p-6 rounded-3xl text-white shadow-xl">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-emerald-500/20 rounded-2xl border border-emerald-400/30 text-emerald-300">
              <Globe className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                ওয়েবসাইট সিএমএস ও মিডিয়া ম্যানেজার (Dynamic Website CMS)
              </h2>
              <p className="text-xs text-emerald-200/80 mt-1">
                {institution.name_bn} • ইভেন্ট ও খবর, ফটো গ্যালারি, ভিডিও গ্যালারি ও ব্যানার আপলোড কন্ট্রোল
              </p>
            </div>
          </div>
        </div>

        {/* Live Preview Button */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setCurrentView('public_website')}
            className="flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold text-xs border border-white/20 backdrop-blur-sm transition-all shadow-sm"
          >
            <Eye className="w-4 h-4 text-emerald-400" />
            <span>পাবলিক ওয়েবসাইটে লাইভ দেখুন</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-70" />
          </button>
        </div>
      </div>

      {/* Institution Isolation Switcher for CMS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-4 sm:p-5 rounded-2xl border-2 border-emerald-500/20 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center font-bold shadow-md shadow-emerald-600/20 shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                প্রতিষ্ঠানের অফিসিয়াল ওয়েবসাইট CMS
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-mono font-bold">
                {isSuperAdmin ? `আইডি: ${institution.id}` : `কোড: ${institution.code || 'OFFICIAL'}`}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight">
              {institution.name_bn}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              এই প্যানেল থেকে আপনার প্রতিষ্ঠানের অফিসিয়াল ওয়েবসাইটের থিম লেআউট, ব্যানার, স্লাইডার, ইভেন্ট, নোটিশ ও গ্যালারি সরাসরি নিয়ন্ত্রণ ও হালনাগাদ করুন।
            </p>
          </div>
        </div>

        {isSuperAdmin ? (
          institutions && institutions.length > 1 && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 bg-slate-50 dark:bg-slate-900/80 p-2 rounded-xl border border-slate-200 dark:border-slate-700">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap px-1">
                প্রতিষ্ঠান পরিবর্তন (সুপার অ্যাডমিন):
              </label>
              <select
                value={institution.id}
                onChange={(e) => switchInstitution(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer shadow-2xs"
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name_bn} ({inst.code})
                  </option>
                ))}
              </select>
            </div>
          )
        ) : (
          <div className="flex items-center gap-2 shrink-0 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300 shadow-2xs">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
            <span>স্বতন্ত্র CMS: {institution.name_bn}</span>
          </div>
        )}
      </div>

      {/* Dedicated Institution Website Link Banner */}
      <div className="p-4 bg-gradient-to-r from-emerald-900 to-teal-950 text-white rounded-2xl border border-emerald-700/60 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
            <h4 className="text-xs font-bold text-white">
              এই প্রতিষ্ঠানের লাইভ পাবলিক ওয়েবসাইট (CMS) লিংক:
            </h4>
          </div>
          <p className="text-[11px] font-mono text-amber-300 font-bold truncate select-all">
            {getPublicLink ? getPublicLink(institution.id) : `/#/inst/${institution.id}`}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => (copyPublicLink ? copyPublicLink(institution.id) : null)}
            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>লিংক কপি</span>
          </button>
          <button
            onClick={() => setCurrentView('public_website')}
            className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs border border-emerald-500/50 transition-all cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-emerald-300" />
            <span>লাইভ সাইট দেখুন</span>
          </button>
        </div>
      </div>

      {/* Modern Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-x-auto">
        <button
          onClick={() => setActiveTab('events')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
            activeTab === 'events'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>ইভেন্ট ও খবর আপলোড ({newsEvents.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('gallery')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
            activeTab === 'gallery'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          <span>ফটো গ্যালারি আপলোড ({galleryAlbums.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('video')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
            activeTab === 'video'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60'
          }`}
        >
          <Video className="w-4 h-4" />
          <span>ভিডিও গ্যালারি আপলোড ({videoGallery.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('hero')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
            activeTab === 'hero'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60'
          }`}
        >
          <Layout className="w-4 h-4" />
          <span>হোম ব্যানার ও স্লাইডার</span>
        </button>

        <button
          onClick={() => setActiveTab('notices')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
            activeTab === 'notices'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>নোটিশ বোর্ড ({notices.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('downloads')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
            activeTab === 'downloads'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>ডাউনলোড রিসোর্স ({downloads.length})</span>
        </button>
      </div>

      {activeTab === 'events' && (
        <CMSEventsTab
          key={currentInstId}
          institution={institution}
          isMadrasa={isMadrasa}
          newsEvents={newsEvents}
          addNewsEvent={addNewsEvent}
          updateNewsEvent={updateNewsEvent}
          deleteNewsEvent={deleteNewsEvent}
          showToast={showToast}
        />
      )}

      {activeTab === 'gallery' && (
        <CMSGalleryTab
          key={currentInstId}
          institution={institution}
          isMadrasa={isMadrasa}
          galleryAlbums={galleryAlbums}
          addGalleryAlbum={addGalleryAlbum}
          updateGalleryAlbum={updateGalleryAlbum}
          deleteGalleryAlbum={deleteGalleryAlbum}
          showToast={showToast}
        />
      )}

      {activeTab === 'video' && (
        <CMSVideoTab
          key={currentInstId}
          institution={institution}
          isMadrasa={isMadrasa}
          videoGallery={videoGallery}
          addVideoItem={addVideoItem}
          updateVideoItem={updateVideoItem}
          deleteVideoItem={deleteVideoItem}
          showToast={showToast}
        />
      )}

      {activeTab === 'hero' && (
        <CMSHeroBannerTab
          key={currentInstId}
          institution={institution}
          isMadrasa={isMadrasa}
          websiteConfig={websiteConfig}
          updateWebsiteConfig={updateWebsiteConfig}
          showToast={showToast}
        />
      )}

      {activeTab === 'notices' && (
        <CMSNoticesTab
          key={currentInstId}
          institution={institution}
          notices={notices}
          addNotice={addNotice}
          updateNotice={updateNotice}
          deleteNotice={deleteNotice}
          setCurrentView={setCurrentView}
          showToast={showToast}
        />
      )}

      {activeTab === 'downloads' && (
        <CMSDownloadsTab
          key={currentInstId}
          institution={institution}
          downloads={downloads}
          addDownload={addDownload}
          updateDownload={updateDownload}
          deleteDownload={deleteDownload}
          showToast={showToast}
        />
      )}
    </div>
  );
};
