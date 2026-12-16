import { useEffect, useState, useMemo } from 'react';
import { fetchSettingsBundle, fetchWithAuthRetry } from '../../utils/safeStorage';
import { Institution, UserRole, PortalNotification } from '../../types';
import { AddAuditLogFn } from './types';
import { getInitialWebsiteConfigForInstitution } from './cms-website/cmsWebsiteHelpers';
import { useWebsiteConfigSubModule } from './cms-website/useWebsiteConfigSubModule';
import { useCMSNoticesSubModule } from './cms-website/useCMSNoticesSubModule';
import { useCMSEventsSubModule } from './cms-website/useCMSEventsSubModule';
import { useCMSMediaSubModule } from './cms-website/useCMSMediaSubModule';

export { getInitialWebsiteConfigForInstitution };

interface CMSWebsiteDeps {
  activeInstitutionId: string;
  institution: Institution;
  institutions: Institution[];
  currentUserRole: UserRole;
  currentUserRoles: UserRole[];
  addAuditLog: AddAuditLogFn;
  moveToRecycleBin?: (item: any) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addPortalNotification: (notif: Omit<PortalNotification, 'id' | 'timestamp' | 'is_read'>) => PortalNotification;
  sendSMSNotification: (recipientMobile: string, nameOrMessage: string, templateType?: any, message?: string) => void;
}

export function useCMSWebsiteModule({
  activeInstitutionId,
  institution,
  institutions,
  currentUserRole,
  currentUserRoles,
  addAuditLog,
  moveToRecycleBin,
  showToast,
  addPortalNotification,
  sendSMSNotification,
}: CMSWebsiteDeps) {
  const websiteConfigMod = useWebsiteConfigSubModule({
    activeInstitutionId,
    institution,
    institutions,
    currentUserRole,
    currentUserRoles,
    addAuditLog,
    showToast,
  });

  const noticesMod = useCMSNoticesSubModule({
    activeInstitutionId,
    institution,
    currentUserRole,
    currentUserRoles,
    addAuditLog,
    moveToRecycleBin,
    showToast,
    addPortalNotification,
    sendSMSNotification,
  });

  const eventsMod = useCMSEventsSubModule({
    activeInstitutionId,
    institution,
    currentUserRole,
    currentUserRoles,
    addAuditLog,
    showToast,
  });

  const mediaMod = useCMSMediaSubModule({
    activeInstitutionId,
    institution,
    currentUserRole,
    currentUserRoles,
    addAuditLog,
    showToast,
  });

  const { setAllNotices } = noticesMod;
  const { setAllNewsEvents } = eventsMod;
  const { setAllGalleryAlbums, setAllVideoGallery, setAllDownloads } = mediaMod;

  const [publicStatsByTenant, setPublicStatsByTenant] = useState<
    Record<
      string,
      {
        totalStudents: number;
        activeTeachers: number;
        publishedExamPassRate: number | null;
        evaluatedStudentsCount: number;
      }
    >
  >({});

  const publicStats = useMemo(() => {
    const currentInstId = activeInstitutionId || institution.id || 'inst-001';
    return publicStatsByTenant[currentInstId] || null;
  }, [publicStatsByTenant, activeInstitutionId, institution.id]);

  // Fetch CMS notices, events, media, and privacy-safe publicStats via consolidated settings bundle
  useEffect(() => {
    let isMounted = true;
    const currentInstId = activeInstitutionId || institution.id || 'inst-001';

    fetchSettingsBundle(currentInstId)
      .then((bundleJson) => {
        if (!isMounted || !bundleJson?.success || !bundleJson?.data) return;
        const bundle = bundleJson.data;

        if (bundle.publicStats && typeof bundle.publicStats === 'object') {
          setPublicStatsByTenant((prev) => ({
            ...prev,
            [currentInstId]: {
              totalStudents: Number(bundle.publicStats.totalStudents ?? 0),
              activeTeachers: Number(bundle.publicStats.activeTeachers ?? 0),
              publishedExamPassRate:
                bundle.publicStats.publishedExamPassRate === null ||
                bundle.publicStats.publishedExamPassRate === undefined
                  ? null
                  : Number(bundle.publicStats.publishedExamPassRate),
              evaluatedStudentsCount: Number(bundle.publicStats.evaluatedStudentsCount ?? 0),
            },
          }));
        }

        if (Array.isArray(bundle.cmsNotices)) {
          setAllNotices((prev) => {
            const others = prev.filter((n) => (n.institution_id || 'inst-001') !== currentInstId);
            return [...bundle.cmsNotices, ...others];
          });
        }

        if (Array.isArray(bundle.cmsEvents)) {
          setAllNewsEvents((prev) => {
            const others = prev.filter((e) => (e.institution_id || 'inst-001') !== currentInstId);
            return [...bundle.cmsEvents, ...others];
          });
        }

        if (bundle.cmsMedia && typeof bundle.cmsMedia === 'object') {
          if (Array.isArray(bundle.cmsMedia.gallery)) {
            setAllGalleryAlbums((prev) => {
              const others = prev.filter((g) => (g.institution_id || 'inst-001') !== currentInstId);
              return [...bundle.cmsMedia.gallery, ...others];
            });
          }
          if (Array.isArray(bundle.cmsMedia.videos)) {
            setAllVideoGallery((prev) => {
              const others = prev.filter((v) => (v.institution_id || 'inst-001') !== currentInstId);
              return [...bundle.cmsMedia.videos, ...others];
            });
          }
          if (Array.isArray(bundle.cmsMedia.downloads)) {
            setAllDownloads((prev) => {
              const others = prev.filter((d) => (d.institution_id || 'inst-001') !== currentInstId);
              return [...bundle.cmsMedia.downloads, ...others];
            });
          }
        }
      })
      .catch((err) => {
        console.warn('CMS bundle fetch fallback used:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [activeInstitutionId, institution.id, setAllNotices, setAllNewsEvents, setAllGalleryAlbums, setAllVideoGallery, setAllDownloads]);

  useEffect(() => {
    const handleRestore = (e: any) => {
      const item = e.detail;
      if (!item) return;
      const targetInstId = item.institution_id || item.item_data?.institution_id || activeInstitutionId || institution.id || 'inst-001';
      if (item.item_type === 'notice' && item.item_data) {
        setAllNotices((prev) => {
          if (prev.some((n) => n.id === item.item_data.id)) return prev;
          return [item.item_data, ...prev];
        });
        fetchWithAuthRetry(
          '/api/cms/notices',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...item.item_data, institution_id: targetInstId }),
          },
          targetInstId
        ).catch((err) => console.warn('CMS notice restore sync fallback:', err));
      }
    };

    const handleDatabaseRestored = (e: any) => {
      const payload = e.detail;
      if (!payload) return;
      const restoredInst =
        payload.institution?.id || activeInstitutionId || institution.id || 'inst-001';
      const mergeTenantList = <T extends { id?: string; institution_id?: string }>(
        prev: T[],
        incoming: T[]
      ): T[] => {
        const incomingIds = new Set(incoming.map((item) => item?.id));
        const others = prev.filter(
          (item) =>
            (item.institution_id || 'inst-001') !== restoredInst && !incomingIds.has(item.id)
        );
        return [...others, ...incoming];
      };
      if (Array.isArray(payload.notices)) {
        setAllNotices((prev) => mergeTenantList(prev, payload.notices));
      }
      if (Array.isArray(payload.newsEvents)) {
        setAllNewsEvents((prev) => mergeTenantList(prev, payload.newsEvents));
      }
      if (Array.isArray(payload.galleryAlbums)) {
        setAllGalleryAlbums((prev) => mergeTenantList(prev, payload.galleryAlbums));
      }
      if (Array.isArray(payload.videoGallery)) {
        setAllVideoGallery((prev) => mergeTenantList(prev, payload.videoGallery));
      }
      if (Array.isArray(payload.downloads)) {
        setAllDownloads((prev) => mergeTenantList(prev, payload.downloads));
      }
    };

    window.addEventListener('cdhnms_recycle_bin_restore', handleRestore);
    window.addEventListener('cdhnms_database_restored', handleDatabaseRestored);
    return () => {
      window.removeEventListener('cdhnms_recycle_bin_restore', handleRestore);
      window.removeEventListener('cdhnms_database_restored', handleDatabaseRestored);
    };
  }, [activeInstitutionId, institution.id, setAllNotices, setAllNewsEvents, setAllGalleryAlbums, setAllVideoGallery, setAllDownloads]);

  return {
    ...websiteConfigMod,
    ...noticesMod,
    ...eventsMod,
    ...mediaMod,
    publicStats,
  };
}
