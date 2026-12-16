import React from 'react';
import { useERP } from '../../context/ERPContext';
import { UserRole } from '../../types';
import { AccessDeniedShield } from '../common/AccessDeniedShield';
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
  const { currentUserRole, currentUserRoles = [], currentUserDetails } = useERP();

  // Strict RBAC Enforcement: Never fall back to an admin dashboard for guest/unauthenticated/unknown roles.
  const activeRole = currentUserRole as UserRole | 'guest' | undefined;

  if (!currentUserDetails || !activeRole || activeRole === 'guest') {
    return (
      <AccessDeniedShield
        attemptedView="dashboard"
        userRole={activeRole || 'guest'}
        userRoles={currentUserRoles}
      />
    );
  }

  const renderRoleDashboard = () => {
    switch (activeRole) {
      case 'super_admin':
        return <SuperAdminDashboardView />;
      case 'institution_admin':
      case 'madrasa_admin':
      case 'nurani_admin':
      case 'hifz_admin':
      case 'school_admin':
      case 'cadet_admin':
      case 'coaching_admin':
      case 'branch_admin':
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
      case 'librarian':
      case 'hostel_super':
        return <OfficeStaffDashboardView />;
      case 'student':
      case 'guardian':
        return <StudentGuardianUnifiedDashboard />;
      default:
        return (
          <AccessDeniedShield
            attemptedView="dashboard"
            userRole={activeRole}
            userRoles={currentUserRoles}
          />
        );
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
