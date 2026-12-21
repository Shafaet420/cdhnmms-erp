import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { safeStorage, getApiHeaders, fetchWithAuthRetry } from '../../../utils/safeStorage';
import { Institution, UserRole, WebsiteConfig } from '../../../types';
import { initialWebsiteConfig } from '../../../mock/initialData';
import { AddAuditLogFn } from '../types';
import { getInitialWebsiteConfigForInstitution } from './cmsWebsiteHelpers';

interface UseWebsiteConfigSubModuleParams {
  activeInstitutionId: string;
  institution: Institution;
  institutions: Institution[];
  currentUserRole: UserRole;
  currentUserRoles: UserRole[];
  addAuditLog: AddAuditLogFn;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useWebsiteConfigSubModule({
  activeInstitutionId,
  institution,
  institutions,
  currentUserRole,
  currentUserRoles,
  addAuditLog,
  showToast,
}: UseWebsiteConfigSubModuleParams) {
  const [allWebsiteConfigs, setAllWebsiteConfigs] = useState<{ [instId: string]: WebsiteConfig }>(() => {
    const persistedOnly: { [instId: string]: WebsiteConfig } = {};
    const saved = safeStorage.getItem('cdhnms_all_website_configs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (typeof parsed === 'object' && parsed !== null) {
          for (const [key, val] of Object.entries(parsed)) {
            if (val && typeof val === 'object' && (val as any).updated_at) {
              persistedOnly[key] = val as WebsiteConfig;
            }
          }
        }
      } catch {}
    }
    const savedSingle = safeStorage.getItem('cdhnms_website_config');
    if (savedSingle && !persistedOnly['inst-001']) {
      try {
        const parsedSingle = JSON.parse(savedSingle);
        if (parsedSingle && typeof parsedSingle === 'object' && parsedSingle.updated_at) {
          persistedOnly[parsedSingle.institution_id || 'inst-001'] = parsedSingle;
        }
      } catch {}
    }
    return persistedOnly;
  });

  const allConfigsRef = useRef(allWebsiteConfigs);
  allConfigsRef.current = allWebsiteConfigs;

  const websiteConfig: WebsiteConfig = useMemo(() => {
    const currentId = activeInstitutionId || institution.id || 'inst-001';
    const currentInst = institutions.find((i) => i.id === currentId) || institution;
    const liveDefault = currentInst
      ? getInitialWebsiteConfigForInstitution(currentInst)
      : initialWebsiteConfig;
    const saved = allWebsiteConfigs[currentId];
    if (saved && typeof saved === 'object') {
      return {
        ...liveDefault,
        ...saved,
      };
    }
    return liveDefault;
  }, [allWebsiteConfigs, activeInstitutionId, institution, institutions]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_website_config', JSON.stringify(websiteConfig));
  }, [websiteConfig]);

  const updateWebsiteConfig = useCallback(
    async (updated: Partial<WebsiteConfig>, options?: { silent?: boolean }): Promise<boolean> => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentId = isSuper ? activeInstitutionId || institution.id || 'inst-001' : institution.id;
      const targetInst = institutions.find((i) => i.id === currentId) || institution;

      const prevConfigs = allConfigsRef.current;
      const currentConfig = prevConfigs[currentId] || getInitialWebsiteConfigForInstitution(targetInst);
      const nextConfig: WebsiteConfig = {
        ...currentConfig,
        ...updated,
        institution_id: currentId,
        updated_at: new Date().toISOString(),
      };
      const nextAll = { ...prevConfigs, [currentId]: nextConfig };
      allConfigsRef.current = nextAll;

      setAllWebsiteConfigs(nextAll);
      safeStorage.setItem('cdhnms_all_website_configs', JSON.stringify(nextAll));
      safeStorage.setItem('cdhnms_website_config', JSON.stringify(nextConfig));

      let syncedToServer = false;
      try {
        const res = await fetchWithAuthRetry(
          '/api/website-config',
          {
            method: 'PUT',
            headers: getApiHeaders(currentId, { 'Content-Type': 'application/json' }),
            body: JSON.stringify(nextConfig),
          },
          currentId
        );
        if (res.ok) {
          syncedToServer = true;
          const okJson = await res.json().catch(() => null);
          if (okJson?.data && typeof okJson.data === 'object') {
            const confirmedConfig: WebsiteConfig = {
              ...nextConfig,
              ...okJson.data,
              institution_id: currentId,
              updated_at: okJson.data.updated_at || nextConfig.updated_at,
            };
            const confirmedAll = { ...allConfigsRef.current, [currentId]: confirmedConfig };
            allConfigsRef.current = confirmedAll;
            setAllWebsiteConfigs(confirmedAll);
            safeStorage.setItem('cdhnms_all_website_configs', JSON.stringify(confirmedAll));
            safeStorage.setItem('cdhnms_website_config', JSON.stringify(confirmedConfig));
          }
        } else {
          const errJson = await res.json().catch(() => ({}));
          if (res.status >= 400 && res.status < 500) {
            allConfigsRef.current = prevConfigs;
            setAllWebsiteConfigs(prevConfigs);
            safeStorage.setItem('cdhnms_all_website_configs', JSON.stringify(prevConfigs));
            safeStorage.setItem('cdhnms_website_config', JSON.stringify(currentConfig));
            if (!options?.silent) {
              showToast(
                errJson?.error || errJson?.message || 'ওয়েবসাইট কনফিগারেশন সংরক্ষণে সার্ভার অনুমোদন পাওয়া যায়নি।',
                'error'
              );
            }
            return false;
          }
          console.warn('Sync website-config to server returned status:', res.status);
        }
      } catch (err) {
        console.warn('Sync website-config to server failed:', err);
      }

      addAuditLog(
        'UPDATE',
        'CMS_CONFIG',
        'WEBSITE_SETTINGS',
        `পাবলিক ওয়েবসাইট কনফিগারেশন আপডেট করা হয়েছে (${targetInst.name_bn})।`
      );
      if (!options?.silent) {
        if (syncedToServer) {
          showToast('ওয়েবসাইট কনফিগারেশন সফলভাবে সার্ভারে সংরক্ষিত হয়েছে।', 'success');
        } else {
          showToast('সার্ভার সংযোগ পাওয়া যায়নি; পরিবর্তনটি সাময়িকভাবে লোকাল স্টোরেজে সংরক্ষিত রয়েছে।', 'warning');
        }
      }
      return syncedToServer;
    },
    [currentUserRole, currentUserRoles, activeInstitutionId, institution, institutions, addAuditLog, showToast]
  );

  return {
    allWebsiteConfigs,
    setAllWebsiteConfigs,
    websiteConfig,
    updateWebsiteConfig,
  };
}
