import React, { useState, useEffect, useMemo } from 'react';
import { CheckCircle2, Printer, Sparkles } from 'lucide-react';
import { printElement } from '../../../utils/printUtils';
import { Institution } from '../../../types';
import { DocTypeOption, DOCUMENT_OPTIONS } from './documentOptions';
import { BulkStudentTable } from './BulkStudentTable';
import { BulkGridMode, BulkPrintCanvas } from './BulkPrintCanvas';

interface BulkDocumentTabProps {
  institution: Institution;
  classes: any[];
  students: any[];
  exams: any[];
  selectedExamId: string;
  setSelectedExamId: (id: string) => void;
  buildStudentDocumentData: (rawStudent: any, targetDoc: DocTypeOption) => any;
  issueDocument: (doc: any) => void;
  onOpenSinglePreview: (studentId: string, docOption: DocTypeOption) => void;
  showToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const BulkDocumentTab: React.FC<BulkDocumentTabProps> = ({
  institution,
  classes,
  students,
  exams,
  selectedExamId,
  setSelectedExamId,
  buildStudentDocumentData,
  issueDocument,
  onOpenSinglePreview,
  showToast,
}) => {
  const [bulkClassId, setBulkClassId] = useState<string>('');
  const [bulkDocId, setBulkDocId] = useState<string>('student-id');
  const [bulkSelectedStudentIds, setBulkSelectedStudentIds] = useState<string[]>([]);
  const [isBulkPrinting, setIsBulkPrinting] = useState<boolean>(false);
  const [bulkViewMode, setBulkViewMode] = useState<'table' | 'preview'>('table');
  const [bulkGridMode, setBulkGridMode] = useState<BulkGridMode>('grid_8card');
  const [bulkStudentSearch, setBulkStudentSearch] = useState<string>('');

  useEffect(() => {
    if (classes.length > 0 && (!bulkClassId || !classes.some((c) => c.id === bulkClassId))) {
      setBulkClassId(classes[0].id);
    }
  }, [classes, bulkClassId]);

  const bulkClassStudents = useMemo(() => {
    if (!bulkClassId) return [];
    return students.filter((s) => s.class_id === bulkClassId);
  }, [students, bulkClassId]);

  useEffect(() => {
    setBulkSelectedStudentIds(bulkClassStudents.map((s) => s.id));
  }, [bulkClassStudents]);

  const handleBulkPrint = () => {
    setIsBulkPrinting(true);
    showToast('বাল্ক ডকুমেন্টস প্রিন্টের জন্য প্রস্তুত করা হচ্ছে...', 'info');
    setTimeout(() => {
      const element = document.getElementById('bulk-print-canvas');
      if (element) {
        printElement(element, `বাল্ক_${DOCUMENT_OPTIONS.find((d) => d.id === bulkDocId)?.name_bn || 'প্রিন্ট'}`);
      } else {
        window.print();
      }
      setTimeout(() => {
        setIsBulkPrinting(false);
      }, 3000);
    }, 700);
  };

  const handleBulkArchive = () => {
    const targetDoc = DOCUMENT_OPTIONS.find((d) => d.id === bulkDocId) || DOCUMENT_OPTIONS[0];

    bulkSelectedStudentIds.forEach((id) => {
      const raw = students.find((item) => item.id === id);
      if (!raw) return;
      const payload = buildStudentDocumentData(raw, targetDoc);

      issueDocument({
        institution_id: institution.id || 'inst-001',
        document_type: targetDoc.rendererDocType as any,
        recipient_id: payload.student_id,
        recipient_name: payload.student_name_bn,
        class_or_designation: payload.class_name,
        serial_no: payload.serial_no,
        qr_token: payload.qr_token,
        issue_date: new Date().toISOString().split('T')[0],
        status: 'Valid',
        digital_signature_present: true,
        meta_payload: payload,
      });
    });

    showToast(`নির্বাচিত ${bulkSelectedStudentIds.length} জন শিক্ষার্থীর ডকুমেন্ট সফলভাবে আর্কাইভে সংরক্ষিত হয়েছে!`, 'success');
  };

  const targetDoc = DOCUMENT_OPTIONS.find((d) => d.id === bulkDocId) || DOCUMENT_OPTIONS[0];

  return (
    <div className="space-y-6">
      {/* Header / Filter Toolbar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">শ্রেণি নির্বাচন:</label>
            <select
              value={bulkClassId}
              onChange={(e) => setBulkClassId(e.target.value)}
              className="text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl min-w-[200px]"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name_bn || c.name} ({students.filter((s) => s.class_id === c.id).length} জন)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">ডকুমেন্টের ধরন:</label>
            <select
              value={bulkDocId}
              onChange={(e) => setBulkDocId(e.target.value)}
              className="text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl min-w-[200px]"
            >
              <option value="student-id">শিক্ষার্থী পরিচয়পত্র (Student ID Card)</option>
              <option value="admit-card">পরীক্ষার প্রবেশপত্র (Admit Card)</option>
              <option value="marksheet">একাডেমিক নম্বরপত্র (Marksheet)</option>
              <option value="testimonial">প্রশংসাপত্র (Testimonial)</option>
              <option value="fee-receipt">বেতন ও ফি রসিদ (Fee Receipt)</option>
            </select>
          </div>

          {['admit-card', 'marksheet', 'testimonial'].includes(bulkDocId) && (
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">পরীক্ষা নির্বাচন:</label>
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="text-xs font-bold p-2.5 bg-emerald-50/70 border border-emerald-200 text-emerald-950 rounded-xl min-w-[200px]"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title_bn || ex.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">প্রিন্ট শিট লেআউট (A4):</label>
            <select
              value={bulkGridMode}
              onChange={(e) => setBulkGridMode(e.target.value as BulkGridMode)}
              className="text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl min-w-[220px]"
            >
              <option value="grid_8card">A4 পেজে ৮টি করে আইডি কার্ড (Page-Break সহ)</option>
              <option value="admit_2per_page">A4 পেজে ২টি করে প্রবেশপত্র (Page-Break সহ)</option>
              <option value="grid_2col">A4 মাল্টি-কার্ড গ্রিড (২ কলাম)</option>
              <option value="single_page">পৃথক পৃষ্ঠা (প্রতি পৃষ্ঠায় ১টি ডকুমেন্ট)</option>
            </select>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setBulkViewMode('table')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                bulkViewMode === 'table'
                  ? 'bg-white text-emerald-800 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              তালিকা ভিউ
            </button>
            <button
              type="button"
              onClick={() => setBulkViewMode('preview')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                bulkViewMode === 'preview'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>লাইভ শিট প্রিভিউ ({bulkSelectedStudentIds.length})</span>
            </button>
          </div>

          <button
            onClick={handleBulkArchive}
            disabled={bulkSelectedStudentIds.length === 0}
            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold text-xs border border-slate-300 flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>বাল্ক আর্কাইভ ({bulkSelectedStudentIds.length})</span>
          </button>

          <button
            onClick={handleBulkPrint}
            disabled={bulkSelectedStudentIds.length === 0}
            className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-black text-xs shadow-md shadow-emerald-900/15 flex items-center gap-2 transition-all disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            <span>এক ক্লিকে সকল প্রিন্ট ({bulkSelectedStudentIds.length} জন)</span>
          </button>
        </div>
      </div>

      {/* Students Table or Live Batch Print Preview */}
      {bulkViewMode === 'table' && (
        <BulkStudentTable
          bulkClassStudents={bulkClassStudents}
          bulkSelectedStudentIds={bulkSelectedStudentIds}
          setBulkSelectedStudentIds={setBulkSelectedStudentIds}
          bulkStudentSearch={bulkStudentSearch}
          setBulkStudentSearch={setBulkStudentSearch}
          targetDoc={targetDoc}
          onOpenSinglePreview={onOpenSinglePreview}
        />
      )}

      <BulkPrintCanvas
        bulkViewMode={bulkViewMode}
        bulkGridMode={bulkGridMode}
        bulkDocId={bulkDocId}
        bulkSelectedStudentIds={bulkSelectedStudentIds}
        students={students}
        targetDoc={targetDoc}
        buildStudentDocumentData={buildStudentDocumentData}
        isBulkPrinting={isBulkPrinting}
      />
    </div>
  );
};
