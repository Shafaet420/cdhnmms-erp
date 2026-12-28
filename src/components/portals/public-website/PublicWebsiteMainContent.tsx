import React from 'react';
import { AdmissionTrackingView } from '../../common/AdmissionTrackingView';
import {
  AcademicSubTab,
  ApplyFormState,
  HeroSlideItem,
  LayoutTheme,
  PublicWebsiteTab,
} from './types';
import { PublicHomeHeroAndStats } from './PublicHomeHeroAndStats';
import { PublicHomeShowcaseSections } from './PublicHomeShowcaseSections';
import { PublicApplyTab } from './PublicApplyTab';
import { PublicAcademicTab } from './PublicAcademicTab';
import { PublicTeachersTab } from './PublicTeachersTab';
import { PublicEventsTab } from './PublicEventsTab';
import { PublicGalleryTab } from './PublicGalleryTab';
import { PublicResultsTab } from './PublicResultsTab';
import { PublicDownloadsTab } from './PublicDownloadsTab';
import { PublicNoticesTab } from './PublicNoticesTab';
import { PublicContactTab } from './PublicContactTab';
import { CMSVideoItem } from '../../../types';

interface PublicWebsiteMainContentProps {
  activeTab: PublicWebsiteTab;
  setActiveTab: React.Dispatch<React.SetStateAction<PublicWebsiteTab>>;
  institution: any;
  websiteConfig: any;
  publicStats?: any;
  isMadrasa: boolean;
  activeLayoutTheme: LayoutTheme;
  activeSlides: HeroSlideItem[];
  notices: any[];
  students: any[];
  classes: any[];
  subjects: any[];
  activeTeachers: any[];
  instDepartments: any[];
  instClasses: any[];
  instSubjects: any[];
  instRoutines: any[];
  totalSeats: number;
  exams: any[];
  examMarks: any[];
  resultSummaries: any[];
  newsEvents: any[];
  galleryAlbums: any[];
  videoGallery: CMSVideoItem[];
  studentPerformances: any[];
  downloads: any[];
  admissions: any[];
  brandColor: string;
  applyForm: ApplyFormState;
  setApplyForm: React.Dispatch<React.SetStateAction<ApplyFormState>>;
  createEmptyApplyForm: (defaultClassId?: string, defaultSession?: string) => ApplyFormState;
  submitAdmission: any;
  issueDocument: any;
  addPortalNotification: any;
  showToast: (msg: string, type?: any) => void;
  trackingQuery: string;
  setTrackingQuery: React.Dispatch<React.SetStateAction<string>>;
  trackingMobile: string;
  setTrackingMobile: React.Dispatch<React.SetStateAction<string>>;
  academicSubTab: AcademicSubTab;
  setAcademicSubTab: React.Dispatch<React.SetStateAction<AcademicSubTab>>;
  selectedAcademicDept: string;
  setSelectedAcademicDept: React.Dispatch<React.SetStateAction<string>>;
  teacherSearchQuery: string;
  setTeacherSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  selectedTeacherDept: string;
  setSelectedTeacherDept: React.Dispatch<React.SetStateAction<string>>;
  setSelectedPublicNotice: (notice: any) => void;
  setSelectedTeacherModal: (teacher: any) => void;
  setSelectedEventModal: (event: any) => void;
  setSelectedVideoModal: (video: CMSVideoItem | null) => void;
  setSelectedPerformanceModal: (perf: any) => void;
  setSubmittedAdmissionApp: (app: any) => void;
  setShowAdmissionDocModal: (show: boolean) => void;
  onOpenVerifyModal: () => void;
  onOpenAlbumLightbox: (album: any, images: string[], index: number) => void;
}

export const PublicWebsiteMainContent: React.FC<PublicWebsiteMainContentProps> = ({
  activeTab,
  setActiveTab,
  institution,
  websiteConfig,
  publicStats,
  isMadrasa,
  activeLayoutTheme,
  activeSlides,
  notices,
  students,
  classes,
  subjects,
  activeTeachers,
  instDepartments,
  instClasses,
  instSubjects,
  instRoutines,
  totalSeats,
  exams,
  examMarks,
  resultSummaries,
  newsEvents,
  galleryAlbums,
  videoGallery,
  studentPerformances,
  downloads,
  admissions,
  brandColor,
  applyForm,
  setApplyForm,
  createEmptyApplyForm,
  submitAdmission,
  issueDocument,
  addPortalNotification,
  showToast,
  trackingQuery,
  setTrackingQuery,
  trackingMobile,
  setTrackingMobile,
  academicSubTab,
  setAcademicSubTab,
  selectedAcademicDept,
  setSelectedAcademicDept,
  teacherSearchQuery,
  setTeacherSearchQuery,
  selectedTeacherDept,
  setSelectedTeacherDept,
  setSelectedPublicNotice,
  setSelectedTeacherModal,
  setSelectedEventModal,
  setSelectedVideoModal,
  setSelectedPerformanceModal,
  setSubmittedAdmissionApp,
  setShowAdmissionDocModal,
  onOpenVerifyModal,
  onOpenAlbumLightbox,
}) => {
  return (
    <>
      {activeTab === 'home' && (
        <main className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-10 font-bangla">
          <PublicHomeHeroAndStats
            institution={institution}
            websiteConfig={websiteConfig}
            publicStats={publicStats}
            isMadrasa={isMadrasa}
            activeLayoutTheme={activeLayoutTheme}
            activeSlides={activeSlides}
            notices={notices}
            students={students}
            activeTeachers={activeTeachers}
            instDepartments={instDepartments}
            instClasses={instClasses}
            totalSeats={totalSeats}
            exams={exams}
            examMarks={examMarks}
            subjects={instSubjects?.length ? instSubjects : subjects}
            setActiveTab={setActiveTab}
            setSelectedPublicNotice={setSelectedPublicNotice}
            onOpenVerifyModal={onOpenVerifyModal}
          />
          <PublicHomeShowcaseSections
            institution={institution}
            websiteConfig={websiteConfig}
            isMadrasa={isMadrasa}
            instDepartments={instDepartments}
            instClasses={instClasses}
            newsEvents={newsEvents}
            galleryAlbums={galleryAlbums}
            activeTeachers={activeTeachers}
            notices={notices}
            setActiveTab={setActiveTab}
            setSelectedAcademicDept={setSelectedAcademicDept}
            setAcademicSubTab={setAcademicSubTab}
            setSelectedEventModal={setSelectedEventModal}
            onOpenAlbumLightbox={onOpenAlbumLightbox}
            setSelectedTeacherModal={setSelectedTeacherModal}
            setSelectedPublicNotice={setSelectedPublicNotice}
          />
        </main>
      )}

      {activeTab === 'apply' && (
        <PublicApplyTab
          institution={institution}
          websiteConfig={websiteConfig}
          instDepartments={instDepartments}
          instClasses={instClasses}
          admissions={admissions}
          applyForm={applyForm}
          setApplyForm={setApplyForm}
          submitAdmission={submitAdmission}
          issueDocument={issueDocument}
          showToast={showToast}
          setActiveTab={setActiveTab}
          setTrackingQuery={setTrackingQuery}
          setTrackingMobile={setTrackingMobile}
          onApplicationSubmitted={(app) => {
            setSubmittedAdmissionApp(app);
            setShowAdmissionDocModal(true);
          }}
          onOpenAdmissionDocModal={() => setShowAdmissionDocModal(true)}
          onResetSubmittedApp={() => {
            setSubmittedAdmissionApp(null);
            setApplyForm(
              createEmptyApplyForm(
                '',
                institution?.current_session || String(new Date().getFullYear())
              )
            );
          }}
        />
      )}

      {activeTab === 'tracking' && (
        <main className="max-w-4xl mx-auto px-4 py-8 space-y-6">
          <AdmissionTrackingView
            initialQuery={trackingQuery}
            initialMobile={trackingMobile}
            onNavigateToApply={() => setActiveTab('apply')}
          />
        </main>
      )}

      {activeTab === 'academic' && (
        <PublicAcademicTab
          institution={institution}
          instDepartments={instDepartments}
          instClasses={instClasses}
          instSubjects={instSubjects}
          instRoutines={instRoutines}
          totalSeats={totalSeats}
          activeTeachers={activeTeachers}
          academicSubTab={academicSubTab}
          setAcademicSubTab={setAcademicSubTab}
          selectedAcademicDept={selectedAcademicDept}
          setSelectedAcademicDept={setSelectedAcademicDept}
          teacherSearchQuery={teacherSearchQuery}
          setTeacherSearchQuery={setTeacherSearchQuery}
          selectedTeacherDept={selectedTeacherDept}
          setSelectedTeacherDept={setSelectedTeacherDept}
          setSelectedTeacherModal={setSelectedTeacherModal}
          setApplyForm={setApplyForm}
          setActiveTab={setActiveTab}
        />
      )}

      {activeTab === 'teachers' && (
        <PublicTeachersTab
          institution={institution}
          isMadrasa={isMadrasa}
          instDepartments={instDepartments}
          instClasses={instClasses}
          activeTeachers={activeTeachers}
          teacherSearchQuery={teacherSearchQuery}
          setTeacherSearchQuery={setTeacherSearchQuery}
          selectedTeacherDept={selectedTeacherDept}
          setSelectedTeacherDept={setSelectedTeacherDept}
          setSelectedTeacherModal={setSelectedTeacherModal}
        />
      )}

      {activeTab === 'events' && (
        <PublicEventsTab
          institution={institution}
          isMadrasa={isMadrasa}
          newsEvents={newsEvents}
          setSelectedEventModal={setSelectedEventModal}
        />
      )}

      {activeTab === 'gallery' && (
        <PublicGalleryTab
          institution={institution}
          isMadrasa={isMadrasa}
          galleryAlbums={galleryAlbums}
          videoGallery={videoGallery}
          studentPerformances={studentPerformances}
          onOpenAlbumLightbox={onOpenAlbumLightbox}
          setSelectedVideoModal={setSelectedVideoModal}
          setSelectedPerformanceModal={setSelectedPerformanceModal}
        />
      )}

      {activeTab === 'results' && (
        <PublicResultsTab
          institution={institution}
          isMadrasa={isMadrasa}
          students={students}
          classes={classes}
          instClasses={instClasses}
          instDepartments={instDepartments}
          subjects={subjects}
          exams={exams}
          examMarks={examMarks}
          resultSummaries={resultSummaries}
          activeTeachers={activeTeachers}
          showToast={showToast}
        />
      )}

      {activeTab === 'downloads' && (
        <PublicDownloadsTab
          institution={institution}
          downloads={downloads}
          instClasses={instClasses}
          brandColor={brandColor}
          showToast={showToast}
        />
      )}

      {activeTab === 'notices' && (
        <PublicNoticesTab
          institution={institution}
          notices={notices}
          setSelectedPublicNotice={setSelectedPublicNotice}
          showToast={showToast}
        />
      )}

      {activeTab === 'contact' && (
        <PublicContactTab
          institution={institution}
          websiteConfig={websiteConfig}
          isMadrasa={isMadrasa}
          instClasses={instClasses}
          addPortalNotification={addPortalNotification}
          showToast={showToast}
        />
      )}
    </>
  );
};
