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
    const defaultConfigs: { [instId: string]: WebsiteConfig } = {
      'inst-001': initialWebsiteConfig,
    };
    for (const inst of institutions) {
      if (inst.id !== 'inst-001') {
        defaultConfigs[inst.id] = getInitialWebsiteConfigForInstitution(inst);
      }
    }
    const saved = safeStorage.getItem('cdhnms_all_website_configs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (typeof parsed === 'object' && parsed !== null) {
          return { ...defaultConfigs, ...parsed };
        }
      } catch {}
    }
    const savedSingle = safeStorage.getItem('cdhnms_website_config');
    if (savedSingle) {
      try {
        defaultConfigs['inst-001'] = JSON.parse(savedSingle);
      } catch {}
    }
    return defaultConfigs;
  });

  const allConfigsRef = useRef(allWebsiteConfigs);
  allConfigsRef.current = allWebsiteConfigs;

  const websiteConfig: WebsiteConfig = useMemo(() => {
    const currentId = activeInstitutionId || institution.id || 'inst-001';
    if (allWebsiteConfigs[currentId]) {
      return allWebsiteConfigs[currentId];
    }
    const currentInst = institutions.find((i) => i.id === currentId) || institution;
    return getInitialWebsiteConfigForInstitution(currentInst);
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
      const nextConfig: WebsiteConfig = { ...currentConfig, ...updated, institution_id: currentId };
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
