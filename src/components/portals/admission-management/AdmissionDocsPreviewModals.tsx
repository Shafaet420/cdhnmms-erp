import React from 'react';
import { CheckCircle2, FileText, X } from 'lucide-react';
import { AdmissionApplication, AcademicClass } from '../../../types';
import { DocumentRenderer } from '../../common/DocumentRenderer';

interface AdmissionDocsPreviewModalsProps {
  generatedDocsApp: AdmissionApplication | null;
  onCloseGeneratedDocs: () => void;
  activeDocTab: 'form' | 'id' | 'receipt';
  setActiveDocTab: (tab: 'form' | 'id' | 'receipt') => void;
  generatedClassName: string;
  idCardData: any;
  feeReceiptData: any;
  previewAdmissionFormApp: AdmissionApplication | null;
  onClosePreviewForm: () => void;
  classes: AcademicClass[];
  departments?: any[];
  institution?: any;
}

export const AdmissionDocsPreviewModals: React.FC<AdmissionDocsPreviewModalsProps> = ({
  generatedDocsApp,
  onCloseGeneratedDocs,
  activeDocTab,
  setActiveDocTab,
  generatedClassName,
  idCardData,
  feeReceiptData,
  previewAdmissionFormApp,
  onClosePreviewForm,
  classes,
  departments = [],
  institution,
}) => {
  const resolveDeptName = (app: any, cls: any) => {
    if (app?.department_name) return app.department_name;
    const dept = departments.find(
      (d) => d.id === app?.department_id || d.id === cls?.department_id || d.id === cls?.department
    );
    return dept?.name_bn || dept?.name || '';
  };
  const qrSuffix = institution?.eiin_or_reg_no || institution?.code || 'VERIFIED';
  return (
    <>
      {/* Generated Docs Modal */}
      {generatedDocsApp && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-50 dark:bg-slate-900 w-full max-w-4xl max-h-[90vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-800 dark:text-white">ভর্তি সফল ও নথি প্রস্তুত! (Admission Documents Ready)</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">শিক্ষার্থীর ভর্তি সম্পন্ন হয়েছে এবং সকল প্রাতিষ্ঠানিক ডকুমেন্টস স্বয়ংক্রিয়ভাবে জেনারেট করা হয়েছে।</p>
                </div>
              </div>
              <button
                onClick={onCloseGeneratedDocs}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="flex items-center gap-3 mb-6 flex-wrap">
                <button
                  onClick={() => setActiveDocTab('form')}
                  className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${activeDocTab === 'form' ? 'bg-emerald-600 text-white shadow-md' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'}`}
                >
                  ১. ভর্তি আবেদন ফরম (Admission Form)
                </button>
                <button
                  onClick={() => setActiveDocTab('receipt')}
                  className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${activeDocTab === 'receipt' ? 'bg-emerald-600 text-white shadow-md' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'}`}
                >
                  ২. ভর্তি ফি রশিদ (Money Receipt)
                </button>
                <button
                  onClick={() => setActiveDocTab('id')}
                  className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${activeDocTab === 'id' ? 'bg-emerald-600 text-white shadow-md' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'}`}
                >
                  ৩. শিক্ষার্থী আইডি কার্ড (Student ID Card)
                </button>
              </div>

              <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
                {activeDocTab === 'form' ? (
                  (() => {
                    const cls = classes.find((c) => c.id === generatedDocsApp.class_id);
                    return (
                      <DocumentRenderer
                        documentType="Admission Form"
                        data={{
                          ...generatedDocsApp,
                          session: generatedDocsApp.session_id || institution?.current_session,
                          class_name: generatedClassName,
                          department_name: resolveDeptName(generatedDocsApp, cls),
                          qr_token: `VERIFY-ADM-${generatedDocsApp.application_no}-${qrSuffix}`,
                        }}
                        hidePrintButton={false}
                      />
                    );
                  })()
                ) : activeDocTab === 'id' ? (
                  <DocumentRenderer documentType="Student ID Card" data={idCardData} hidePrintButton={false} />
                ) : (
                  <DocumentRenderer documentType="Fee Receipt" data={feeReceiptData} hidePrintButton={false} />
                )}
              </div>
            </div>

            <div className="p-6 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex justify-end">
              <button
                onClick={onCloseGeneratedDocs}
                className="px-6 py-2.5 rounded-xl font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
              >
                সম্পন্ন করুন (Close & Continue)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Standalone Admission Form Preview Modal */}
      {previewAdmissionFormApp && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[92vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95">
            <div className="flex items-center justify-between p-4 bg-emerald-900 text-white border-b border-emerald-800">
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-emerald-300" />
                <h3 className="font-bold text-sm sm:text-base">
                  ভর্তি আবেদন ফরম (Admission Form) - {previewAdmissionFormApp.applicant_name_bn}
                </h3>
              </div>
              <button
                onClick={onClosePreviewForm}
                className="p-1 rounded-lg text-emerald-200 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100 dark:bg-slate-950">
              {(() => {
                const cls = classes.find((c) => c.id === previewAdmissionFormApp.class_id);
                return (
                  <DocumentRenderer
                    documentType="Admission Form"
                    data={{
                      ...previewAdmissionFormApp,
                      session: previewAdmissionFormApp.session_id || institution?.current_session,
                      class_name: cls?.name_bn || cls?.name || classes[0]?.name_bn || 'প্রযোজ্য শ্রেণি',
                      department_name: resolveDeptName(previewAdmissionFormApp, cls),
                      qr_token: `VERIFY-ADM-${previewAdmissionFormApp.application_no}-${qrSuffix}`,
                    }}
                  />
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
