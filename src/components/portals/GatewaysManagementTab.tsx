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
  externalEditingSMS,
  setExternalEditingSMS,
}) => {
  const {
    smsGateways,
    updatePaymentGateway,
    updateSMSGateway,
    setActiveSMSGateway,
    testSMSGatewayConnection,
    sendSMSNotification,
    showToast,
    institution,
    institutions,
    activeInstitutionId,
    switchInstitution,
    getInstitutionPaymentGateways,
    getInstitutionSmsGateways,
    currentUserRole,
    currentUserRoles = [],
    currentUserDetails,
  } = useERP();

  const isSuperAdmin = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
  const canManageGateways = hasInstitutionAdminAuthority({
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    activeInstitutionId,
  });

  const [activeSection, setActiveSection] = useState<'payment' | 'sms'>('payment');
  const [testingProvider, setTestingProvider] = useState<string | null>(null);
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
  const currentInstSmsGateways = getInstitutionSmsGateways ? getInstitutionSmsGateways(effectiveInstId) : smsGateways;

  const [localEditingPayment, setLocalEditingPayment] = useState<Record<string, Partial<PaymentGatewayConfig>>>({});
  const [localEditingSMS, setLocalEditingSMS] = useState<Record<string, Partial<SMSGatewayConfig>>>({});
  const editingPayment = externalEditingPayment ?? localEditingPayment;
  const setEditingPayment = setExternalEditingPayment ?? setLocalEditingPayment;
  const editingSMS = externalEditingSMS ?? localEditingSMS;
  const setEditingSMS = setExternalEditingSMS ?? setLocalEditingSMS;
  const [simulatedGateway, setSimulatedGateway] = useState<PaymentGatewayConfig | null>(null);

  const handlePaymentChange = (provider: string, field: keyof PaymentGatewayConfig, value: any) => {
    setEditingPayment((prev) => ({
      ...prev,
      [provider]: {
        ...(prev[provider] || {}),
        [field]: value,
      },
    }));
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

  const handleSMSChange = (provider: string, field: keyof SMSGatewayConfig, value: any) => {
    setEditingSMS((prev) => ({
      ...prev,
      [provider]: {
        ...(prev[provider] || {}),
        [field]: value,
      },
    }));
  };

  const handleSaveSMS = async (provider: string) => {
    if (!canManageGateways) {
      showToast('অননুমোদিত: এসএমএস গেটওয়ে কনফিগার করার অনুমতি শুধুমাত্র প্রশাসকের।', 'error');
      return;
    }
    const changes = editingSMS[provider];
    if (changes && Object.keys(changes).length > 0) {
      const ok = await updateSMSGateway(provider, changes, effectiveInstId);
      if (ok !== false) {
        setEditingSMS((prev) => {
          const next = { ...prev };
          delete next[provider];
          return next;
        });
      }
    } else {
      showToast(`${provider} গেটওয়ে কনফিগারেশন অপরিবর্তিত।`, 'info');
    }
  };

  const handleTestSMSConnection = async (provider: string) => {
    setTestingProvider(provider);
    await testSMSGatewayConnection(provider, effectiveInstId);
    setTestingProvider(null);
  };

  const activeSMSGateway: SMSGatewayConfig =
    currentInstSmsGateways.find((g) => g.is_active_default) ||
    currentInstSmsGateways[0] || {
      provider: 'Greenweb',
      title_bn: 'গ্রিনওয়েব এসএমএস গেটওয়ে',
      api_key: '',
      sender_id: '',
      api_endpoint: '',
      balance: 0,
      currency: 'BDT',
      status: 'active',
      is_enabled: true,
      is_active_default: true,
    };
  const enabledPaymentCount = currentInstGateways.filter((g) => g.is_enabled).length;

  return (
    <div className="space-y-6">
      <GatewaysHeaderAndTenantBar
        activeSection={activeSection}
        onChangeSection={setActiveSection}
        enabledPaymentCount={enabledPaymentCount}
        activeSMSProvider={activeSMSGateway?.provider || 'SMS'}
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
          নিরাপত্তা নীতি: পেমেন্ট ও এসএমএস গেটওয়ের সংবেদনশীল তথ্য শুধুমাত্র প্রতিষ্ঠান প্রশাসক বা সুপার অ্যাডমিন পরিবর্তন করতে পারবেন।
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
          smsGateways={currentInstSmsGateways}
          editingSMS={editingSMS}
          activeSMSGateway={activeSMSGateway}
          selectedInstitution={selectedInstitution}
          effectiveInstId={effectiveInstId}
          testingProvider={testingProvider}
          onSMSChange={handleSMSChange}
          onSaveSMS={handleSaveSMS}
          onSetDefaultSMS={setActiveSMSGateway}
          onTestSMSConnection={handleTestSMSConnection}
          onSendSMSNotification={sendSMSNotification}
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
