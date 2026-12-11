import React from 'react';
import {
  CheckCircle2,
  Clock,
  Calendar,
  GraduationCap,
  Phone,
  Printer,
} from 'lucide-react';
import { AdmissionApplication, AcademicClass } from '../../../types';

export const KANBAN_STAGES = [
  { id: 'Submitted', label: 'Applied (নতুন আবেদন)', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' },
  { id: 'Verified', label: 'Document Verified (কাগজপত্র যাচাই)', color: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300' },
  { id: 'Under Review', label: 'Interview Scheduled (সাক্ষাৎকার)', color: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300' },
  { id: 'Approved', label: 'Admitted (ভর্তি নিশ্চিত)', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' },
  { id: 'Need Correction', label: 'Need Correction (সংশোধন প্রয়োজন)', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
  { id: 'Rejected', label: 'Rejected (বাতিল)', color: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300' },
];

interface AdmissionPipelineBoardProps {
  filteredAdmissions: AdmissionApplication[];
  getAppsByStage: (stageId: string) => AdmissionApplication[];
  classes: AcademicClass[];
  currentSession?: string;
  onSelectApplication: (app: AdmissionApplication) => void;
  onPreviewForm: (app: AdmissionApplication) => void;
}

export const AdmissionPipelineBoard: React.FC<AdmissionPipelineBoardProps> = ({
  filteredAdmissions,
  getAppsByStage,
  classes,
  currentSession,
  onSelectApplication,
  onPreviewForm,
}) => {
  return (
    <>
      {/* Quick Summary KPI Strip in Pipeline Mode */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
        <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between shadow-2xs">
          <div>
            <span className="text-[11px] font-bold text-slate-400 block">মোট আবেদন</span>
            <span className="text-lg font-black font-mono text-slate-900 dark:text-white">{filteredAdmissions.length} টি</span>
          </div>
          <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300">
            সেশন {currentSession || '২০২৬'}
          </span>
        </div>
        <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-indigo-200 dark:border-indigo-900/50 flex items-center justify-between shadow-2xs">
          <div>
            <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 block">নতুন ও যাচাই অপেক্ষমাণ</span>
            <span className="text-lg font-black font-mono text-indigo-700 dark:text-indigo-300">
              {getAppsByStage('Submitted').length + getAppsByStage('Verified').length} টি
            </span>
          </div>
          <Clock className="w-5 h-5 text-indigo-500 opacity-75" />
        </div>
        <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-purple-200 dark:border-purple-900/50 flex items-center justify-between shadow-2xs">
          <div>
            <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400 block">সাক্ষাৎকার নির্ধারিত</span>
            <span className="text-lg font-black font-mono text-purple-700 dark:text-purple-300">
              {getAppsByStage('Under Review').length} টি
            </span>
          </div>
          <Calendar className="w-5 h-5 text-purple-500 opacity-75" />
        </div>
        <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-900/50 flex items-center justify-between shadow-2xs">
          <div>
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 block">চূড়ান্ত ভর্তি সম্পন্ন</span>
            <span className="text-lg font-black font-mono text-emerald-700 dark:text-emerald-300">
              {getAppsByStage('Approved').length} জন
            </span>
          </div>
          <CheckCircle2 className="w-5 h-5 text-emerald-500 opacity-75" />
        </div>
      </div>

      {/* Kanban Board Area */}
      <div className="flex-1 overflow-x-auto pb-4">
        <div className="flex gap-6 min-w-max h-full items-start">
          {KANBAN_STAGES.map((stage) => {
            const apps = getAppsByStage(stage.id);
            return (
              <div key={stage.id} className="w-80 flex flex-col max-h-full">
                {/* Column Header */}
                <div className="flex items-center justify-between mb-4 px-2">
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${stage.color}`}>
                      {stage.label}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      ({apps.length})
                    </span>
                  </div>
                </div>

                {/* Column Cards Container */}
                <div className="flex-1 overflow-y-auto space-y-3 px-2 pb-2">
                  {apps.length === 0 ? (
                    <div className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-6 text-center">
                      <p className="text-xs text-slate-400 dark:text-slate-500">কোনো আবেদন নেই</p>
                    </div>
                  ) : (
                    apps.map((app) => (
                      <div
                        key={app.id}
                        className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-emerald-400 dark:hover:border-emerald-500 transition-colors group"
                        onClick={() => onSelectApplication(app)}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <span className="text-[10px] font-mono text-slate-500 bg-slate-100 dark:bg-slate-900 px-2 py-0.5 rounded-md">
                            {app.application_no}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPreviewForm(app);
                            }}
                            className="p-1 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-700 transition-colors"
                            title="ভর্তি ফরম প্রিন্ট ভিউ"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <h4 className="font-bold text-slate-900 dark:text-white text-sm mb-1">{app.applicant_name_bn}</h4>

                        <div className="space-y-1.5 mt-3">
                          <div className="flex items-center text-xs text-slate-600 dark:text-slate-400 gap-1.5">
                            <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="truncate font-medium">{classes.find((c) => c.id === app.class_id)?.name_bn}</span>
                          </div>
                          <div className="flex items-center text-xs text-slate-600 dark:text-slate-400 gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            <span className="font-mono">{app.guardian_mobile}</span>
                          </div>
                        </div>

                        {app.review_notes && (
                          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700">
                            <p className="text-[10px] text-slate-500 line-clamp-2 italic">
                              "{app.review_notes}"
                            </p>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
};
