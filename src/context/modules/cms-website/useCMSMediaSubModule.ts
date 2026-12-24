import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { safeStorage, getApiHeaders, fetchWithAuthRetry } from '../../../utils/safeStorage';
import {
  Institution,
  UserRole,
  CMSDownloadItem,
  CMSGalleryAlbum,
  CMSVideoItem,
  OfflineSyncQueueItem,
} from '../../../types';
import {
  initialDownloads,
  initialGallery,
  initialVideoGallery,
} from '../../../mock/initialData';
import { AddAuditLogFn } from '../types';
import { loadMultiTenantCmsList } from './cmsWebsiteHelpers';

interface UseCMSMediaSubModuleParams {
  activeInstitutionId: string;
  institution: Institution;
  isOnline?: boolean;
  currentUserRole: UserRole;
  currentUserRoles: UserRole[];
  addAuditLog: AddAuditLogFn;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  setOfflineSyncQueue?: React.Dispatch<React.SetStateAction<OfflineSyncQueueItem[]>>;
}

export function useCMSMediaSubModule({
  activeInstitutionId,
  institution,
  isOnline,
  currentUserRole,
  currentUserRoles,
  addAuditLog,
  showToast,
  setOfflineSyncQueue,
}: UseCMSMediaSubModuleParams) {
  const [allDownloads, setAllDownloads] = useState<CMSDownloadItem[]>(() =>
    loadMultiTenantCmsList('cdhnms_all_downloads', null, initialDownloads)
  );

  const [allGalleryAlbums, setAllGalleryAlbums] = useState<CMSGalleryAlbum[]>(() =>
    loadMultiTenantCmsList('cdhnms_all_gallery_albums', 'cdhnms_gallery_albums', initialGallery)
  );

  const [allVideoGallery, setAllVideoGallery] = useState<CMSVideoItem[]>(() =>
    loadMultiTenantCmsList('cdhnms_all_video_gallery', 'cdhnms_video_gallery', initialVideoGallery)
  );

  const allDownloadsRef = useRef(allDownloads);
  allDownloadsRef.current = allDownloads;
  const allGalleryAlbumsRef = useRef(allGalleryAlbums);
  allGalleryAlbumsRef.current = allGalleryAlbums;
  const allVideoGalleryRef = useRef(allVideoGallery);
  allVideoGalleryRef.current = allVideoGallery;

  const downloads: CMSDownloadItem[] = useMemo(() => {
    const currentId = activeInstitutionId || institution.id || 'inst-001';
    return allDownloads.filter((d) => (d.institution_id || 'inst-001') === currentId);
  }, [allDownloads, activeInstitutionId, institution.id]);

  const galleryAlbums: CMSGalleryAlbum[] = useMemo(() => {
    const currentId = activeInstitutionId || institution.id || 'inst-001';
    return allGalleryAlbums.filter((a) => (a.institution_id || 'inst-001') === currentId);
  }, [allGalleryAlbums, activeInstitutionId, institution.id]);

  const videoGallery: CMSVideoItem[] = useMemo(() => {
    const currentId = activeInstitutionId || institution.id || 'inst-001';
    return allVideoGallery.filter((v) => (v.institution_id || 'inst-001') === currentId);
  }, [allVideoGallery, activeInstitutionId, institution.id]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_all_gallery_albums', JSON.stringify(allGalleryAlbums));
  }, [allGalleryAlbums]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_all_video_gallery', JSON.stringify(allVideoGallery));
  }, [allVideoGallery]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_all_downloads', JSON.stringify(allDownloads));
  }, [allDownloads]);

  const syncMediaToServer = useCallback(
    (
      type: 'gallery' | 'videos' | 'downloads',
      allItems: any[],
      instId: string,
      opts: {
        onRollback: () => void;
        successMsg: string;
        successType?: 'success' | 'warning';
        onSynced?: () => void;
      }
    ) => {
      const tenantItems = allItems.filter((i) => (i.institution_id || 'inst-001') === instId);
      const queueMediaOffline = () => {
        if (setOfflineSyncQueue) {
          const typeLabel =
            type === 'gallery' ? 'ফটো গ্যালারি' : type === 'videos' ? 'ভিডিও গ্যালারি' : 'ডাউনলোড তালিকা';
          setOfflineSyncQueue((prev) => [
            ...prev,
            {
              id: `q-med-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
              entity_type: 'cms_media',
              action: 'UPDATE',
              endpoint: '/api/cms/media',
              method: 'PUT',
              institution_id: instId,
              summary_bn: `${typeLabel} আপডেট (${tenantItems.length}টি)`,
              payload: { type, items: tenantItems, institution_id: instId },
              created_at: new Date().toISOString(),
              synced: false,
              retry_count: 0,
            },
          ]);
        }
        showToast('অফলাইন মোডে মিডিয়া সংরক্ষিত হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।', 'info');
      };

      const online = isOnline !== false && (typeof navigator === 'undefined' || navigator.onLine);
      if (!online) {
        queueMediaOffline();
        return;
      }

      fetchWithAuthRetry(
        '/api/cms/media',
        {
          method: 'PUT',
          headers: getApiHeaders(instId, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ type, items: tenantItems }),
        },
        instId
      )
        .then(async (res) => {
          if (res.ok) {
            opts.onSynced?.();
            showToast(opts.successMsg, opts.successType || 'success');
          } else {
            const errJson = await res.json().catch(() => ({}));
            if (res.status >= 400 && res.status < 500) {
              opts.onRollback();
              showToast(errJson?.error || errJson?.message || 'মিডিয়া সংরক্ষণে সার্ভার অনুমোদন পাওয়া যায়নি।', 'error');
            } else {
              queueMediaOffline();
            }
          }
        })
        .catch((err) => {
          console.warn('CMS media sync queued offline:', err);
          queueMediaOffline();
        });
    },
    [isOnline, setOfflineSyncQueue, showToast]
  );

  const addGalleryAlbum = useCallback(
    (data: Omit<CMSGalleryAlbum, 'id'>) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = isSuper
        ? data.institution_id || activeInstitutionId || institution.id || 'inst-001'
        : institution.id || 'inst-001';
      const newAlbum: CMSGalleryAlbum = {
        ...data,
        id: `alb-${Date.now()}`,
        institution_id: currentInstId,
      };
      const prev = allGalleryAlbumsRef.current;
      const next = [newAlbum, ...prev];
      allGalleryAlbumsRef.current = next;
      setAllGalleryAlbums(next);
      safeStorage.setItem('cdhnms_all_gallery_albums', JSON.stringify(next));
      syncMediaToServer('gallery', next, currentInstId, {
        onRollback: () => {
          allGalleryAlbumsRef.current = prev;
          setAllGalleryAlbums(prev);
          safeStorage.setItem('cdhnms_all_gallery_albums', JSON.stringify(prev));
        },
        onSynced: () => addAuditLog('CREATE', 'CMS_GALLERY', newAlbum.id, `নতুন ফটো অ্যালবাম তৈরি: ${newAlbum.title}`),
        successMsg: 'নতুন ফটো অ্যালবাম সফলভাবে যুক্ত হয়েছে।',
      });
    },
    [currentUserRole, currentUserRoles, activeInstitutionId, institution.id, syncMediaToServer, addAuditLog]
  );

  const updateGalleryAlbum = useCallback(
    (id: string, updated: Partial<CMSGalleryAlbum>) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = activeInstitutionId || institution.id || 'inst-001';
      const prev = allGalleryAlbumsRef.current;
      const target = prev.find((item) => item.id === id);
      if (target && !isSuper && target.institution_id && target.institution_id !== currentInstId) {
        showToast('অন্য প্রতিষ্ঠানের অ্যালবাম পরিবর্তন করার অনুমতি নেই।', 'error');
        return;
      }
      const next = prev.map((item) => {
        if (item.id === id) {
          return {
            ...item,
            ...updated,
            institution_id: isSuper ? updated.institution_id || item.institution_id : item.institution_id,
          };
        }
        return item;
      });
      const targetInst = (isSuper ? updated.institution_id : undefined) || target?.institution_id || currentInstId;
      allGalleryAlbumsRef.current = next;
      setAllGalleryAlbums(next);
      safeStorage.setItem('cdhnms_all_gallery_albums', JSON.stringify(next));
      syncMediaToServer('gallery', next, targetInst, {
        onRollback: () => {
          allGalleryAlbumsRef.current = prev;
          setAllGalleryAlbums(prev);
          safeStorage.setItem('cdhnms_all_gallery_albums', JSON.stringify(prev));
        },
        onSynced: () => addAuditLog('UPDATE', 'CMS_GALLERY', id, `ফটো অ্যালবাম আপডেট করা হয়েছে`),
        successMsg: 'ফটো অ্যালবাম সফলভাবে আপডেট হয়েছে।',
      });
    },
    [currentUserRole, currentUserRoles, activeInstitutionId, institution.id, syncMediaToServer, addAuditLog, showToast]
  );

  const deleteGalleryAlbum = useCallback(
    (id: string) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = activeInstitutionId || institution.id || 'inst-001';
      const prev = allGalleryAlbumsRef.current;
      const target = prev.find((item) => item.id === id);
      if (target && !isSuper && target.institution_id && target.institution_id !== currentInstId) {
        showToast('অন্য প্রতিষ্ঠানের অ্যালবাম মুছে ফেলার অনুমতি নেই।', 'error');
        return;
      }
      const next = prev.filter((item) => item.id !== id);
      allGalleryAlbumsRef.current = next;
      setAllGalleryAlbums(next);
      safeStorage.setItem('cdhnms_all_gallery_albums', JSON.stringify(next));
      syncMediaToServer('gallery', next, target?.institution_id || currentInstId, {
        onRollback: () => {
          allGalleryAlbumsRef.current = prev;
          setAllGalleryAlbums(prev);
          safeStorage.setItem('cdhnms_all_gallery_albums', JSON.stringify(prev));
        },
        onSynced: () => {
          if (target) {
            addAuditLog('DELETE', 'CMS_GALLERY', id, `ফটো অ্যালবাম মুছে ফেলা হয়েছে: ${target.title}`);
          }
        },
        successMsg: 'ফটো অ্যালবাম মুছে ফেলা হয়েছে।',
        successType: 'warning',
      });
    },
    [currentUserRole, currentUserRoles, activeInstitutionId, institution.id, syncMediaToServer, addAuditLog, showToast]
  );

  const addVideoItem = useCallback(
    (data: Omit<CMSVideoItem, 'id'>) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = isSuper
        ? data.institution_id || activeInstitutionId || institution.id || 'inst-001'
        : institution.id || 'inst-001';
      const newVideo: CMSVideoItem = {
        ...data,
        id: `vid-${Date.now()}`,
        institution_id: currentInstId,
      };
      const prev = allVideoGalleryRef.current;
      const next = [newVideo, ...prev];
      allVideoGalleryRef.current = next;
      setAllVideoGallery(next);
      safeStorage.setItem('cdhnms_all_video_gallery', JSON.stringify(next));
      syncMediaToServer('videos', next, currentInstId, {
        onRollback: () => {
          allVideoGalleryRef.current = prev;
          setAllVideoGallery(prev);
          safeStorage.setItem('cdhnms_all_video_gallery', JSON.stringify(prev));
        },
        onSynced: () => addAuditLog('CREATE', 'CMS_VIDEO', newVideo.id, `নতুন ভিডিও যোগ করা হয়েছে: ${newVideo.title}`),
        successMsg: 'ভিডিও গ্যালারিতে নতুন ভিডিও সফলভাবে যুক্ত হয়েছে।',
      });
    },
    [currentUserRole, currentUserRoles, activeInstitutionId, institution.id, syncMediaToServer, addAuditLog]
  );

  const updateVideoItem = useCallback(
    (id: string, updated: Partial<CMSVideoItem>) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = activeInstitutionId || institution.id || 'inst-001';
      const prev = allVideoGalleryRef.current;
      const target = prev.find((item) => item.id === id);
      if (target && !isSuper && target.institution_id && target.institution_id !== currentInstId) {
        showToast('অন্য প্রতিষ্ঠানের ভিডিও পরিবর্তন করার অনুমতি নেই।', 'error');
        return;
      }
      const next = prev.map((item) => {
        if (item.id === id) {
          return {
            ...item,
            ...updated,
            institution_id: isSuper ? updated.institution_id || item.institution_id : item.institution_id,
          };
        }
        return item;
      });
      const targetInst = (isSuper ? updated.institution_id : undefined) || target?.institution_id || currentInstId;
      allVideoGalleryRef.current = next;
      setAllVideoGallery(next);
      safeStorage.setItem('cdhnms_all_video_gallery', JSON.stringify(next));
      syncMediaToServer('videos', next, targetInst, {
        onRollback: () => {
          allVideoGalleryRef.current = prev;
          setAllVideoGallery(prev);
          safeStorage.setItem('cdhnms_all_video_gallery', JSON.stringify(prev));
        },
        onSynced: () => addAuditLog('UPDATE', 'CMS_VIDEO', id, `ভিডিও তথ্য আপডেট করা হয়েছে`),
        successMsg: 'ভিডিও তথ্য সফলভাবে আপডেট হয়েছে।',
      });
    },
    [currentUserRole, currentUserRoles, activeInstitutionId, institution.id, syncMediaToServer, addAuditLog, showToast]
  );

  const deleteVideoItem = useCallback(
    (id: string) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = activeInstitutionId || institution.id || 'inst-001';
      const prev = allVideoGalleryRef.current;
      const target = prev.find((item) => item.id === id);
      if (target && !isSuper && target.institution_id && target.institution_id !== currentInstId) {
        showToast('অন্য প্রতিষ্ঠানের ভিডিও মুছে ফেলার অনুমতি নেই।', 'error');
        return;
      }
      const next = prev.filter((item) => item.id !== id);
      allVideoGalleryRef.current = next;
      setAllVideoGallery(next);
      safeStorage.setItem('cdhnms_all_video_gallery', JSON.stringify(next));
      syncMediaToServer('videos', next, target?.institution_id || currentInstId, {
        onRollback: () => {
          allVideoGalleryRef.current = prev;
          setAllVideoGallery(prev);
          safeStorage.setItem('cdhnms_all_video_gallery', JSON.stringify(prev));
        },
        onSynced: () => {
          if (target) {
            addAuditLog('DELETE', 'CMS_VIDEO', id, `ভিডিও মুছে ফেলা হয়েছে: ${target.title}`);
          }
        },
        successMsg: 'ভিডিও গ্যালারি থেকে মুছে ফেলা হয়েছে।',
        successType: 'warning',
      });
    },
    [currentUserRole, currentUserRoles, activeInstitutionId, institution.id, syncMediaToServer, addAuditLog, showToast]
  );

  const addDownload = useCallback(
    (data: Omit<CMSDownloadItem, 'id' | 'upload_date' | 'download_count'>) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = isSuper
        ? data.institution_id || activeInstitutionId || institution.id || 'inst-001'
        : institution.id || 'inst-001';
      const newItem: CMSDownloadItem = {
        ...data,
        institution_id: currentInstId,
        id: `dwn-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        upload_date: new Date().toISOString().split('T')[0],
        download_count: 0,
      };
      const prev = allDownloadsRef.current;
      const next = [newItem, ...prev];
      allDownloadsRef.current = next;
      setAllDownloads(next);
      safeStorage.setItem('cdhnms_all_downloads', JSON.stringify(next));
      syncMediaToServer('downloads', next, currentInstId, {
        onRollback: () => {
          allDownloadsRef.current = prev;
          setAllDownloads(prev);
          safeStorage.setItem('cdhnms_all_downloads', JSON.stringify(prev));
        },
        onSynced: () =>
          addAuditLog('CREATE', 'CMS_DOWNLOADS', newItem.id, `পাবলিক ডাউনলোড রিসোর্স যুক্ত: ${newItem.title} (${newItem.file_name})`),
        successMsg: 'ডাউনলোড ফাইল যুক্ত হয়েছে।',
      });
    },
    [currentUserRole, currentUserRoles, activeInstitutionId, institution.id, syncMediaToServer, addAuditLog]
  );

  const updateDownload = useCallback(
    (id: string, updated: Partial<CMSDownloadItem>) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = activeInstitutionId || institution.id || 'inst-001';
      const prev = allDownloadsRef.current;
      const target = prev.find((item) => item.id === id);
      if (target && !isSuper && target.institution_id && target.institution_id !== currentInstId) {
        showToast('অন্য প্রতিষ্ঠানের ডাউনলোড ফাইল পরিবর্তন করার অনুমতি নেই।', 'error');
        return;
      }
      const next = prev.map((item) => {
        if (item.id === id) {
          return {
            ...item,
            ...updated,
            institution_id: isSuper ? updated.institution_id || item.institution_id : item.institution_id,
          };
        }
        return item;
      });
      const targetInst = (isSuper ? updated.institution_id : undefined) || target?.institution_id || currentInstId;
      allDownloadsRef.current = next;
      setAllDownloads(next);
      safeStorage.setItem('cdhnms_all_downloads', JSON.stringify(next));
      syncMediaToServer('downloads', next, targetInst, {
        onRollback: () => {
          allDownloadsRef.current = prev;
          setAllDownloads(prev);
          safeStorage.setItem('cdhnms_all_downloads', JSON.stringify(prev));
        },
        onSynced: () => addAuditLog('UPDATE', 'CMS_DOWNLOADS', id, `ডাউনলোড ফাইল আপডেট করা হয়েছে`),
        successMsg: 'ডাউনলোড ফাইল সফলভাবে আপডেট হয়েছে।',
      });
    },
    [currentUserRole, currentUserRoles, activeInstitutionId, institution.id, syncMediaToServer, addAuditLog, showToast]
  );

  const deleteDownload = useCallback(
    (id: string) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = activeInstitutionId || institution.id || 'inst-001';
      const prev = allDownloadsRef.current;
      const target = prev.find((item) => item.id === id);
      if (target && !isSuper && target.institution_id && target.institution_id !== currentInstId) {
        showToast('অন্য প্রতিষ্ঠানের ডাউনলোড ফাইল মুছে ফেলার অনুমতি নেই।', 'error');
        return;
      }
      const next = prev.filter((item) => item.id !== id);
      allDownloadsRef.current = next;
      setAllDownloads(next);
      safeStorage.setItem('cdhnms_all_downloads', JSON.stringify(next));
      syncMediaToServer('downloads', next, target?.institution_id || currentInstId, {
        onRollback: () => {
          allDownloadsRef.current = prev;
          setAllDownloads(prev);
          safeStorage.setItem('cdhnms_all_downloads', JSON.stringify(prev));
        },
        onSynced: () => {
          if (target) {
            addAuditLog('DELETE', 'CMS_DOWNLOADS', id, `ডাউনলোড ফাইল মুছে ফেলা হয়েছে: ${target.title}`);
          }
        },
        successMsg: 'ডাউনলোড ফাইল মুছে ফেলা হয়েছে।',
        successType: 'warning',
      });
    },
    [currentUserRole, currentUserRoles, activeInstitutionId, institution.id, syncMediaToServer, addAuditLog, showToast]
  );

  return {
    allDownloads,
    setAllDownloads,
    downloads,
    addDownload,
    updateDownload,
    deleteDownload,
    allGalleryAlbums,
    setAllGalleryAlbums,
    galleryAlbums,
    addGalleryAlbum,
    updateGalleryAlbum,
    deleteGalleryAlbum,
    allVideoGallery,
    setAllVideoGallery,
    videoGallery,
    addVideoItem,
    updateVideoItem,
    deleteVideoItem,
  };
}
