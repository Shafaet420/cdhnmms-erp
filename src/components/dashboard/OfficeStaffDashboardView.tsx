import React, { useState } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { printElement } from '../../utils/printUtils';
import {
  FileText,
  CalendarCheck2,
  Megaphone,
  Users,
  ArrowRight,
  ChevronRight,
  Printer,
  Sparkles,
  Search,
  X,
  QrCode,
  CheckCircle2,
} from 'lucide-react';

export const OfficeStaffDashboardView: React.FC = () => {
  const {
    setCurrentView,
    issuedDocuments = [],
    showToast,
    institution,
    smsQueue = [],
    smsGateways = [],
    getInstitutionSmsGateways,
  } = useERP();
  const { students = [], teachers = [], classes = [], attendanceRecords = [] } = useAcademic();

  const isMadrasa = !institution?.category || ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(institution.category);

  const [selectedDocPreview, setSelectedDocPreview] = useState<any>(null);

  const totalIssued = issuedDocuments.length;
  const validDocs = issuedDocuments.filter((d) => d.status === 'Valid').length;
  const todayStr = new Date().toISOString().split('T')[0];
  const todayPunchCount = attendanceRecords.filter((r) => r.date === todayStr).length;
  const instSmsGateways = getInstitutionSmsGateways ? getInstitutionSmsGateways(institution?.id) : smsGateways;
  const smsBalanceCount =
    instSmsGateways.length > 0
      ? instSmsGateways.reduce((sum: number, g: any) => sum + Number(g.balance_credits ?? g.balance ?? 0), 0)
      : 0;

  const handlePrintDoc = (doc: any) => {
    if (doc.status !== 'Valid') {
      showToast('⚠️ শুধুমাত্র অনুমোদিত ও সক্রিয় (Valid) সনদ প্রিন্ট করা যাবে।', 'warning');
      return;
    }
    setSelectedDocPreview(doc);
  };

  const handleExecutePrint = () => {
    if (selectedDocPreview?.status && selectedDocPreview.status !== 'Valid') {
      showToast('⚠️ এই সনদটি প্রিন্ট করার অনুমতি নেই।', 'warning');
      return;
    }
    printElement(
      document.getElementById('office-staff-doc-print-sheet'),
      `${selectedDocPreview?.document_type || 'Document'} - ${selectedDocPreview?.recipient_name || ''}`
    );
    showToast('ডকুমেন্ট প্রিন্ট প্রস্তুত হয়েছে।', 'success');
  };

  return (
    <div className="space-y-6">
      {/* 1. OFFICE STAFF METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setCurrentView('documents')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-cyan-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/50 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-cyan-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">সনদ ও ডকুমেন্টস তৈরি</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
              {totalIssued} টি ইস্যুকৃত
            </p>
            <p className="text-[11px] text-slate-500 mt-1">আইডি কার্ড, প্রত্যয়নপত্র ও প্রশংসাপত্র</p>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('students')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-emerald-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">শিক্ষার্থী প্রোফাইল ডেটাবেজ</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
              {students.length} জন
            </p>
            <p className="text-[11px] text-slate-500 mt-1">তথ্য আপডেট ও নথি সংরক্ষণ</p>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('communication')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-purple-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Megaphone className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-purple-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">এসএমএস ব্রডকাস্ট হাব</p>
            <p className="text-2xl font-black text-purple-600 dark:text-purple-400 tabular-nums mt-0.5">
              {smsBalanceCount} ক্রেডিট
            </p>
            <p className="text-[11px] text-slate-500 mt-1">প্রেরিত বার্তা: {smsQueue.length} টি</p>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('attendance')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-amber-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-amber-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">গেট ও বায়োমেট্রিক পাঞ্চ</p>
            <p className="text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
              {todayPunchCount} টি পাঞ্চ
            </p>
            <p className="text-[11px] text-slate-500 mt-1">আজকের প্রবেশ ও প্রস্থান রেকর্ড</p>
          </div>
        </div>
      </div>

      {/* 2. RECENT DOCUMENTS GENERATED */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700/80 p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-cyan-600" />
                <span>সাম্প্রতিক ইস্যুকৃত সনদ ও আইডি কার্ড</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">মুদ্রণ ও বিতরণ রেডি ডকুমেন্টস</p>
            </div>
            <button
              onClick={() => setCurrentView('documents')}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
            >
              <span>সকল ডকুমেন্টস</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-700/60 mt-2">
            {issuedDocuments.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                বর্তমানে কোনো ডকুমেন্ট ইস্যু করা হয়নি।
              </div>
            ) : (
              issuedDocuments.slice(0, 5).map((doc) => {
                const isDocValid = doc.status === 'Valid';
                return (
                  <div
                    key={doc.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                          {doc.document_type}
                        </h3>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isDocValid
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                              : doc.status === 'Pending'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                          }`}
                        >
                          {isDocValid ? 'অনুমোদিত' : doc.status === 'Pending' ? 'অপেক্ষমাণ' : 'বাতিল'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        গ্রহীতা: {doc.recipient_name} · সিরিয়াল: {doc.serial_no} · তারিখ: {doc.issue_date}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handlePrintDoc(doc)}
                        disabled={!isDocValid}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                          isDocValid
                            ? 'bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>{isDocValid ? 'প্রিন্ট প্রিভিউ' : 'প্রিন্ট বন্ধ'}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Quick Office Actions */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700/80 p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-700">
              <Printer className="w-4 h-4 text-emerald-600" />
              <span>দ্রুত ডকুমেন্ট জেনারেটর</span>
            </h2>

            <div className="space-y-2.5 mt-3">
              <button
                onClick={() => setCurrentView('documents')}
                className="w-full text-left p-3 rounded-2xl bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800/40 hover:border-cyan-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-cyan-900 dark:text-cyan-300">
                    শিক্ষার্থী ডিজিটাল আইডি কার্ড
                  </div>
                  <div className="text-[11px] text-cyan-700/70 dark:text-cyan-400 mt-0.5">
                    কিউআর কোড সহ এক ক্লিকে কার্ড প্রিন্ট
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-cyan-600 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('documents')}
                className="w-full text-left p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 hover:border-emerald-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                    প্রত্যয়ন ও প্রশংসা পত্র
                  </div>
                  <div className="text-[11px] text-emerald-700/70 dark:text-emerald-400 mt-0.5">
                    {isMadrasa ? 'মুহতামিমের ডিজিটাল স্বাক্ষর সহ' : 'অধ্যক্ষ / প্রধান শিক্ষকের ডিজিটাল স্বাক্ষর সহ'}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-600 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('communication')}
                className="w-full text-left p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/40 hover:border-purple-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-purple-900 dark:text-purple-300">
                    অভিভাবকদের এসএমএস পাঠানো
                  </div>
                  <div className="text-[11px] text-purple-700/70 dark:text-purple-400 mt-0.5">
                    ক্লাস বা শাখা অনুযায়ী ব্রডকাস্ট
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-purple-600 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* DOCUMENT PRINT PREVIEW MODAL */}
      {selectedDocPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setSelectedDocPreview(null)}
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 max-w-lg w-full max-h-[90dvh] overflow-y-auto my-auto p-6 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedDocPreview(null)}
              className="absolute right-4 top-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 transition-all cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-cyan-100 dark:bg-cyan-950 text-cyan-800 dark:text-cyan-300 flex items-center justify-center">
                <Printer className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {selectedDocPreview.document_type} প্রিভিউ
                </h3>
                <p className="text-xs text-slate-500">
                  সিরিয়াল: {selectedDocPreview.serial_no}
                </p>
              </div>
            </div>

            <div
              id="office-staff-doc-print-sheet"
              className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2 text-xs print-area erp-a4-single-page"
            >
              <div className="flex justify-between border-b border-slate-200 pb-1.5">
                <span className="text-slate-500">প্রতিষ্ঠান:</span>
                <span className="font-bold text-slate-900 dark:text-white">{institution?.name_bn}</span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-1.5">
                <span className="text-slate-500">গ্রহীতার নাম:</span>
                <span className="font-bold text-slate-900 dark:text-white">{selectedDocPreview.recipient_name}</span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-1.5">
                <span className="text-slate-500">পদবি/শ্রেণি:</span>
                <span className="font-bold text-slate-900 dark:text-white">{selectedDocPreview.class_or_designation || classes[0]?.name_bn || 'প্রযোজ্য শ্রেণি'}</span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-1.5">
                <span className="text-slate-500">ইস্যু তারিখ:</span>
                <span className="font-bold text-slate-900 dark:text-white">{selectedDocPreview.issue_date}</span>
              </div>
              <div className="flex justify-between pt-1">
                <span className="text-slate-500">কিউআর ভেরিফিকেশন:</span>
                <span className="font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>ডিজিটালি ভেরিফায়েড</span>
                </span>
              </div>
            </div>

            <div className="pt-4 flex items-center justify-end gap-2.5">
              <button
                onClick={() => setSelectedDocPreview(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                বন্ধ করুন
              </button>
              <button
                onClick={handleExecutePrint}
                className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-cyan-900/30 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>প্রিন্ট করুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
