import React, { useState, useEffect } from 'react';
import { useERP } from '../../context/ERPContext';
import { PaymentGatewayConfig, SMSGatewayConfig } from '../../types';
import { BanglaQRStandeeModal } from '../common/BanglaQRStandeeModal';
import { GatewaysHeaderAndTenantBar } from './gateways-management/GatewaysHeaderAndTenantBar';
import { PaymentGatewayCard } from './gateways-management/PaymentGatewayCard';
import { SMSGatewaysSection } from './gateways-management/SMSGatewaysSection';
import { SandboxCheckoutModal } from './gateways-management/SandboxCheckoutModal';
import { hasInstitutionAdminAuthority } from '../../utils/deletePermissions';

interface GatewaysManagementTabProps {
  externalEditingPayment?: Record<string, Partial<PaymentGatewayConfig>>;
  setExternalEditingPayment?: React.Dispatch<
    React.SetStateAction<Record<string, Partial<PaymentGatewayConfig>>>
  >;
  externalEditingSMS?: Record<string, Partial<SMSGatewayConfig>>;
  setExternalEditingSMS?: React.Dispatch<
    React.SetStateAction<Record<string, Partial<SMSGatewayConfig>>>
  >;
}

export const GatewaysManagementTab: React.FC<GatewaysManagementTabProps> = ({
  externalEditingPayment,
  setExternalEditingPayment,
}) => {
  const {
    updatePaymentGateway,
    dispatchServerSMS,
    tenantMessagingSummary,
    isMessagingQuotaLoading,
    refreshMessagingQuota,
    navigateToSuperAdminTab,
    showToast,
    institution,
    institutions,
    activeInstitutionId,
    switchInstitution,
    getInstitutionPaymentGateways,
    currentUserRole,
    currentUserRoles = [],
    currentUserDetails,
  } = useERP();

  const isSuperAdmin = String(currentUserRole || '').trim().toLowerCase() === 'super_admin';
  const canManageGateways = hasInstitutionAdminAuthority({
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    activeInstitutionId,
  });

  const [activeSection, setActiveSection] = useState<'payment' | 'sms'>('payment');
  const [isStandeeModalOpen, setIsStandeeModalOpen] = useState(false);
  const [selectedInstId, setSelectedInstId] = useState<string>(() => {
    return isSuperAdmin ? (activeInstitutionId || institution.id || 'inst-001') : institution.id;
  });

  useEffect(() => {
    setSelectedInstId(isSuperAdmin ? (activeInstitutionId || institution.id || 'inst-001') : institution.id);
  }, [activeInstitutionId, institution.id, isSuperAdmin]);

  const effectiveInstId = isSuperAdmin ? selectedInstId : institution.id;
  const selectedInstitution = institutions.find((i) => i.id === effectiveInstId) || institution;
  const currentInstGateways = getInstitutionPaymentGateways(effectiveInstId);

  const [localEditingPayment, setLocalEditingPayment] = useState<Record<string, Partial<PaymentGatewayConfig>>>({});
  const editingPayment = externalEditingPayment ?? localEditingPayment;
  const setEditingPayment = setExternalEditingPayment ?? setLocalEditingPayment;
  const [simulatedGateway, setSimulatedGateway] = useState<PaymentGatewayConfig | null>(null);

  const handlePaymentChange = (provider: string, field: keyof PaymentGatewayConfig, value: any) => {
    setEditingPayment((prev) => {
      const nextProvider: Partial<PaymentGatewayConfig> = {
        ...(prev[provider] || {}),
        [field]: value,
      };
      if (field === 'app_key' && typeof value === 'string' && value.trim()) {
        nextProvider.clear_app_key = false;
      }
      if (field === 'app_secret' && typeof value === 'string' && value.trim()) {
        nextProvider.clear_app_secret = false;
      }
      if (field === 'clear_app_key' && value === true) {
        nextProvider.app_key = '';
      }
      if (field === 'clear_app_secret' && value === true) {
        nextProvider.app_secret = '';
      }
      return {
        ...prev,
        [provider]: nextProvider,
      };
    });
  };

  const handleSavePayment = async (provider: string) => {
    if (!canManageGateways) {
      showToast('অননুমোদিত: পেমেন্ট গেটওয়ে কনফিগার করার অনুমতি শুধুমাত্র প্রশাসকের।', 'error');
      return;
    }
    const changes = editingPayment[provider];
    if (changes && Object.keys(changes).length > 0) {
      const ok = await updatePaymentGateway(provider, changes, effectiveInstId);
      if (ok !== false) {
        setEditingPayment((prev) => {
          const next = { ...prev };
          delete next[provider];
          return next;
        });
      }
    } else {
      showToast(`${provider} গেটওয়ে কনফিগারেশন অপরিবর্তিত।`, 'info');
    }
  };

  const enabledPaymentCount = currentInstGateways.filter((g) => g.is_enabled).length;
  const smsRemainingCount = Number(tenantMessagingSummary?.quota?.sms_remaining ?? 0);
  const smsBalanceBadge =
    !tenantMessagingSummary?.sms_configured && smsRemainingCount === 0
      ? 'সেট নেই'
      : `${smsRemainingCount.toLocaleString('en-US')} বাকি`;

  return (
    <div className="space-y-6">
      <GatewaysHeaderAndTenantBar
        activeSection={activeSection}
        onChangeSection={setActiveSection}
        enabledPaymentCount={enabledPaymentCount}
        activeSMSProvider={smsBalanceBadge}
        isSuperAdmin={isSuperAdmin}
        selectedInstitution={selectedInstitution}
        institution={institution}
        institutions={institutions}
        selectedInstId={selectedInstId}
        onSelectInstitution={(instId) => {
          setSelectedInstId(instId);
          switchInstitution(instId);
        }}
        onOpenStandeeModal={() => setIsStandeeModalOpen(true)}
      />

      {!canManageGateways && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 font-semibold">
          নিরাপত্তা নীতি: পেমেন্ট গেটওয়ের সংবেদনশীল তথ্য শুধুমাত্র প্রতিষ্ঠান প্রশাসক বা সুপার অ্যাডমিন পরিবর্তন করতে পারবেন।
        </div>
      )}

      {activeSection === 'payment' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {currentInstGateways.map((gw) => (
              <PaymentGatewayCard
                key={gw.provider}
                gateway={gw}
                draftChanges={editingPayment[gw.provider]}
                selectedInstitution={selectedInstitution}
                canManage={canManageGateways}
                onChange={handlePaymentChange}
                onSave={handleSavePayment}
                onOpenStandee={() => setIsStandeeModalOpen(true)}
                onSimulateCheckout={setSimulatedGateway}
                showToast={showToast}
              />
            ))}
          </div>
        </div>
      )}

      {activeSection === 'sms' && (
        <SMSGatewaysSection
          selectedInstitution={selectedInstitution}
          effectiveInstId={effectiveInstId}
          isSuperAdmin={isSuperAdmin}
          canManage={canManageGateways}
          messagingSummary={tenantMessagingSummary}
          isQuotaLoading={isMessagingQuotaLoading}
          onRefreshQuota={refreshMessagingQuota}
          onDispatchTestSMS={dispatchServerSMS}
          onOpenSuperAdminConsole={isSuperAdmin ? () => navigateToSuperAdminTab('sms') : undefined}
          showToast={showToast}
        />
      )}

      {simulatedGateway && (
        <SandboxCheckoutModal
          gateway={simulatedGateway}
          selectedInstitution={selectedInstitution}
          institution={institution}
          onOpenStandeeModal={() => setIsStandeeModalOpen(true)}
          showToast={showToast}
          onClose={() => setSimulatedGateway(null)}
        />
      )}

      <BanglaQRStandeeModal
        isOpen={isStandeeModalOpen}
        onClose={() => setIsStandeeModalOpen(false)}
        institutionId={effectiveInstId}
      />
    </div>
  );
};
