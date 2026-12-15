import React, { useRef, useState } from 'react';
import { DailyDiaryTab } from './DailyDiaryTab';
import { StudentPerformancePortal } from './StudentPerformancePortal';
import { TeacherGuardianChatHub } from '../common/TeacherGuardianChatHub';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { EmployeeAvatar } from '../common/EmployeeAvatar';
import { compressImageToDataUrl, isImageFile } from '../../utils/fileCompression';
import { TeacherIdAndProfileTab } from './teacher-portal/TeacherIdAndProfileTab';
import { TeacherRoutineTab } from './teacher-portal/TeacherRoutineTab';
import { TeacherAttendanceTab } from './teacher-portal/TeacherAttendanceTab';
import { TeacherDocumentsTab } from './teacher-portal/TeacherDocumentsTab';
import { TeacherPayrollTab } from './teacher-portal/TeacherPayrollTab';
import { TeacherNoticesTab } from './teacher-portal/TeacherNoticesTab';
import { TeacherDocumentPreviewModal } from './teacher-portal/TeacherDocumentPreviewModal';
import { useTeacherPortalState } from './teacher-portal/useTeacherPortalState';
import {
  User,
  Camera,
  Loader2,
  CalendarCheck2,
  FileCheck2,
  Award,
  BookOpen,
  Briefcase,
  Phone,
  Mail,
  Clock,
  Bell,
  DollarSign,
  MessageSquare,
  CreditCard,
  ArrowLeft,
  ShieldAlert,
  Users,
} from 'lucide-react';

export const TeacherPortal: React.FC = () => {
  const {
    institution,
    isMadrasa,
    showToast,
    issueDocument,
    setCurrentView,
    isAdminViewer,
    authorizedTeachers,
    teacher,
    selectedPreviewTeacherId,
    setSelectedPreviewTeacherId,
    activeTab,
    setActiveTab,
    selectedDocToView,
    setSelectedDocToView,
    tenantClasses,
    tenantRoutines,
    tenantNotices,
    teacherDocuments,
    teacherAttendance,
    teacherPayrolls,
    presentCount,
    absentCount,
    lateCount,
    leaveCount,
    handleUpdateTeacherPhoto,
  } = useTeacherPortalState();

  const headerPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploadingHeaderPhoto, setIsUploadingHeaderPhoto] = useState(false);

  const handleHeaderPhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showToast('ছবির সাইজ ১০ মেগাবাইটের কম হতে হবে।', 'error');
      return;
    }
    if (!isImageFile(file)) {
      showToast('শুধুমাত্র JPG, PNG বা WebP ছবি আপলোড করা যাবে।', 'error');
      return;
    }
    setIsUploadingHeaderPhoto(true);
    try {
      const compressed = await compressImageToDataUrl(file, 400, 0.75);
      handleUpdateTeacherPhoto(compressed);
    } catch (err: any) {
      showToast(err?.message || 'ছবি প্রসেস করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setIsUploadingHeaderPhoto(false);
    }
  };

  if (!teacher) {
    return (
      <div className="max-w-xl mx-auto my-10 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-8 text-center shadow-sm space-y-4 font-bangla">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400">
          <ShieldAlert size={28} />
        </div>
        <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
          শিক্ষক প্রোফাইল সংযুক্ত পাওয়া যায়নি
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          আপনার অ্যাকাউন্টের সাথে এই প্রতিষ্ঠানের কোনো শিক্ষক প্রোফাইল এখনো যুক্ত করা হয়নি। প্রোফাইল যাচাই ও সংযুক্ত করতে অনুগ্রহ করে প্রতিষ্ঠান প্রশাসনের সাথে যোগাযোগ করুন।
        </p>
        {isAdminViewer && (
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setCurrentView('dashboard')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <ArrowLeft size={15} />
              <span>মূল ড্যাশবোর্ডে ফিরুন</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header Profile Summary */}
      <div className="bg-gradient-to-r from-emerald-800 to-emerald-900 rounded-2xl p-6 md:p-8 text-white shadow-lg relative overflow-hidden flex flex-col md:flex-row items-center md:items-start gap-6">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-bl-full -z-10"></div>
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-emerald-500/20 rounded-tr-full blur-2xl -z-10"></div>

        <div className="relative shrink-0">
          <EmployeeAvatar
            photoUrl={teacher.photo_url}
            gender={teacher.gender}
            name={teacher.name_bn}
            variant="square"
            className="w-24 h-24 rounded-2xl border-2 border-white/30 shadow-md"
          />
          <input
            ref={headerPhotoInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            onChange={handleHeaderPhotoFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={isUploadingHeaderPhoto}
            onClick={() => headerPhotoInputRef.current?.click()}
            title="প্রোফাইল ছবি পরিবর্তন করুন"
            className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center shadow-md border-2 border-emerald-900 transition-colors cursor-pointer disabled:opacity-60"
          >
            {isUploadingHeaderPhoto ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Camera className="w-4 h-4" />
            )}
          </button>
        </div>

        <div className="text-center md:text-left flex-1 min-w-0">
          <div className="flex flex-col md:flex-row md:items-center gap-3 mb-2">
            <h1 className="text-2xl md:text-3xl font-bold truncate">{teacher.name_bn}</h1>
            <span className="px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-bold inline-flex items-center gap-1.5 w-max mx-auto md:mx-0">
              <Briefcase size={14} />
              {teacher.designation || 'শিক্ষক'}
            </span>
          </div>
          <p className="text-emerald-100 text-sm mb-4">
            শিক্ষক আইডি: {teacher.teacher_id || '—'} • {teacher.department || 'সাধারণ বিভাগ'}
          </p>

          <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-sm text-emerald-50">
            <div className="flex items-center gap-1.5">
              <Phone size={14} className="text-emerald-300" /> {teacher.mobile || '—'}
            </div>
            {teacher.email && (
              <div className="flex items-center gap-1.5">
                <Mail size={14} className="text-emerald-300" /> {teacher.email}
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <BookOpen size={14} className="text-emerald-300" /> যোগ্যতা: {teacher.qualification || '—'}
            </div>
          </div>

          {/* Role-Gated Admin Preview Switcher */}
          {isAdminViewer && authorizedTeachers.length > 0 && (
            <div className="mt-4 pt-3 border-t border-white/15 flex flex-wrap items-center justify-center md:justify-start gap-2.5">
              <label
                htmlFor="admin-teacher-preview-select"
                className="text-xs font-bold text-emerald-100 inline-flex items-center gap-1.5"
              >
                <Users size={14} className="text-amber-300" />
                <span>শিক্ষক প্রিভিউ:</span>
              </label>
              <select
                id="admin-teacher-preview-select"
                value={selectedPreviewTeacherId || teacher.id}
                onChange={(e) => {
                  setSelectedPreviewTeacherId(e.target.value);
                  setSelectedDocToView(null);
                }}
                className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/20 text-white text-xs font-bold border border-white/25 outline-none focus:ring-2 focus:ring-amber-300 max-w-xs cursor-pointer"
              >
                {authorizedTeachers.map((t) => (
                  <option key={t.id} value={t.id} className="text-slate-900 bg-white">
                    {t.name_bn} ({t.teacher_id || t.designation || 'শিক্ষক'})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Quick ID Card, Payslip, Admin Back & PWA Install Action Buttons in Banner */}
        <div className="flex flex-wrap items-center justify-center md:justify-end gap-2 shrink-0">
          {isAdminViewer && (
            <button
              type="button"
              onClick={() => setCurrentView('dashboard')}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/20 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <ArrowLeft size={15} />
              <span>মূল ড্যাশবোর্ড</span>
            </button>
          )}
          <PWAInstallButton variant="portal" />
          <button
            type="button"
            onClick={() => setActiveTab('id_card')}
            className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
          >
            <CreditCard size={15} />
            <span>ডিজিটাল আইডি কার্ড</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('payroll')}
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs border border-white/20 flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <DollarSign size={15} />
            <span>বেতন ও পে-স্লিপ</span>
          </button>
        </div>
      </div>

      {/* Horizontal Quick Navigation Bar for Teacher Self-Service */}
      <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {[
            { id: 'routine', label: 'পাঠদান রুটিন', icon: Clock },
            { id: 'diary', label: 'ডায়েরি ও হোমওয়ার্ক', icon: BookOpen },
            { id: 'id_card', label: 'ডিজিটাল আইডি কার্ড', icon: CreditCard },
            { id: 'attendance', label: 'আমার হাজিরা', icon: CalendarCheck2 },
            { id: 'payroll', label: 'বেতন ও পে-স্লিপ', icon: DollarSign },
            { id: 'documents', label: 'ডকুমেন্টস ও সনদ', icon: FileCheck2 },
            { id: 'performance', label: 'পারফরম্যান্স আপলোড', icon: Award },
            { id: 'notices', label: 'নোটিশ বোর্ড', icon: Bell },
            { id: 'messages', label: 'অভিভাবক বার্তা', icon: MessageSquare },
            { id: 'profile', label: 'প্রোফাইল', icon: User },
          ].map((tabItem) => {
            const IconComp = tabItem.icon;
            const isTabActive = activeTab === tabItem.id;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setActiveTab(tabItem.id as any)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  isTabActive
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60'
                }`}
              >
                <IconComp className="w-3.5 h-3.5" />
                <span>{tabItem.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <ErrorBoundary key={`${teacher.id}-${activeTab}`}>
        <div className="grid grid-cols-1 gap-6">
          {(activeTab === 'id_card' || activeTab === 'profile') && (
            <TeacherIdAndProfileTab
              teacher={teacher}
              mode={activeTab}
              onUpdatePhoto={handleUpdateTeacherPhoto}
              showToast={showToast}
            />
          )}

          {activeTab === 'routine' && (
            <TeacherRoutineTab
              teacher={teacher}
              institution={institution}
              isMadrasa={isMadrasa}
              routines={tenantRoutines}
              classes={tenantClasses}
            />
          )}

          {activeTab === 'diary' && (
            <DailyDiaryTab
              classes={tenantClasses}
              mode="teacher"
              teacher={{
                id: teacher.id,
                name_bn: teacher.name_bn,
                name_en: teacher.name_en,
              }}
            />
          )}

          {activeTab === 'performance' && (
            <div className="animate-in slide-in-from-bottom-2">
              <StudentPerformancePortal />
            </div>
          )}

          {activeTab === 'attendance' && (
            <TeacherAttendanceTab
              teacherAttendance={teacherAttendance}
              presentCount={presentCount}
              absentCount={absentCount}
              lateCount={lateCount}
              leaveCount={leaveCount}
            />
          )}

          {activeTab === 'documents' && (
            <TeacherDocumentsTab
              teacher={teacher}
              institution={institution}
              teacherDocuments={teacherDocuments}
              onSelectDocToView={setSelectedDocToView}
              issueDocument={issueDocument}
              showToast={showToast}
            />
          )}

          {activeTab === 'payroll' && (
            <TeacherPayrollTab
              teacher={teacher}
              payrollRecords={teacherPayrolls}
              onSelectPayslipDoc={setSelectedDocToView}
            />
          )}

          {activeTab === 'notices' && (
            <TeacherNoticesTab
              notices={tenantNotices}
              institution={institution}
              isMadrasa={isMadrasa}
              showToast={showToast}
            />
          )}

          {activeTab === 'messages' && (
            <div className="animate-in fade-in duration-300">
              <TeacherGuardianChatHub
                defaultRecipientRole="guardian"
                activeTeacherId={teacher.teacher_id || teacher.id}
              />
            </div>
          )}
        </div>
      </ErrorBoundary>

      <TeacherDocumentPreviewModal
        teacher={teacher}
        docToView={selectedDocToView}
        onClose={() => setSelectedDocToView(null)}
      />
    </div>
  );
};

export default TeacherPortal;
