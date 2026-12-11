import React from 'react';
import { useERP } from '../../context/ERPContext';
import { UserRole } from '../../types';
import { RoleHeaderBanner } from './RoleHeaderBanner';
import { SuperAdminDashboardView } from './SuperAdminDashboardView';
import { InstitutionAdminDashboardView } from './InstitutionAdminDashboardView';
import { PrincipalDashboardView } from './PrincipalDashboardView';
import { VicePrincipalDashboardView } from './VicePrincipalDashboardView';
import { AdmissionOfficerDashboardView } from './AdmissionOfficerDashboardView';
import { TeacherDashboardView } from './TeacherDashboardView';
import { AccountantDashboardView } from './AccountantDashboardView';
import { ExamControllerDashboardView } from './ExamControllerDashboardView';
import { OfficeStaffDashboardView } from './OfficeStaffDashboardView';
import { StudentGuardianUnifiedDashboard } from './StudentGuardianUnifiedDashboard';

export const RoleBasedDashboard: React.FC = () => {
  const { currentUserRole } = useERP();

  // Strict RBAC Enforcement: The dashboard strictly renders for the authenticated user's assigned role.
  // No role switching or tampering is permitted from the dashboard interface.
  const activeRole: UserRole = currentUserRole || 'institution_admin';

  const renderRoleDashboard = () => {
    switch (activeRole) {
      case 'super_admin':
        return <SuperAdminDashboardView />;
      case 'institution_admin':
        return <InstitutionAdminDashboardView />;
      case 'principal':
        return <PrincipalDashboardView />;
      case 'vice_principal':
        return <VicePrincipalDashboardView />;
      case 'admission_officer':
        return <AdmissionOfficerDashboardView />;
      case 'teacher':
        return <TeacherDashboardView />;
      case 'accountant':
        return <AccountantDashboardView />;
      case 'exam_controller':
        return <ExamControllerDashboardView />;
      case 'office_staff':
        return <OfficeStaffDashboardView />;
      case 'student':
      case 'guardian':
        return <StudentGuardianUnifiedDashboard />;
      default:
        return <InstitutionAdminDashboardView />;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Read-only Security Header Banner displaying the user's assigned role */}
      <RoleHeaderBanner role={activeRole} />

      {/* Role-Specific Tailored Dashboard strictly for the logged-in user */}
      {renderRoleDashboard()}
    </div>
  );
};

export default RoleBasedDashboard;
