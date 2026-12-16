import React from 'react';
import { QRScannerVerifyModal } from '../common/QRScannerVerifyModal';
import { PublicHeaderNav } from './public-website/PublicHeaderNav';
import { PublicWebsiteMainContent } from './public-website/PublicWebsiteMainContent';
import { PublicFooter } from './public-website/PublicFooter';
import { PublicAuthModals } from './public-website/PublicAuthModals';
import { PublicContentModals } from './public-website/PublicContentModals';
import { PublicMediaModals } from './public-website/PublicMediaModals';
import { usePublicWebsiteState } from './public-website/usePublicWebsiteState';

export const PublicWebsiteView: React.FC = () => {
  const state = usePublicWebsiteState();

  if (!state.institution?.id) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans">
        <div className="h-9 bg-emerald-900/90 animate-pulse" />
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-3 px-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
              <div className="space-y-2">
                <div className="w-48 h-4 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                <div className="w-32 h-3 rounded bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
              </div>
            </div>
            <div className="w-28 h-9 rounded-xl bg-emerald-700/30 animate-pulse" />
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
          <div className="h-80 sm:h-96 rounded-3xl bg-slate-200 dark:bg-slate-900 animate-pulse" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-24 rounded-2xl bg-slate-200/80 dark:bg-slate-900 animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans overflow-x-hidden">
      <PublicHeaderNav
        institution={state.institution}
        institutions={state.institutions}
        isSuperAdmin={state.isSuperAdmin}
        brandColor={state.brandColor}
        activeTab={state.activeTab}
        setActiveTab={state.setActiveTab}
        currentLanguage={state.currentLanguage}
        setLanguage={state.setLanguage}
        currentUserDetails={state.currentUserDetails}
        currentUserRole={state.currentUserRole}
        currentUserRoles={state.currentUserRoles}
        setCurrentView={state.setCurrentView}
        switchInstitution={state.switchInstitution}
        copyPublicLink={state.copyPublicLink}
        onOpenLoginModal={() => state.setShowLoginModal(true)}
        onOpenVerifyModal={() => state.setShowVerifyModal(true)}
      />

      {/* Main Content Area */}
      <PublicWebsiteMainContent
        activeTab={state.activeTab}
        setActiveTab={state.setActiveTab}
        institution={state.institution}
        websiteConfig={state.websiteConfig}
        publicStats={state.publicStats}
        isMadrasa={state.isMadrasa}
        activeLayoutTheme={state.activeLayoutTheme}
        activeSlides={state.activeSlides}
        notices={state.notices}
        students={state.students}
        classes={state.classes}
        subjects={state.subjects}
        activeTeachers={state.activeTeachers}
        instDepartments={state.instDepartments}
        instClasses={state.instClasses}
        instSubjects={state.instSubjects}
        instRoutines={state.instRoutines}
        totalSeats={state.totalSeats}
        exams={state.exams}
        examMarks={state.examMarks}
        resultSummaries={state.resultSummaries}
        newsEvents={state.newsEvents}
        galleryAlbums={state.galleryAlbums}
        videoGallery={state.videoGallery}
        studentPerformances={state.studentPerformances}
        downloads={state.downloads}
        admissions={state.admissions}
        brandColor={state.brandColor}
        applyForm={state.applyForm}
        setApplyForm={state.setApplyForm}
        createEmptyApplyForm={state.createEmptyApplyForm}
        submitAdmission={state.submitAdmission}
        issueDocument={state.issueDocument}
        addPortalNotification={state.addPortalNotification}
        showToast={state.showToast}
        trackingQuery={state.trackingQuery}
        setTrackingQuery={state.setTrackingQuery}
        trackingMobile={state.trackingMobile}
        setTrackingMobile={state.setTrackingMobile}
        academicSubTab={state.academicSubTab}
        setAcademicSubTab={state.setAcademicSubTab}
        selectedAcademicDept={state.selectedAcademicDept}
        setSelectedAcademicDept={state.setSelectedAcademicDept}
        teacherSearchQuery={state.teacherSearchQuery}
        setTeacherSearchQuery={state.setTeacherSearchQuery}
        selectedTeacherDept={state.selectedTeacherDept}
        setSelectedTeacherDept={state.setSelectedTeacherDept}
        setSelectedPublicNotice={state.setSelectedPublicNotice}
        setSelectedTeacherModal={state.setSelectedTeacherModal}
        setSelectedEventModal={state.setSelectedEventModal}
        setSelectedVideoModal={state.setSelectedVideoModal}
        setSelectedPerformanceModal={state.setSelectedPerformanceModal}
        setSubmittedAdmissionApp={state.setSubmittedAdmissionApp}
        setShowAdmissionDocModal={state.setShowAdmissionDocModal}
        onOpenVerifyModal={() => state.setShowVerifyModal(true)}
        onOpenAlbumLightbox={state.handleOpenAlbumLightbox}
      />

      <PublicFooter
        institution={state.institution}
        websiteConfig={state.websiteConfig}
        isMadrasa={state.isMadrasa}
        activeTeachers={state.activeTeachers}
        setActiveTab={state.setActiveTab}
        onOpenVerifyModal={() => state.setShowVerifyModal(true)}
        onOpenLoginModal={() => state.setShowLoginModal(true)}
      />

      <PublicAuthModals
        institution={state.institution}
        students={state.students}
        teachers={state.teachers}
        staffList={state.staffList}
        showLoginModal={state.showLoginModal}
        setShowLoginModal={state.setShowLoginModal}
        showForgotPasswordModal={state.showForgotPasswordModal}
        setShowForgotPasswordModal={state.setShowForgotPasswordModal}
        login={state.login}
        addPortalNotification={state.addPortalNotification}
        showToast={state.showToast}
      />

      <PublicContentModals
        institution={state.institution}
        classes={state.classes}
        instClasses={state.instClasses}
        instDepartments={state.instDepartments}
        selectedPublicNotice={state.selectedPublicNotice}
        setSelectedPublicNotice={state.setSelectedPublicNotice}
        showAdmissionDocModal={state.showAdmissionDocModal}
        setShowAdmissionDocModal={state.setShowAdmissionDocModal}
        submittedAdmissionApp={state.submittedAdmissionApp}
        selectedEventModal={state.selectedEventModal}
        setSelectedEventModal={state.setSelectedEventModal}
        selectedTeacherModal={state.selectedTeacherModal}
        setSelectedTeacherModal={state.setSelectedTeacherModal}
        showToast={state.showToast}
      />

      <PublicMediaModals
        isMadrasa={state.isMadrasa}
        selectedVideoModal={state.selectedVideoModal}
        setSelectedVideoModal={state.setSelectedVideoModal}
        activeAlbum={state.activeAlbum}
        lightboxImages={state.lightboxImages}
        lightboxIndex={state.lightboxIndex}
        setLightboxIndex={state.setLightboxIndex}
        selectedPerformanceModal={state.selectedPerformanceModal}
        setSelectedPerformanceModal={state.setSelectedPerformanceModal}
        studentPerformances={state.studentPerformances}
        likeStudentPerformance={state.likeStudentPerformance}
        showToast={state.showToast}
      />

      {/* QR Scanner & Document Verifier Modal */}
      <QRScannerVerifyModal isOpen={state.showVerifyModal} onClose={() => state.setShowVerifyModal(false)} />
    </div>
  );
};

export default PublicWebsiteView;
