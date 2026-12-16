import React from 'react';
import { AcademicSubTab, PublicWebsiteTab } from './types';
import { PublicHomeProgramsAndEvents } from './PublicHomeProgramsAndEvents';
import { PublicHomeGalleryTeachersNotices } from './PublicHomeGalleryTeachersNotices';

interface PublicHomeShowcaseSectionsProps {
  institution: any;
  websiteConfig: any;
  isMadrasa: boolean;
  instDepartments: any[];
  instClasses: any[];
  newsEvents: any[];
  galleryAlbums: any[];
  activeTeachers: any[];
  notices: any[];
  setActiveTab: (tab: PublicWebsiteTab) => void;
  setSelectedAcademicDept: (deptId: string) => void;
  setAcademicSubTab: (tab: AcademicSubTab) => void;
  setSelectedEventModal: (item: any) => void;
  onOpenAlbumLightbox: (album: any, images: string[], index: number) => void;
  setSelectedTeacherModal: (teacher: any) => void;
  setSelectedPublicNotice: (notice: any) => void;
}

export const PublicHomeShowcaseSections: React.FC<PublicHomeShowcaseSectionsProps> = ({
  institution,
  websiteConfig,
  isMadrasa,
  instDepartments,
  instClasses,
  newsEvents,
  galleryAlbums,
  activeTeachers,
  notices,
  setActiveTab,
  setSelectedAcademicDept,
  setAcademicSubTab,
  setSelectedEventModal,
  onOpenAlbumLightbox,
  setSelectedTeacherModal,
  setSelectedPublicNotice,
}) => {
  return (
    <>
      <PublicHomeProgramsAndEvents
        institution={institution}
        websiteConfig={websiteConfig}
        isMadrasa={isMadrasa}
        activeTeachers={activeTeachers}
        instDepartments={instDepartments}
        instClasses={instClasses}
        newsEvents={newsEvents}
        setActiveTab={setActiveTab}
        setSelectedAcademicDept={setSelectedAcademicDept}
        setAcademicSubTab={setAcademicSubTab}
        setSelectedEventModal={setSelectedEventModal}
      />

      <PublicHomeGalleryTeachersNotices
        institution={institution}
        isMadrasa={isMadrasa}
        galleryAlbums={galleryAlbums}
        activeTeachers={activeTeachers}
        notices={notices}
        setActiveTab={setActiveTab}
        onOpenAlbumLightbox={onOpenAlbumLightbox}
        setSelectedTeacherModal={setSelectedTeacherModal}
        setSelectedPublicNotice={setSelectedPublicNotice}
      />
    </>
  );
};
