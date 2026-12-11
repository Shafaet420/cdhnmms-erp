import React from 'react';
import { useERP } from '../../context/ERPContext';
import { UserRole } from '../../types';
import {
  ShieldCheck,
  Megaphone,
  Lock,
} from 'lucide-react';

interface RoleHeaderBannerProps {
  role: UserRole;
}

export const RoleHeaderBanner: React.FC<RoleHeaderBannerProps> = ({ role }) => {
  const { institution, currentUserDetails, setCurrentView } = useERP();

  const isMadrasa = !institution?.category || ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(institution.category);

  const roleLabels: Record<UserRole, { bn: string; en: string; icon: string; badgeColor: string }> = {
    super_admin: { bn: 'সুপার অ্যাডমিন (প্ল্যাটফর্ম)', en: 'Super Admin', icon: '👑', badgeColor: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/30' },
    institution_admin: { bn: 'প্রতিষ্ঠান অ্যাডমিন', en: 'Institution Admin', icon: '🏛️', badgeColor: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30' },
    principal: { bn: isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক', en: isMadrasa ? 'Principal / Muhtamim' : 'Principal / Headmaster', icon: '🎓', badgeColor: 'bg-purple-500/20 text-purple-200 border-purple-400/30' },
    vice_principal: { bn: isMadrasa ? 'নায়েবে মুহতামিম / শিক্ষা পরিচালক' : 'সহ-অধ্যক্ষ / সহকারী প্রধান শিক্ষক', en: 'Vice Principal', icon: '📜', badgeColor: 'bg-blue-500/20 text-blue-200 border-blue-400/30' },
    madrasa_admin: { bn: 'মাদ্রাসা অ্যাডমিন', en: 'Madrasa Admin', icon: '🕌', badgeColor: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30' },
    nurani_admin: { bn: 'নূরানী বিভাগ অ্যাডমিন', en: 'Nurani Admin', icon: '📖', badgeColor: 'bg-teal-500/20 text-teal-200 border-teal-400/30' },
    hifz_admin: { bn: 'হিফজ বিভাগ অ্যাডমিন', en: 'Hifz Admin', icon: '🌙', badgeColor: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30' },
    school_admin: { bn: 'স্কুল অ্যাডমিন', en: 'School Admin', icon: '🏫', badgeColor: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/30' },
    cadet_admin: { bn: 'ক্যাডেট শাখা অ্যাডমিন', en: 'Cadet Admin', icon: '🎖️', badgeColor: 'bg-amber-500/20 text-amber-200 border-amber-400/30' },
    coaching_admin: { bn: 'কোচিং শাখা অ্যাডমিন', en: 'Coaching Admin', icon: '🎯', badgeColor: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/30' },
    branch_admin: { bn: 'শাখা অ্যাডমিন', en: 'Branch Admin', icon: '🏢', badgeColor: 'bg-blue-500/20 text-blue-200 border-blue-400/30' },
    admission_officer: { bn: 'ভর্তি কর্মকর্তা', en: 'Admission Officer', icon: '📝', badgeColor: 'bg-amber-500/20 text-amber-200 border-amber-400/30' },
    teacher: { bn: isMadrasa ? 'শিক্ষক / উস্তাদ' : 'শিক্ষক / ফ্যাকাল্টি', en: 'Faculty / Teacher', icon: '👨‍🏫', badgeColor: 'bg-teal-500/20 text-teal-200 border-teal-400/30' },
    accountant: { bn: 'হিসাবরক্ষক / ক্যাশিয়ার', en: 'Accountant', icon: '💰', badgeColor: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30' },
    exam_controller: { bn: 'পরীক্ষা নিয়ন্ত্রক', en: 'Exam Controller', icon: '📊', badgeColor: 'bg-rose-500/20 text-rose-200 border-rose-400/30' },
    librarian: { bn: 'গ্রন্থাগারিক (Librarian)', en: 'Librarian', icon: '📚', badgeColor: 'bg-amber-500/20 text-amber-200 border-amber-400/30' },
    hostel_super: { bn: 'হোস্টেল সুপার', en: 'Hostel Super', icon: '🏠', badgeColor: 'bg-purple-500/20 text-purple-200 border-purple-400/30' },
    office_staff: { bn: 'অফিস সহকারী', en: 'Office Staff', icon: '🏢', badgeColor: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/30' },
    student: { bn: 'শিক্ষার্থী পোর্টাল', en: 'Student Portal', icon: '🎒', badgeColor: 'bg-sky-500/20 text-sky-200 border-sky-400/30' },
    guardian: { bn: 'অভিভাবক পোর্টাল', en: 'Guardian Portal', icon: '👨‍👩‍👦', badgeColor: 'bg-amber-500/20 text-amber-200 border-amber-400/30' },
  };

  const currentRoleInfo = roleLabels[role] || roleLabels.institution_admin;

  const todayDateString = new Date().toLocaleDateString('bn-BD', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const isPlatformSuperAdmin =
    role === 'super_admin' ||
    currentUserDetails?.id === 'admin' ||
    currentUserDetails?.id === 'usr-admin-01';

  const resolvedBannerUserName =
    !isPlatformSuperAdmin &&
    (role === 'principal' ||
      role === 'institution_admin' ||
      currentUserDetails?.role === 'principal' ||
      (Array.isArray(currentUserDetails?.roles) && currentUserDetails.roles.includes('principal'))) &&
    institution?.principal_name
      ? `${institution.principal_name} (${institution.principal_designation || currentRoleInfo.bn})`
      : currentUserDetails?.name || institution?.principal_name || 'ব্যবহারকারী';

  return (
    <div className="bg-gradient-to-r from-emerald-950 via-teal-950 to-slate-950 text-white p-5 sm:p-6 rounded-3xl shadow-xl border border-emerald-600/30 relative overflow-hidden">
      <div className="absolute right-0 top-0 bottom-0 w-96 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-500/15 via-transparent to-transparent pointer-events-none" />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-200/90 font-medium">
            <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>{institution?.current_session || `${new Date().getFullYear()} শিক্ষাবর্ষ`}</span>
            </span>
            {isMadrasa && (
              <>
                <span aria-hidden="true" className="text-emerald-500/60">·</span>
                <span>{institution?.hijri_session || '১৪৪৭ হিজরি'}</span>
              </>
            )}
            <span aria-hidden="true" className="text-emerald-500/60">·</span>
            <span className="flex items-center gap-1.5 font-bold text-white bg-white/10 px-2.5 py-0.5 rounded-lg border border-white/10">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>{currentRoleInfo.icon} {currentRoleInfo.bn}</span>
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight leading-tight">
            {institution?.name_bn || institution?.name_en || 'স্মার্ট এডুকেশন ইআরপি'}
          </h1>

          <p className="text-xs sm:text-sm text-emerald-200/80 max-w-2xl leading-relaxed">
            {isMadrasa ? 'আসসালামু আলাইকুম ওয়া রাহমাতুল্লাহ্,' : 'আসসালামু আলাইকুম / শুভেচ্ছা,'}{' '}
            <span className="font-semibold text-white">{resolvedBannerUserName}</span>। আপনার অনুমোদিত রোল অনুযায়ী ড্যাশবোর্ডে স্বাগতম।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="bg-white/10 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/10 text-right">
            <div className="text-[10px] text-emerald-300 font-medium">আজকের তারিখ</div>
            <div className="text-xs font-bold text-white tabular-nums">
              {todayDateString}
            </div>
          </div>

          <button
            onClick={() => setCurrentView('notice_board')}
            className="px-3.5 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-950/40 flex items-center gap-2 cursor-pointer"
          >
            <Megaphone className="w-4 h-4" />
            <span>নোটিশ বোর্ড</span>
          </button>
        </div>
      </div>
    </div>
  );
};
