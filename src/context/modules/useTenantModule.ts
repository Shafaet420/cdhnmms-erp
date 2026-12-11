import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { safeStorage, getApiHeaders, fetchWithAuthRetry } from '../../utils/safeStorage';
import {
  Institution,
  UserRole,
  WebsiteConfig,
  PaymentGatewayConfig,
  PlatformDomainConfig,
} from '../../types';
import {
  initialInstitution,
  initialInstitutions,
  generateDefaultGatewaysForInstitution,
} from '../../mock/initialData';
import {
  getInstitutionPublicUrl,
  getInstitutionDomainUrl,
  parseInstitutionIdentifierFromUrl,
  parseInstitutionIdentifierFromHostname,
  resolveInstitutionFromIdentifier,
  setInstitutionUrlHash,
  setPlatformBaseDomain,
} from '../../utils/tenantRouting';
import { createTenantQuery } from '../../lib/firebase-client';
import { AddAuditLogFn } from './types';

export const useTenantState = ({
  showToast,
}: {
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}) => {
  const initialInstitutionsList = useMemo<Institution[]>(() => {
    const saved = safeStorage.getItem('cdhnms_institutions');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const savedMap = new Map<string, Institution>(parsed.map((item: any) => [item.id, item]));
          const merged: Institution[] = initialInstitutions.map((base) => {
            const savedItem = savedMap.get(base.id);
            if (savedItem) {
              return { ...base, ...savedItem };
            }
            return base;
          });
          parsed.forEach((item: any) => {
            if (item && item.id && !merged.some((m) => m.id === item.id)) {
              merged.push(item);
            }
          });
          return merged;
        }
      } catch (e) {
        console.error('Failed to parse saved institutions:', e);
      }
    }
    return initialInstitutions;
  }, []);

  const [institutions, setInstitutions] = useState<Institution[]>(() => initialInstitutionsList);

  const [simulatedDomain, setSimulatedDomainState] = useState<string | null>(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      return searchParams.get('domain') || searchParams.get('hostname') || sessionStorage.getItem('cdhnms_simulated_hostname');
    } catch (e) {
      return null;
    }
  });

  const [platformDomainConfig, setPlatformDomainConfig] = useState<PlatformDomainConfig>({
    base_domain: 'cdhnm.top',
    cname_target: 'cname.cdhnm.top',
    server_ip: '',
    txt_record_prefix: '_cdhnms-verify',
    root_domain_institution_id: 'inst-001',
  });
  const [serverDomainBound, setServerDomainBound] = useState<boolean>(false);

  const domainDetection = useMemo(() => {
    return parseInstitutionIdentifierFromHostname(institutions);
  }, [
    institutions,
    simulatedDomain,
    platformDomainConfig.base_domain,
    platformDomainConfig.root_domain_institution_id,
  ]);

  const isDomainBound = serverDomainBound || domainDetection.isDomainBound;
  const currentDomain = domainDetection.hostname || (typeof window !== 'undefined' ? window.location.hostname : 'localhost');
  const currentSubdomain = domainDetection.subdomain;

  const [activeInstitutionId, setActiveInstitutionId] = useState<string>(() => {
    const hostCheck = parseInstitutionIdentifierFromHostname(initialInstitutionsList);
    if (hostCheck.isDomainBound && hostCheck.identifier) {
      const matched = resolveInstitutionFromIdentifier(initialInstitutionsList, hostCheck.identifier);
      if (matched) return matched.id;
    }
    const urlIdent = parseInstitutionIdentifierFromUrl(initialInstitutionsList);
    if (urlIdent) {
      const matched = resolveInstitutionFromIdentifier(initialInstitutionsList, urlIdent);
      if (matched) return matched.id;
    }
    const savedActiveId = safeStorage.getItem('cdhnms_active_institution_id');
    if (savedActiveId && initialInstitutionsList.some((i) => i.id === savedActiveId)) {
      return savedActiveId;
    }
    if (hostCheck.identifier) {
      const matched = resolveInstitutionFromIdentifier(initialInstitutionsList, hostCheck.identifier);
      if (matched) return matched.id;
    }
    return initialInstitutionsList[0]?.id || 'inst-001';
  });

  const [institution, setInstitution] = useState<Institution>(() => {
    const hostCheck = parseInstitutionIdentifierFromHostname(initialInstitutionsList);
    const urlIdent = parseInstitutionIdentifierFromUrl(initialInstitutionsList);
    const savedActiveId = safeStorage.getItem('cdhnms_active_institution_id');
    let targetId = savedActiveId || initialInstitutionsList[0]?.id || 'inst-001';
    if (hostCheck.isDomainBound && hostCheck.identifier) {
      const matched = resolveInstitutionFromIdentifier(initialInstitutionsList, hostCheck.identifier);
      if (matched) targetId = matched.id;
    } else if (urlIdent) {
      const matched = resolveInstitutionFromIdentifier(initialInstitutionsList, urlIdent);
      if (matched) targetId = matched.id;
    }

    const savedInst = safeStorage.getItem('cdhnms_institution');
    if (savedInst) {
      try {
        const parsed = JSON.parse(savedInst);
        if (parsed && (parsed.id === targetId || !targetId)) {
          const base = initialInstitutionsList.find((i) => i.id === parsed.id) || initialInstitutions.find((i) => i.id === parsed.id);
          return base ? { ...base, ...parsed } : parsed;
        }
      } catch (e) {}
    }

    const matched = initialInstitutionsList.find((i) => i.id === targetId);
    if (matched) return matched;

    return initialInstitutionsList[0] || initialInstitution;
  });

  const [isTenantHydrated, setIsTenantHydrated] = useState<boolean>(false);

  const setSimulatedDomain = (domain: string | null) => {
    setSimulatedDomainState(domain);
    if (typeof window !== 'undefined') {
      if (domain) {
        sessionStorage.setItem('cdhnms_simulated_hostname', domain);
      } else {
        sessionStorage.removeItem('cdhnms_simulated_hostname');
      }
      const hostCheck = parseInstitutionIdentifierFromHostname(institutions);
      if (hostCheck.identifier) {
        const matched = resolveInstitutionFromIdentifier(institutions, hostCheck.identifier);
        if (matched) {
          setInstitution(matched);
          setActiveInstitutionId(matched.id);
          safeStorage.setItem('cdhnms_active_institution_id', matched.id);
          safeStorage.setItem('cdhnms_institution', JSON.stringify(matched));
          setInstitutionUrlHash(matched.id, true);
        }
      }
    }
  };

  const applyServerInstitutionUpdate = useCallback((updatedInst: Institution) => {
    if (!updatedInst || !updatedInst.id) return;
    setInstitutions((prev) => {
      const exists = prev.some((i) => i.id === updatedInst.id);
      const next = exists
        ? prev.map((i) => (i.id === updatedInst.id ? { ...i, ...updatedInst } : i))
        : [updatedInst, ...prev];
      safeStorage.setItem('cdhnms_institutions', JSON.stringify(next));
      return next;
    });
    setInstitution((prev) => {
      if (prev.id !== updatedInst.id) return prev;
      const merged = { ...prev, ...updatedInst };
      safeStorage.setItem('cdhnms_institution', JSON.stringify(merged));
      return merged;
    });
  }, []);

  useEffect(() => {
    if (!isTenantHydrated) return;
    safeStorage.setItem('cdhnms_institutions', JSON.stringify(institutions));
  }, [institutions, isTenantHydrated]);

  useEffect(() => {
    if (!isTenantHydrated) return;
    safeStorage.setItem('cdhnms_institution', JSON.stringify(institution));
    safeStorage.setItem('cdhnms_active_institution_id', institution.id);
    if (institution?.id) {
      setInstitutionUrlHash(institution.id, isDomainBound);
    }
  }, [institution, isTenantHydrated, isDomainBound]);

  const getPublicLink = (instId?: string): string => {
    const target = institutions.find((i) => i.id === (instId || institution.id)) || institution;
    return getInstitutionPublicUrl(target);
  };

  const getDomainLink = (instId?: string): string => {
    const target = institutions.find((i) => i.id === (instId || institution.id)) || institution;
    return getInstitutionDomainUrl(target, platformDomainConfig.base_domain);
  };

  const copyPublicLink = (instId?: string) => {
    const link = getPublicLink(instId);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(link)
        .then(() => {
          showToast(`পাবলিক ওয়েবসাইট লিংক কপি করা হয়েছে: ${link}`, 'success');
        })
        .catch(() => {
          showToast(`লিংক: ${link}`, 'info');
        });
    } else {
      showToast(`লিংক: ${link}`, 'info');
    }
  };

  const filterByTenant = useCallback(
    <T extends { institution_id?: string; institutionId?: any }>(items: T[]): T[] => {
      const currentId = activeInstitutionId || institution.id || 'inst-001';
      return (items || []).filter((item) => {
        const itemInst = item.institution_id || (item as any).institutionId;
        if (!itemInst) return currentId === 'inst-001';
        return String(itemInst) === String(currentId);
      });
    },
    [activeInstitutionId, institution.id]
  );

  const createFirebaseTenantQuery = useCallback(
    (collectionName: string) => {
      const currentId = activeInstitutionId || institution.id || 'inst-001';
      return createTenantQuery(collectionName, currentId);
    },
    [activeInstitutionId, institution.id]
  );

  return {
    institutions,
    setInstitutions,
    institution,
    setInstitution,
    activeInstitutionId,
    setActiveInstitutionId,
    isTenantHydrated,
    setIsTenantHydrated,
    simulatedDomain,
    setSimulatedDomain,
    isDomainBound,
    currentDomain,
    currentSubdomain,
    platformDomainConfig,
    setPlatformDomainConfig,
    setServerDomainBound,
    applyServerInstitutionUpdate,
    getPublicLink,
    getDomainLink,
    copyPublicLink,
    filterByTenant,
    createFirebaseTenantQuery,
  };
};

interface UseTenantActionsParams {
  institutions: Institution[];
  setInstitutions: React.Dispatch<React.SetStateAction<Institution[]>>;
  institution: Institution;
  setInstitution: React.Dispatch<React.SetStateAction<Institution>>;
  activeInstitutionId: string;
  setActiveInstitutionId: React.Dispatch<React.SetStateAction<string>>;
  setIsTenantHydrated: React.Dispatch<React.SetStateAction<boolean>>;
  isDomainBound: boolean;
  simulatedDomain: string | null;
  setPlatformDomainConfig: React.Dispatch<React.SetStateAction<PlatformDomainConfig>>;
  setServerDomainBound: React.Dispatch<React.SetStateAction<boolean>>;
  currentUserRole: UserRole;
  currentUserRoles: UserRole[];
  currentUserDetails: any;
  isSuperAdminUser: boolean;
  setCurrentView: (view: string) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addAuditLog: AddAuditLogFn;
  setAllWebsiteConfigs: React.Dispatch<React.SetStateAction<{ [instId: string]: WebsiteConfig }>>;
  setAllPaymentGateways: React.Dispatch<React.SetStateAction<PaymentGatewayConfig[]>>;
}

export const useTenantActions = ({
  institutions,
  setInstitutions,
  institution,
  setInstitution,
  activeInstitutionId,
  setActiveInstitutionId,
  setIsTenantHydrated,
  isDomainBound,
  simulatedDomain,
  setPlatformDomainConfig,
  setServerDomainBound,
  currentUserRole,
  currentUserRoles,
  currentUserDetails,
  isSuperAdminUser,
  setCurrentView,
  showToast,
  addAuditLog,
  setAllWebsiteConfigs,
  setAllPaymentGateways,
}: UseTenantActionsParams) => {
  const institutionRef = useRef<Institution>(institution);
  institutionRef.current = institution;

  // 0. Authoritative Host-to-Tenant bootstrap via /api/tenant/resolve (eliminates inst-001 first-load flash on custom domains)
  useEffect(() => {
    let cancelled = false;
    const resolveUrl = simulatedDomain
      ? `/api/tenant/resolve?host=${encodeURIComponent(simulatedDomain)}`
      : '/api/tenant/resolve';

    fetch(resolveUrl)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !data?.success) return;
        if (data.platformConfig) {
          setPlatformDomainConfig(data.platformConfig);
          setPlatformBaseDomain(
            data.platformConfig.base_domain,
            data.platformConfig.root_domain_institution_id || ''
          );
        }
        if (data.isDomainBound && data.institution && data.institution.id) {
          const resolvedInst: Institution = data.institution;
          setServerDomainBound(true);
          setInstitutions((prev) => {
            const exists = prev.some((i) => i.id === resolvedInst.id);
            const next = exists
              ? prev.map((i) => (i.id === resolvedInst.id ? { ...i, ...resolvedInst } : i))
              : [resolvedInst, ...prev];
            safeStorage.setItem('cdhnms_institutions', JSON.stringify(next));
            return next;
          });
          setInstitution((prev) => {
            const merged = prev.id === resolvedInst.id ? { ...prev, ...resolvedInst } : resolvedInst;
            safeStorage.setItem('cdhnms_institution', JSON.stringify(merged));
            return merged;
          });
          setActiveInstitutionId(resolvedInst.id);
          safeStorage.setItem('cdhnms_active_institution_id', resolvedInst.id);
          setInstitutionUrlHash(resolvedInst.id, true);
        } else {
          setServerDomainBound(false);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [simulatedDomain]);

  // Sync institutions with backend API on mount and after authentication/role changes
  useEffect(() => {
    const headers: Record<string, string> = {};
    if (activeInstitutionId && !isDomainBound) {
      headers['x-institution-id'] = activeInstitutionId;
    }
    const savedSessionToken = safeStorage.getItem('cdhnms_current_session_token');
    if (savedSessionToken) {
      headers['x-session-token'] = savedSessionToken;
    }
    if (isSuperAdminUser) {
      headers['x-is-superadmin'] = 'true';
    }
    fetch('/api/institutions', { headers })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.data) && data.data.length > 0) {
          const apiInstitutions: Institution[] = data.data;
          setInstitutions((prev) => {
            const apiMap = new Map(apiInstitutions.map((i) => [i.id, i]));
            const merged = prev.map((p) => {
              const apiItem = apiMap.get(p.id);
              const pendingKey = `cdhnms_inst_pending_${p.id}`;
              const pendingRaw = safeStorage.getItem(pendingKey);
              if (pendingRaw) {
                try {
                  const pendingParsed = JSON.parse(pendingRaw);
                  const apiTime = (apiItem as any)?.updated_at ? Date.parse((apiItem as any).updated_at) : 0;
                  const pendingTime = pendingParsed?.updated_at ? Date.parse(pendingParsed.updated_at) : 0;
                  if (apiItem && apiTime >= pendingTime) {
                    safeStorage.removeItem(pendingKey);
                    return { ...p, ...apiItem };
                  }
                  return { ...p, ...(apiItem || {}), ...pendingParsed };
                } catch {
                  safeStorage.removeItem(pendingKey);
                }
              }
              return apiItem ? { ...p, ...apiItem } : p;
            });
            apiInstitutions.forEach((item) => {
              if (!merged.some((m) => m.id === item.id)) {
                merged.push(item);
              }
            });
            safeStorage.setItem('cdhnms_institutions', JSON.stringify(merged));
            return merged;
          });

          setInstitution((prev) => {
            const urlIdent = parseInstitutionIdentifierFromUrl(apiInstitutions);
            const hostCheck = parseInstitutionIdentifierFromHostname(apiInstitutions);
            const matchedFromUrl = urlIdent
              ? resolveInstitutionFromIdentifier(apiInstitutions, urlIdent)
              : null;
            const matchedFromHost =
              !matchedFromUrl && hostCheck.identifier
                ? resolveInstitutionFromIdentifier(apiInstitutions, hostCheck.identifier)
                : null;
            const targetId = matchedFromUrl?.id || matchedFromHost?.id || prev.id;
            const apiItem = apiInstitutions.find((i) => i.id === targetId) || apiInstitutions.find((i) => i.id === prev.id);
            const pendingKey = `cdhnms_inst_pending_${targetId}`;
            const pendingRaw = safeStorage.getItem(pendingKey);
            if (pendingRaw) {
              try {
                const pendingInst = JSON.parse(pendingRaw);
                const apiTime = (apiItem as any)?.updated_at ? Date.parse((apiItem as any).updated_at) : 0;
                const pendingTime = pendingInst?.updated_at ? Date.parse(pendingInst.updated_at) : 0;
                if (apiItem && apiTime >= pendingTime) {
                  safeStorage.removeItem(pendingKey);
                } else {
                  fetchWithAuthRetry(
                    `/api/institutions/${encodeURIComponent(targetId)}`,
                    {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: pendingRaw,
                    },
                    targetId
                  )
                    .then((r) => {
                      if (r.ok) safeStorage.removeItem(pendingKey);
                    })
                    .catch(() => {});
                  return { ...prev, ...(apiItem || {}), ...pendingInst };
                }
              } catch {
                safeStorage.removeItem(pendingKey);
              }
            }
            if (apiItem) {
              const next = { ...prev, ...apiItem };
              if (next.id !== prev.id) {
                setActiveInstitutionId(next.id);
              }
              safeStorage.setItem('cdhnms_institution', JSON.stringify(next));
              safeStorage.setItem('cdhnms_active_institution_id', next.id);
              return next;
            }
            return prev;
          });
        }
      })
      .catch((err) => console.warn('Sync from /api/institutions skipped/failed:', err))
      .finally(() => {
        setIsTenantHydrated(true);
      });

    if (isSuperAdminUser) {
      fetch('/api/website-config/all', { headers })
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.data && typeof data.data === 'object') {
            setAllWebsiteConfigs((prev) => {
              const merged = { ...prev, ...data.data };
              safeStorage.setItem('cdhnms_all_website_configs', JSON.stringify(merged));
              return merged;
            });
          }
        })
        .catch((err) => console.warn('Sync from /api/website-config/all skipped:', err));
    } else {
      const targetTenantId =
        (!isSuperAdminUser && currentUserDetails?.institution_id) ||
        activeInstitutionId ||
        institutionRef.current?.id ||
        'inst-001';
      fetch('/api/website-config', { headers: getApiHeaders(targetTenantId) })
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.data && typeof data.data === 'object') {
            setAllWebsiteConfigs((prev) => {
              const merged = { ...prev, [targetTenantId]: data.data };
              safeStorage.setItem('cdhnms_all_website_configs', JSON.stringify(merged));
              return merged;
            });
          }
        })
        .catch((err) => console.warn('Sync from /api/website-config skipped:', err));
    }
  }, [isSuperAdminUser, currentUserRole, currentUserDetails?.id, isDomainBound]);

  // URL Routing & Tenant Sync Effect (handles #/inst/:id on preview hosts and keeps clean URLs on custom domains)
  useEffect(() => {
    const handleUrlRoute = () => {
      const parsedId = parseInstitutionIdentifierFromUrl(institutions);
      if (!parsedId) {
        if (institution?.id) {
          setInstitutionUrlHash(institution.id, isDomainBound);
        }
        return;
      }

      const target = resolveInstitutionFromIdentifier(institutions, parsedId);
      if (target) {
        const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
        const isGuest = (currentUserRole as string) === 'guest' || !currentUserRole || !currentUserDetails;

        if (isGuest || isSuper || currentUserDetails?.institution_id === target.id) {
          if (institution.id !== target.id) {
            setInstitution(target);
            setActiveInstitutionId(target.id);
            safeStorage.setItem('cdhnms_active_institution_id', target.id);
            safeStorage.setItem('cdhnms_institution', JSON.stringify(target));
            if (isGuest) {
              setCurrentView('public_website');
            }
          }
        } else {
          showToast('❌ আপনি শুধুমাত্র আপনার নিজস্ব প্রতিষ্ঠানের ডাটা দেখতে ও পরিচালনা করতে পারবেন।', 'error');
          setInstitutionUrlHash(institution.id, isDomainBound);
        }
      }
    };

    handleUrlRoute();

    window.addEventListener('hashchange', handleUrlRoute);
    window.addEventListener('popstate', handleUrlRoute);
    return () => {
      window.removeEventListener('hashchange', handleUrlRoute);
      window.removeEventListener('popstate', handleUrlRoute);
    };
  }, [institutions, institution.id, isDomainBound, currentUserRole, currentUserRoles, currentUserDetails]);

  // Guard: Strictly lock non-super-admin users to their own institution
  useEffect(() => {
    if (!isSuperAdminUser && currentUserDetails?.institution_id) {
      if (activeInstitutionId !== currentUserDetails.institution_id) {
        setActiveInstitutionId(currentUserDetails.institution_id);
        const target = institutions.find((i) => i.id === currentUserDetails.institution_id);
        if (target) {
          setInstitution(target);
        }
      }
    }
  }, [isSuperAdminUser, currentUserDetails, activeInstitutionId, institutions]);

  const updateInstitution = async (updated: any): Promise<boolean> => {
    const latestInst = institutionRef.current || institution;
    const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
    const targetId =
      (isSuper ? updated?.id || latestInst?.id : latestInst?.id) ||
      activeInstitutionId ||
      'inst-001';
    const nowIso = new Date().toISOString();
    const next = { ...latestInst, ...updated, id: targetId, updated_at: updated?.updated_at || nowIso };
    institutionRef.current = next;
    const pendingKey = `cdhnms_inst_pending_${targetId}`;

    setInstitution((prev) => {
      const merged = prev?.id === targetId ? { ...prev, ...updated, id: targetId, updated_at: next.updated_at } : next;
      institutionRef.current = merged;
      safeStorage.setItem('cdhnms_institution', JSON.stringify(merged));
      return merged;
    });
    safeStorage.setItem(pendingKey, JSON.stringify(next));
    safeStorage.setItem('cdhnms_active_institution_id', targetId);
    setInstitutions((all) => {
      const nextAll = all.map((i) => (i.id === targetId ? { ...i, ...updated, id: targetId, updated_at: next.updated_at } : i));
      safeStorage.setItem('cdhnms_institutions', JSON.stringify(nextAll));
      return nextAll;
    });

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return true;
    }

    const syncUrl = `/api/institutions/${encodeURIComponent(targetId)}`;
    const deltaPayload: Record<string, any> = {
      ...updated,
      id: targetId,
      updated_at: next.updated_at,
    };
    delete deltaPayload._tenant_settings_sync;
    delete deltaPayload._website_config_sync;
    delete deltaPayload.domain;
    delete deltaPayload.subdomain;
    delete deltaPayload.custom_domains;
    delete deltaPayload.domain_bindings;

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetchWithAuthRetry(
          syncUrl,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(deltaPayload),
          },
          targetId
        );
        if (res.ok) {
          safeStorage.removeItem(pendingKey);
          const data = await res.json();
          if (data.success && data.data) {
            setInstitution((prev) => {
              const serverUpdated =
                prev?.id === targetId ? { ...prev, ...data.data } : { ...next, ...data.data };
              institutionRef.current = serverUpdated;
              safeStorage.setItem('cdhnms_institution', JSON.stringify(serverUpdated));
              return serverUpdated;
            });
            setInstitutions((all) => {
              const nextAll = all.map((i) => (i.id === targetId ? { ...i, ...data.data } : i));
              safeStorage.setItem('cdhnms_institutions', JSON.stringify(nextAll));
              return nextAll;
            });
          }
          return true;
        }
        break;
      } catch (err) {
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 600));
        } else {
          console.warn('Institution saved locally; server API sync deferred:', err);
        }
      }
    }
    return false;
  };

  const updateInstitutionConfig = async (updated: Partial<Institution>): Promise<boolean> => {
    return await updateInstitution(updated);
  };

  const switchInstitution = (id: string) => {
    if (!isSuperAdminUser) {
      showToast('আপনার শুধুমাত্র নিজ প্রতিষ্ঠানের তথ্য দেখা ও সম্পাদনা করার অনুমতি রয়েছে। অন্য প্রতিষ্ঠানে পরিবর্তন বা সুইচ করার অধিকার নেই।', 'error');
      return;
    }
    const target = institutions.find((i) => i.id === id);
    if (!target) {
      showToast('প্রতিষ্ঠান খুঁজে পাওয়া যায়নি।', 'error');
      return;
    }
    setInstitution(target);
    setActiveInstitutionId(target.id);
    safeStorage.setItem('cdhnms_active_institution_id', target.id);
    safeStorage.setItem('cdhnms_institution', JSON.stringify(target));
    setInstitutionUrlHash(target.id, isDomainBound);
    addAuditLog('UPDATE', 'INSTITUTION_MANAGEMENT', target.id, `সক্রিয় প্রতিষ্ঠান পরিবর্তন: ${target.name_bn} (${target.code})`);
    showToast(`প্রতিষ্ঠান পরিবর্তিত হয়েছে: ${target.name_bn}`, 'success');
  };

  const createInstitution = (newInst: Partial<Institution>): Institution => {
    if (!isSuperAdminUser) {
      showToast('শুধুমাত্র সুপার অ্যাডমিন নতুন প্রতিষ্ঠান তৈরি করতে পারেন।', 'error');
      return institution;
    }
    const cleanSubdomain = (newInst.subdomain || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '');

    if (cleanSubdomain) {
      const duplicateSub = institutions.find(
        (i) => String(i.subdomain || '').toLowerCase() === cleanSubdomain
      );
      if (duplicateSub) {
        showToast(
          `"${cleanSubdomain}" সাব-ডোমেইনটি ইতিমধ্যে "${duplicateSub.name_bn || duplicateSub.id}" প্রতিষ্ঠানে ব্যবহৃত হচ্ছে।`,
          'error'
        );
        return institution;
      }
    }

    const newId = `inst-${Date.now()}`;
    const code = newInst.code || `INST-${Math.floor(1000 + Math.random() * 9000)}`;
    const fullInstitution: Institution = {
      id: newId,
      name_bn: newInst.name_bn || 'নতুন শিক্ষা প্রতিষ্ঠান',
      name_en: newInst.name_en || 'New Educational Institution',
      name_ar: newInst.name_ar || '',
      code,
      category: newInst.category || 'madrasa_nurani',
      type: newInst.type || 'Combined',
      established_year: newInst.established_year || String(new Date().getFullYear()),
      address_bn: newInst.address_bn || 'বাংলাদেশ',
      address_en: newInst.address_en || 'Bangladesh',
      phone: newInst.phone || '+880 1700-000000',
      email: newInst.email || `info@${code.toLowerCase()}.edu.bd`,
      website: newInst.website || `https://${code.toLowerCase()}.edu.bd`,
      subdomain: cleanSubdomain || undefined,
      domain: newInst.domain || undefined,
      custom_domains: Array.isArray(newInst.custom_domains) ? newInst.custom_domains : [],
      domain_bindings: Array.isArray(newInst.domain_bindings) ? newInst.domain_bindings : [],
      principal_name: newInst.principal_name || 'মুহতামিম / অধ্যক্ষ',
      principal_speech: newInst.principal_speech || 'সকল প্রশংসা মহান আল্লাহর। আমাদের প্রতিষ্ঠানে আপনাকে স্বাগতম।',
      eiin_or_reg_no: newInst.eiin_or_reg_no || code,
      logo_url: newInst.logo_url ?? '',
      signature_url: newInst.signature_url ?? '',
      seal_url: newInst.seal_url ?? '',
      theme_color: newInst.theme_color || '#047857',
      theme_color_primary: newInst.theme_color || '#047857',
      secondary_color: newInst.secondary_color || '#0f172a',
      accent_color: newInst.accent_color || '#d97706',
      status: 'active',
      current_session: newInst.current_session || String(new Date().getFullYear()),
      footer_text: newInst.footer_text || `© ${new Date().getFullYear()} ${newInst.name_bn || 'শিক্ষা প্রতিষ্ঠান'}। সর্বস্বত্ব সংরক্ষিত।`,
    };

    setInstitutions((prev) => {
      const next = [fullInstitution, ...prev];
      safeStorage.setItem('cdhnms_institutions', JSON.stringify(next));
      return next;
    });
    const defaultGws = generateDefaultGatewaysForInstitution(newId, fullInstitution.name_bn, fullInstitution.name_en, code);
    setAllPaymentGateways((prev) => {
      const next = [...prev, ...defaultGws];
      safeStorage.setItem('cdhnms_payment_gateways', JSON.stringify(next));
      return next;
    });

    const preparedWebCfg: WebsiteConfig = {
      layout_theme: 'modern_academy',
      primary_color: fullInstitution.theme_color || '#047857',
      hero_title_bn: fullInstitution.name_bn,
      hero_subtitle_bn:
        fullInstitution.principal_speech ||
        'আধুনিক শিক্ষা ও নৈতিক চরিত্র গঠনের নির্ভরযোগ্য প্রতিষ্ঠান।',
      hero_banner_image: '',
      show_notice_ticker: true,
      show_stats_section: true,
      show_principal_message: true,
      show_gallery_section: true,
      show_admission_cta: true,
      contact_phone: fullInstitution.phone || '',
      contact_email: fullInstitution.email || '',
      contact_address_bn: fullInstitution.address_bn || '',
      social_links: {},
      banner_slides: [],
    } as WebsiteConfig;
    setAllWebsiteConfigs((prev) => {
      const next = { ...prev, [newId]: preparedWebCfg };
      safeStorage.setItem('cdhnms_all_website_configs', JSON.stringify(next));
      return next;
    });

    const rollbackCreatedInstitution = (errorMsg: string) => {
      setInstitutions((prev) => {
        const next = prev.filter((i) => i.id !== newId);
        safeStorage.setItem('cdhnms_institutions', JSON.stringify(next));
        return next;
      });
      setAllPaymentGateways((prev) => {
        const next = prev.filter((g) => g.institution_id !== newId);
        safeStorage.setItem('cdhnms_payment_gateways', JSON.stringify(next));
        return next;
      });
      setAllWebsiteConfigs((prev) => {
        const next = { ...prev };
        delete next[newId];
        safeStorage.setItem('cdhnms_all_website_configs', JSON.stringify(next));
        return next;
      });
      showToast(errorMsg, 'error');
    };

    fetchWithAuthRetry(
      '/api/institutions',
      {
        method: 'POST',
        headers: getApiHeaders(newId, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(fullInstitution),
      },
      newId
    )
      .then(async (res) => {
        const payload = await res.json().catch(() => ({}));
        if (!res.ok || payload?.success === false) {
          rollbackCreatedInstitution(
            payload?.error || 'সার্ভারে নতুন প্রতিষ্ঠান সংরক্ষণ করা যায়নি। তথ্য যাচাই করে পুনরায় চেষ্টা করুন।'
          );
          return;
        }
        if (payload?.data) {
          setInstitutions((prev) => {
            const next = prev.map((i) => (i.id === newId ? { ...i, ...payload.data } : i));
            safeStorage.setItem('cdhnms_institutions', JSON.stringify(next));
            return next;
          });
        }
        if (preparedWebCfg) {
          fetchWithAuthRetry(
            '/api/website-config',
            {
              method: 'PUT',
              headers: getApiHeaders(newId, { 'Content-Type': 'application/json' }),
              body: JSON.stringify(preparedWebCfg),
            },
            newId
          ).catch(() => {});
        }
        addAuditLog('CREATE', 'SUPER_ADMIN_PLATFORM', newId, `নতুন প্রতিষ্ঠান যুক্ত করা হয়েছে: ${fullInstitution.name_bn} (${fullInstitution.category}) ও পৃথক পেমেন্ট গেটওয়ে কনফিগারেশন তৈরি হয়েছে।`);
        showToast(`নতুন প্রতিষ্ঠান নিবন্ধিত হয়েছে: ${fullInstitution.name_bn}`, 'success');
      })
      .catch((err) => {
        console.warn('Create institution API sync deferred:', err);
        showToast(`নতুন প্রতিষ্ঠান স্থানীয়ভাবে সংরক্ষিত হয়েছে (অফলাইন সিঙ্ক অপেক্ষমাণ): ${fullInstitution.name_bn}`, 'info');
      });

    return fullInstitution;
  };

  const updateInstitutionStatus = (id: string, status: 'active' | 'suspended') => {
    const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
    if (!isSuper) {
      showToast('শুধুমাত্র সুপার অ্যাডমিন প্রতিষ্ঠানের স্ট্যাটাস পরিবর্তন করতে পারেন।', 'error');
      return;
    }
    setInstitutions((prev) => {
      const next = prev.map((inst) => (inst.id === id ? { ...inst, status } : inst));
      safeStorage.setItem('cdhnms_institutions', JSON.stringify(next));
      return next;
    });
    if (institution.id === id) {
      setInstitution((prev) => {
        const nextInst = { ...prev, status };
        safeStorage.setItem('cdhnms_institution', JSON.stringify(nextInst));
        return nextInst;
      });
    }
    fetchWithAuthRetry(
      `/api/institutions/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        headers: getApiHeaders(id, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ id, status }),
      },
      id
    ).catch((err) => console.warn('Update institution status API sync deferred:', err));
    addAuditLog('UPDATE', 'SUPER_ADMIN_PLATFORM', id, `প্রতিষ্ঠানের স্ট্যাটাস পরিবর্তন: ${status === 'active' ? 'সক্রিয়' : 'স্থগিত'}`);
    showToast(`প্রতিষ্ঠানের স্ট্যাটাস ${status === 'active' ? 'সক্রিয়' : 'স্থগিত'} করা হয়েছে।`, status === 'active' ? 'success' : 'warning');
  };

  const myCurrentInstId = activeInstitutionId || institution.id || 'inst-001';

  const accessibleInstitutions = useMemo(() => {
    if (isSuperAdminUser && !isDomainBound) return institutions;
    return institutions.filter((i) => i.id === myCurrentInstId);
  }, [isSuperAdminUser, isDomainBound, institutions, myCurrentInstId]);

  return {
    accessibleInstitutions,
    updateInstitution,
    updateInstitutionConfig,
    switchInstitution,
    createInstitution,
    updateInstitutionStatus,
  };
};
