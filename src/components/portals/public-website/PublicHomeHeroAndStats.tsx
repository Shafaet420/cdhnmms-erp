import React from 'react';
import { HeroSlideItem, LayoutTheme, PublicWebsiteTab } from './types';
import { PublicHomeHeroBanner } from './home-hero/PublicHomeHeroBanner';
import { PublicHomeStatsStrip } from './home-hero/PublicHomeStatsStrip';

interface PublicHomeHeroAndStatsProps {
  institution: any;
  websiteConfig: any;
  publicStats?: any;
  isMadrasa: boolean;
  activeLayoutTheme: LayoutTheme;
  activeSlides: HeroSlideItem[];
  notices: any[];
  students: any[];
  activeTeachers: any[];
  instDepartments: any[];
  instClasses: any[];
  totalSeats: number;
  exams: any[];
  examMarks: any[];
  subjects?: any[];
  setActiveTab: (tab: PublicWebsiteTab) => void;
  setSelectedPublicNotice: (notice: any) => void;
  onOpenVerifyModal: () => void;
}

export const PublicHomeHeroAndStats: React.FC<PublicHomeHeroAndStatsProps> = ({
  institution,
  websiteConfig,
  publicStats,
  isMadrasa,
  activeLayoutTheme,
  activeSlides,
  notices,
  students,
  activeTeachers,
  instDepartments,
  instClasses,
  totalSeats,
  exams,
  examMarks,
  subjects,
  setActiveTab,
  setSelectedPublicNotice,
  onOpenVerifyModal,
}) => {
  return (
    <>
      <PublicHomeHeroBanner
        institution={institution}
        websiteConfig={websiteConfig}
        isMadrasa={isMadrasa}
        activeLayoutTheme={activeLayoutTheme}
        activeSlides={activeSlides}
        setActiveTab={setActiveTab}
      />

      <PublicHomeStatsStrip
        institution={institution}
        publicStats={publicStats}
        isMadrasa={isMadrasa}
        activeLayoutTheme={activeLayoutTheme}
        notices={notices}
        students={students}
        activeTeachers={activeTeachers}
        instDepartments={instDepartments}
        instClasses={instClasses}
        totalSeats={totalSeats}
        exams={exams}
        examMarks={examMarks}
        subjects={subjects}
        setActiveTab={setActiveTab}
        setSelectedPublicNotice={setSelectedPublicNotice}
        onOpenVerifyModal={onOpenVerifyModal}
      />
    </>
  );
};
