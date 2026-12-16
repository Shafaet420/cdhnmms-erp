import React, { useEffect } from 'react';
import { useERP } from '../../context/ERPContext';
import { ShieldAlert, ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { UserRole } from '../../types';

interface AccessDeniedShieldProps {
  attemptedView: string;
  userRole: UserRole | 'guest';
  userRoles?: UserRole[];
}

export const AccessDeniedShield: React.FC<AccessDeniedShieldProps> = ({
  attemptedView,
  userRole,
}) => {
  const { setCurrentView, currentUserDetails, addAuditLog, institution } = useERP();

  useEffect(() => {
    addAuditLog(
      'SECURITY_VIOLATION',
      'AUTHORIZATION_GUARD',
      currentUserDetails?.id || 'anonymous',
      `অননুমোদিত মডিউল (${attemptedView}) ব্রাউজ করার চেষ্টা প্রতিরোধ করা হয়েছে। ব্যবহারকারীর বর্তমান রোল: ${userRole}।`,
      { severity: 'high', compliance_tag: 'RBAC_ACCESS_DENIED' }
    );
  }, [attemptedView, userRole, currentUserDetails?.id, addAuditLog]);

  const getSafeReturnView = () => {
    if (userRole === 'guest') return 'public_home';
    if (userRole === 'student' || userRole === 'guardian') return 'student_portal';
    if (userRole === 'teacher') return 'teacher_portal';
    return 'dashboard';
  };

  const getRoleDisplayName = (r: UserRole | 'guest') => {
    switch (r) {
      case 'guest': return 'অতিথি';
      case 'student': return 'শিক্ষার্থী';
      case 'guardian': return 'অভিভাবক';
      case 'teacher': return 'শিক্ষক';
      case 'accountant': return 'হিসাবরক্ষক';
      case 'office_staff': return 'অফিস স্টাফ';
      case 'principal': return 'মুহতামিম / অধ্যক্ষ';
      case 'institution_admin': return 'প্রতিষ্ঠান অ্যাডমিন';
      case 'super_admin': return 'সুপার অ্যাডমিন';
      default: return r;
    }
  };

  return (
    <div className="min-h-[500px] flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white dark:bg-slate-900 border-2 border-rose-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-5 relative overflow-hidden">
        {/* Glow backdrop */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto shadow-inner">
          <ShieldAlert className="w-8 h-8 animate-pulse" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-400 text-xs font-mono font-bold">
            <Lock className="w-3.5 h-3.5" />
            HTTP 403 • FORBIDDEN
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            অননুমোদিত অ্যাক্সেস সংরক্ষিত
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            আপনার বর্তমান অ্যাকাউন্ট রোল <span className="font-bold text-rose-600 dark:text-rose-400">"{getRoleDisplayName(userRole)}"</span> এই প্রশাসনিক মডিউলে ({attemptedView}) প্রবেশের অনুমতি রাখে না।
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-left text-xs space-y-2 font-mono">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span>নিরাপত্তা নীতি:</span>
            <span className="text-slate-700 dark:text-slate-200 font-bold">RBAC Strict Boundary</span>
          </div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span>অডিট রেফারেন্স:</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">লগ ইন চেইন হ্যাশ</span>
          </div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span>ব্যবহারকারী আইডি:</span>
            <span className="text-slate-700 dark:text-slate-200">{currentUserDetails?.id || 'guest'}</span>
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => setCurrentView(getSafeReturnView())}
            className="flex-1 py-3 px-4 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            অনুমোদিত পোর্টালে ফিরে যান
          </button>
        </div>

        <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5 pt-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          {institution?.name_bn || 'মাদ্রাসা ইআরপি'} মাল্টি-টেন্যান্ট সিকিউরিটি শিল্ড সক্রিয়
        </p>
      </div>
    </div>
  );
};
