import React from 'react';
import { useERP } from '../../context/ERPContext';
import { AccessDeniedShield } from '../common/AccessDeniedShield';
import { isUserAuthorizedForView } from '../../utils/examRoleGuards';
import { GatewaysManagementTab } from './GatewaysManagementTab';
import { SettingsProfileTab } from './settings-branding/SettingsProfileTab';
import { SettingsBrandingAssetsTab } from './settings-branding/SettingsBrandingAssetsTab';
import { SettingsPrincipalTab } from './settings-branding/SettingsPrincipalTab';
import { SettingsSessionTab } from './settings-branding/SettingsSessionTab';
import { SettingsAcademicTab } from './settings-branding/SettingsAcademicTab';
import { SettingsThemeTab } from './settings-branding/SettingsThemeTab';
import { SettingsPreviewTab } from './settings-branding/SettingsPreviewTab';
import { SettingsSecurityTab } from './settings-branding/SettingsSecurityTab';
import { SettingsCustomDomainTab } from './settings-branding/SettingsCustomDomainTab';
import { useSettingsBrandingState } from './settings-branding/useSettingsBrandingState';
import { SettingsHeaderAndTabNav, SettingsBottomSaveBar } from './settings-branding/SettingsHeaderAndTabNav';

export const SettingsAndBrandingPortal: React.FC = () => {
  const { currentUserRole, currentUserRoles = [], currentUserDetails } = useERP();
  const s = useSettingsBrandingState();

  if (
    !isUserAuthorizedForView(
      'settings',
      currentUserRole,
      currentUserRoles,
      currentUserDetails
    )
  ) {
    return (
      <AccessDeniedShield
        attemptedView="settings"
        userRole={currentUserRole}
        userRoles={currentUserRoles}
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-12 ">
      <SettingsHeaderAndTabNav
        institution={s.institution}
        logoUrl={s.logoUrl}
        primaryColor={s.primaryColor}
        currentSession={s.currentSession}
        activeTab={s.activeTab}
        setActiveTab={s.setActiveTab}
        isSaving={s.isSaving}
        saveSuccess={s.saveSuccess}
        hasUnsavedChanges={s.hasUnsavedChanges}
        dirtyCount={s.dirtyCount}
        onSave={() => s.handleSave()}
        getPublicLink={s.getPublicLink}
        copyPublicLink={s.copyPublicLink}
        setCurrentView={s.setCurrentView}
      />

      {s.activeTab === 'profile' && (
        <SettingsProfileTab
          institution={s.institution}
          nameBn={s.nameBn}
          setNameBn={s.setNameBn}
          nameEn={s.nameEn}
          setNameEn={s.setNameEn}
          nameAr={s.nameAr}
          setNameAr={s.setNameAr}
          code={s.code}
          setCode={s.setCode}
          eiinOrRegNo={s.eiinOrRegNo}
          setEiinOrRegNo={s.setEiinOrRegNo}
          category={s.category}
          setCategory={s.setCategory}
          type={s.type}
          setType={s.setType}
          establishedYear={s.establishedYear}
          setEstablishedYear={s.setEstablishedYear}
          addressBn={s.addressBn}
          setAddressBn={s.setAddressBn}
          addressEn={s.addressEn}
          setAddressEn={s.setAddressEn}
          phone={s.phone}
          setPhone={s.setPhone}
          email={s.email}
          setEmail={s.setEmail}
          website={s.website}
          setWebsite={s.setWebsite}
          footerText={s.footerText}
          setFooterText={s.setFooterText}
          validationErrors={s.validationErrors}
        />
      )}

      {s.activeTab === 'logo' && (
        <SettingsBrandingAssetsTab
          nameBn={s.nameBn}
          primaryColor={s.primaryColor}
          logoUrl={s.logoUrl}
          setLogoUrl={s.setLogoUrl}
          sealUrl={s.sealUrl}
          setSealUrl={s.setSealUrl}
          signatureUrl={s.signatureUrl}
          setSignatureUrl={s.setSignatureUrl}
          uploadingAsset={s.uploadingAsset}
          assetMetaInfo={s.assetMetaInfo}
          formatDataUrlKb={s.formatDataUrlKb}
          handleFileUpload={s.handleFileUpload}
          handleClearAsset={s.handleClearAsset}
        />
      )}

      {s.activeTab === 'principal' && (
        <SettingsPrincipalTab
          institution={s.institution}
          principalTeacherId={s.principalTeacherId}
          principalName={s.principalName}
          setPrincipalName={s.setPrincipalName}
          principalDesignation={s.principalDesignation}
          setPrincipalDesignation={s.setPrincipalDesignation}
          principalPhoto={s.principalPhoto}
          setPrincipalPhoto={s.setPrincipalPhoto}
          principalSpeech={s.principalSpeech}
          setPrincipalSpeech={s.setPrincipalSpeech}
          teachers={s.teachers}
          linkedPrincipalTeacher={s.linkedPrincipalTeacher}
          appPrincipalTeacher={s.appPrincipalTeacher}
          canManagePrincipalRole={s.canManagePrincipalRole}
          isCreatingPrincipalProfile={s.isCreatingPrincipalProfile}
          onSelectPrincipalTeacher={s.handleSelectPrincipalTeacher}
          onUseExistingAppPrincipal={s.handleUseExistingAppPrincipal}
          onCreateAndLinkPrincipalProfile={s.handleCreateAndLinkPrincipalProfile}
          uploadingAsset={s.uploadingAsset}
          assetMetaInfo={s.assetMetaInfo}
          formatDataUrlKb={s.formatDataUrlKb}
          handleFileUpload={s.handleFileUpload}
          handleClearAsset={s.handleClearAsset}
          validationErrors={s.validationErrors}
        />
      )}

      {s.activeTab === 'session' && (
        <SettingsSessionTab
          currentSession={s.currentSession}
          setCurrentSession={s.setCurrentSession}
          hijriSession={s.hijriSession}
          setHijriSession={s.setHijriSession}
          showToast={s.showToast}
          validationErrors={s.validationErrors}
        />
      )}

      {s.activeTab === 'academic' && (
        <SettingsAcademicTab
          semesterMode={s.semesterMode}
          setSemesterMode={s.setSemesterMode}
          currentSession={s.currentSession}
          onSemesterSynced={() => s.markFieldsClean(['semester_mode', 'current_session'])}
        />
      )}

      {s.activeTab === 'theme' && (
        <SettingsThemeTab
          institution={s.institution}
          isMadrasa={s.isMadrasa}
          nameBn={s.nameBn}
          nameEn={s.nameEn}
          addressBn={s.addressBn}
          phone={s.phone}
          website={s.website}
          logoUrl={s.logoUrl}
          signatureUrl={s.signatureUrl}
          currentSession={s.currentSession}
          primaryColor={s.primaryColor}
          setPrimaryColor={s.setPrimaryColor}
          secondaryColor={s.secondaryColor}
          setSecondaryColor={s.setSecondaryColor}
          accentColor={s.accentColor}
          setAccentColor={s.setAccentColor}
          brandTypography={s.brandTypography}
          setBrandTypography={s.setBrandTypography}
          idCardTemplate={s.idCardTemplate}
          setIdCardTemplate={s.setIdCardTemplate}
          teacherIdCardTemplate={s.teacherIdCardTemplate}
          setTeacherIdCardTemplate={s.setTeacherIdCardTemplate}
          staffIdCardTemplate={s.staffIdCardTemplate}
          setStaffIdCardTemplate={s.setStaffIdCardTemplate}
          idCardUseBrandColors={s.idCardUseBrandColors}
          setIdCardUseBrandColors={s.setIdCardUseBrandColors}
          handleApplyPresetTheme={s.handleApplyPresetTheme}
        />
      )}

      {s.activeTab === 'gateways' && (
        <GatewaysManagementTab
          externalEditingPayment={s.editingPaymentDrafts}
          setExternalEditingPayment={s.setEditingPaymentDrafts}
          externalEditingSMS={s.editingSMSDrafts}
          setExternalEditingSMS={s.setEditingSMSDrafts}
        />
      )}

      {s.activeTab === 'preview' && (
        <SettingsPreviewTab
          institution={s.institution}
          isMadrasa={s.isMadrasa}
          nameBn={s.nameBn}
          nameEn={s.nameEn}
          code={s.code}
          category={s.category}
          type={s.type}
          addressBn={s.addressBn}
          phone={s.phone}
          email={s.email}
          website={s.website}
          logoUrl={s.logoUrl}
          sealUrl={s.sealUrl}
          signatureUrl={s.signatureUrl}
          principalName={s.principalName}
          principalDesignation={s.principalDesignation}
          principalPhoto={s.principalPhoto}
          principalSpeech={s.principalSpeech}
          currentSession={s.currentSession}
          semesterMode={s.semesterMode}
          primaryColor={s.primaryColor}
          secondaryColor={s.secondaryColor}
          accentColor={s.accentColor}
          idCardTemplate={s.idCardTemplate}
          teacherIdCardTemplate={s.teacherIdCardTemplate}
          staffIdCardTemplate={s.staffIdCardTemplate}
          idCardUseBrandColors={s.idCardUseBrandColors}
        />
      )}

      {s.activeTab === 'security' && <SettingsSecurityTab isMadrasa={s.isMadrasa} />}

      {s.activeTab === 'domain' && <SettingsCustomDomainTab />}

      {s.activeTab !== 'domain' && s.activeTab !== 'security' && s.activeTab !== 'preview' && (
        <SettingsBottomSaveBar
          primaryColor={s.primaryColor}
          isSaving={s.isSaving}
          saveSuccess={s.saveSuccess}
          hasUnsavedChanges={s.hasUnsavedChanges}
          dirtyCount={s.dirtyCount}
          onPreview={() => s.setActiveTab('preview')}
          onSave={() => s.handleSave()}
        />
      )}
    </div>
  );
};
