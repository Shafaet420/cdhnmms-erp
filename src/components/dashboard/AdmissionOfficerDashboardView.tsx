import React, { useState } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import {
  UserPlus,
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  ArrowRight,
  ChevronRight,
  Filter,
  Layers,
  Sparkles,
  Check,
} from 'lucide-react';

export const AdmissionOfficerDashboardView: React.FC = () => {
  const { setCurrentView, showToast } = useERP();
  const { admissions = [], classes = [], students = [], updateAdmissionWorkflow } = useAcademic();

  const totalApplications = admissions.length;
  const submittedCount = admissions.filter((a) => a.workflow_status === 'Submitted').length;
  const underReviewCount = admissions.filter((a) => a.workflow_status === 'Under Review' || a.workflow_status === 'Verified').length;
  const approvedCount = admissions.filter((a) => a.workflow_status === 'Approved').length;
  const correctionCount = admissions.filter((a) => a.workflow_status === 'Need Correction').length;

  const paidApplications = admissions.filter((a) => a.payment_status === 'Paid').length;

  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const handleVerifyApplication = async (appId: string, name: string) => {
    if (verifyingId === appId) return;
    setVerifyingId(appId);
    try {
      const updated = await updateAdmissionWorkflow(
        appId,
        'Verified',
        'ভর্তি কর্মকর্তা কর্তৃক প্রাথমিক নথি যাচাইকরণ সম্পন্ন হয়েছে।'
      );
      if (!updated) return;
    } catch (err: any) {
      showToast(err?.message || `${name} এর আবেদন যাচাইকরণ সম্পন্ন করা যায়নি।`, 'error');
    } finally {
      setVerifyingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. ADMISSION CRM PIPELINE METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setCurrentView('admissions')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-amber-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <UserPlus className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-amber-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">নতুন জমা আবেদন (Submitted)</p>
            <p className="text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
              {submittedCount} টি
            </p>
            <p className="text-[11px] text-slate-500 mt-1">প্রাথমিক যাচাইকরণের অপেক্ষায়</p>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('admissions')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-blue-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">যাচাইকৃত (Under Review)</p>
            <p className="text-2xl font-black text-blue-600 dark:text-blue-400 tabular-nums mt-0.5">
              {underReviewCount} টি
            </p>
            <p className="text-[11px] text-slate-500 mt-1">নথি যাচাই ও মৌখিক পরীক্ষার জন্য প্রস্তুত</p>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('admissions')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-emerald-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">ভর্তি অনুমোদিত (Approved)</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
              {approvedCount} জন
            </p>
            <p className="text-[11px] text-slate-500 mt-1">রোল ও সিট নিশ্চিতকরণ সম্পন্ন</p>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('admissions')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-purple-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-purple-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">ভর্তি ফি পরিশোধিত</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
              {paidApplications}/{totalApplications} টি
            </p>
            <p className="text-[11px] text-slate-500 mt-1">অনলাইন ও ক্যাশ কাউন্টার ফি</p>
          </div>
        </div>
      </div>

      {/* 2. ADMISSION VERIFICATION WORKFLOW & SEAT METER */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700/80 p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-amber-600" />
                <span>ভর্তি আবেদন ও নথি যাচাইকরণ কিউ</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">১-ক্লিকে আবেদন যাচাই ও অনুমোদনের জন্য পাঠান</p>
            </div>
            <button
              onClick={() => setCurrentView('admissions')}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
            >
              <span>সকল আবেদন</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-700/60 mt-2">
            {admissions.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                বর্তমানে কোনো নতুন আবেদন অপেক্ষমাণ নেই।
              </div>
            ) : (
              admissions.slice(0, 5).map((app) => (
                <div
                  key={app.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 flex items-center justify-center font-bold text-xs shrink-0">
                      {app.applicant_name_bn?.charAt(0) || 'ভা'}
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                        {app.applicant_name_bn}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        ট্র্যাকিং: {app.application_no} · পিতা: {app.father_name} · যোগাযোগ: {app.guardian_mobile}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        app.workflow_status === 'Approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : app.workflow_status === 'Verified'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {app.workflow_status}
                    </span>
                    {app.workflow_status === 'Submitted' && (
                      <button
                        type="button"
                        disabled={verifyingId === app.id}
                        onClick={() => void handleVerifyApplication(app.id, app.applicant_name_bn)}
                        className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{verifyingId === app.id ? 'যাচাই হচ্ছে...' : 'যাচাই করুন'}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Seat Vacancy & Fast Actions */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700/80 p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-700">
              <Users className="w-4 h-4 text-emerald-600" />
              <span>শ্রেণিভিত্তিক আসন প্রাপ্যতা (Seat Meter)</span>
            </h2>

            <div className="space-y-3 mt-3">
              {classes.slice(0, 4).map((cls) => {
                const totalSeats = cls.total_seats || cls.max_capacity || 0;
                const enrolledInClass = students.filter(
                  (s) => s.class_id === cls.id || s.class_id === cls.name_bn
                ).length;
                const filledSeats = Math.min(totalSeats, enrolledInClass);
                const percentage = totalSeats > 0 ? Math.round((filledSeats / totalSeats) * 100) : 0;
                return (
                  <div key={cls.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-800 dark:text-slate-200">{cls.name_bn}</span>
                      <span className="text-slate-500 tabular-nums">{filledSeats}/{totalSeats} সিট পূর্ণ</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          percentage >= 90 ? 'bg-rose-500' : percentage >= 70 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700">
              <button
                onClick={() => setCurrentView('admissions')}
                className="w-full py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>নতুন শিক্ষার্থী সরাসরি ভর্তি এন্ট্রি</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
