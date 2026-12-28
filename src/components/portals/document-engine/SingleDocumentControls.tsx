import React, { useMemo } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  CreditCard,
  Database,
  DollarSign,
  GraduationCap,
  Lock,
  Maximize2,
  Printer,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { toBengaliDigits } from '../../../services/documentEngine';
import { Institution, IssuedDocument } from '../../../types';
import { DocCategory, DocTypeOption, DOCUMENT_OPTIONS } from './documentOptions';

interface SingleDocumentControlsProps {
  institution: Institution;
  isMadrasa: boolean;
  selectedCategory: DocCategory;
  setSelectedCategory: (c: DocCategory) => void;
  selectedDocOption: DocTypeOption;
  setSelectedDocOption: (o: DocTypeOption) => void;
  viewingArchivedDoc: IssuedDocument | null;
  setViewingArchivedDoc: (d: IssuedDocument | null) => void;
  selectedExamId: string;
  setSelectedExamId: (id: string) => void;
  selectedClassId: string;
  setSelectedClassId: (id: string) => void;
  selectedStudentId: string;
  setSelectedStudentId: (id: string) => void;
  selectedTeacherId: string;
  setSelectedTeacherId: (id: string) => void;
  selectedInvoiceId?: string;
  setSelectedInvoiceId?: (id: string) => void;
  exams: any[];
  classes: any[];
  students: any[];
  filteredStudents: any[];
  teachers: any[];
  staffList: any[];
  invoices?: any[];
  liveDocumentData: any;
  customLeavingReason: string;
  setCustomLeavingReason: (v: string) => void;
  customConduct: string;
  setCustomConduct: (v: string) => void;
  customMemoNo: string;
  setCustomMemoNo: (v: string) => void;
  canManageDocuments?: boolean;
  isIssuing?: boolean;
  onPrint: () => void;
  onIssueAndArchive: () => void;
  onOpenPreviewModal: () => void;
}

export const SingleDocumentControls: React.FC<SingleDocumentControlsProps> = ({
  institution,
  isMadrasa,
  selectedCategory,
  setSelectedCategory,
  selectedDocOption,
  setSelectedDocOption,
  viewingArchivedDoc,
  setViewingArchivedDoc,
  selectedExamId,
  setSelectedExamId,
  selectedClassId,
  setSelectedClassId,
  selectedStudentId,
  setSelectedStudentId,
  selectedTeacherId,
  setSelectedTeacherId,
  selectedInvoiceId = '',
  setSelectedInvoiceId,
  exams,
  classes,
  students,
  filteredStudents,
  teachers,
  staffList,
  invoices = [],
  liveDocumentData,
  customLeavingReason,
  setCustomLeavingReason,
  customConduct,
  setCustomConduct,
  customMemoNo,
  setCustomMemoNo,
  canManageDocuments = true,
  isIssuing = false,
  onPrint,
  onIssueAndArchive,
  onOpenPreviewModal,
}) => {
  const currentYearBn = toBengaliDigits(new Date().getFullYear());

  const selectedStudentObj = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const studentInvoices = useMemo(() => {
    if (!selectedStudentObj) return [];
    const targetIds = new Set(
      [selectedStudentObj.id, selectedStudentObj.student_id].filter(Boolean).map(String)
    );
    return (invoices || []).filter(
      (inv) =>
        targetIds.has(String(inv.student_id || '')) ||
        targetIds.has(String(inv.student_code || ''))
    );
  }, [invoices, selectedStudentObj]);

  const selectCategory = (cat: DocCategory) => {
    setViewingArchivedDoc(null);
    setCustomMemoNo('');
    setSelectedCategory(cat);
    const first = DOCUMENT_OPTIONS.find((d) => d.category === cat);
    if (first) setSelectedDocOption(first);
  };

  const isTeacherOnlyDoc = selectedDocOption.id === 'teacher-id';
  const isStaffOnlyDoc = selectedDocOption.id === 'staff-id';
  const staffPoolCount = isTeacherOnlyDoc
    ? teachers.length
    : isStaffOnlyDoc
    ? staffList.length
    : teachers.length + staffList.length;

  return (
    <div className="lg:col-span-5 space-y-5">
      {/* 1. Category Segmented Filter */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-emerald-600" />
            ১. ডকুমেন্টের ক্যাটাগরি
          </h2>
          <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">ক্লিক করে নির্বাচন করুন</span>
        </div>

        <div className="grid grid-cols-5 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200/70 dark:border-slate-700">
          {[
            { id: 'id_card' as DocCategory, label: 'পরিচয়পত্র', icon: CreditCard },
            { id: 'exam_result' as DocCategory, label: 'পরীক্ষা', icon: GraduationCap },
            { id: 'certificate' as DocCategory, label: 'সনদপত্র', icon: Award },
            { id: 'finance' as DocCategory, label: 'ফি রসিদ', icon: DollarSign },
            { id: 'hr' as DocCategory, label: 'এইচআর', icon: Briefcase },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => selectCategory(id)}
              className={`py-2 px-1 rounded-lg text-center font-bold text-[11px] transition-all flex flex-col items-center gap-1 ${
                selectedCategory === id
                  ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-400 shadow-xs font-black'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Sub-documents list under category */}
        <div className="mt-3 space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {DOCUMENT_OPTIONS.filter((doc) => doc.category === selectedCategory).map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => {
                setViewingArchivedDoc(null);
                setCustomMemoNo('');
                setSelectedDocOption(doc);
              }}
              className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between ${
                selectedDocOption.id === doc.id
                  ? 'border-emerald-700 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 font-bold shadow-xs'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-2.5 h-2.5 rounded-full ${
                    selectedDocOption.id === doc.id
                      ? 'bg-emerald-600 ring-4 ring-emerald-100 dark:ring-emerald-900/60'
                      : 'bg-slate-300 dark:bg-slate-600'
                  }`}
                />
                <div>
                  <p className="text-xs font-bold leading-tight">{doc.name_bn}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">{doc.description}</p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                {doc.badge}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Recipient Selector from Database */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-emerald-600" />
            ২. ডাটাবেজ থেকে ব্যক্তি নির্বাচন
          </h2>
          <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 rounded-full text-[10px] font-bold">
            {selectedDocOption.recipientType === 'student'
              ? 'শিক্ষার্থী'
              : isTeacherOnlyDoc
              ? 'শিক্ষক'
              : isStaffOnlyDoc
              ? 'স্টাফ / কর্মচারী'
              : 'শিক্ষক/স্টাফ'}
          </span>
        </div>

        {viewingArchivedDoc && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-amber-900 dark:text-amber-300">
              আর্কাইভ নথি লোডকৃত (#{viewingArchivedDoc.serial_no})
            </span>
            <button
              type="button"
              onClick={() => {
                setViewingArchivedDoc(null);
                setCustomMemoNo('');
              }}
              className="px-2 py-0.5 rounded-lg bg-amber-200/80 dark:bg-amber-900 hover:bg-amber-300 dark:hover:bg-amber-800 text-amber-950 dark:text-amber-100 font-bold cursor-pointer"
            >
              লাইভ ডাটায় ফিরুন
            </button>
          </div>
        )}

        {selectedDocOption.recipientType === 'student' ? (
          <div className="space-y-3">
            {['admit-card', 'marksheet', 'testimonial', 'promotion-cert'].includes(selectedDocOption.id) && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  পরীক্ষা নির্বাচন (Exam Selector):
                </label>
                <select
                  value={selectedExamId}
                  onChange={(e) => {
                    setViewingArchivedDoc(null);
                    setSelectedExamId(e.target.value);
                  }}
                  className="w-full text-xs font-semibold p-2.5 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-200 rounded-xl focus:outline-emerald-600"
                >
                  {exams.length === 0 ? (
                    <option value="">কোনো পরীক্ষা তৈরি হয়নি</option>
                  ) : (
                    exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title_bn || ex.title} ({ex.academic_session || institution.current_session || currentYearBn})
                        {ex.status === 'Published' || ex.approved_by_principal ? ' ✓ প্রকাশিত' : ` • ${ex.status}`}
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">শ্রেণি নির্বাচন:</label>
              <select
                value={selectedClassId}
                onChange={(e) => {
                  setViewingArchivedDoc(null);
                  setSelectedClassId(e.target.value);
                }}
                className="w-full text-xs font-semibold p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl focus:outline-emerald-600"
              >
                <option value="all">সকল শ্রেণি ({students.length} জন)</option>
                {classes.map((c) => {
                  const count = students.filter((s) => s.class_id === c.id).length;
                  return (
                    <option key={c.id} value={c.id}>
                      {c.name_bn || c.name} ({count} জন)
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                শিক্ষার্থী বাছাই করুন ({filteredStudents.length} জন উপলব্ধ):
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => {
                  setViewingArchivedDoc(null);
                  setCustomMemoNo('');
                  setSelectedStudentId(e.target.value);
                }}
                className="w-full text-xs font-semibold p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl focus:outline-emerald-600"
              >
                {filteredStudents.length === 0 ? (
                  <option value="">কোনো শিক্ষার্থী পাওয়া যায়নি</option>
                ) : (
                  filteredStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      রোল {toBengaliDigits(s.roll_no)}: {s.name_bn} (আইডি: {s.student_id})
                    </option>
                  ))
                )}
              </select>
            </div>

            {selectedDocOption.id === 'fee-receipt' && setSelectedInvoiceId && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  রসিদ / ইনভয়েস নির্বাচন ({studentInvoices.length} টি):
                </label>
                <select
                  value={selectedInvoiceId}
                  onChange={(e) => {
                    setViewingArchivedDoc(null);
                    setSelectedInvoiceId(e.target.value);
                  }}
                  className="w-full text-xs font-semibold p-2.5 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-200 rounded-xl focus:outline-emerald-600"
                >
                  <option value="">সর্বশেষ ইনভয়েস (স্বয়ংক্রিয়)</option>
                  {studentInvoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoice_no || inv.id} • {inv.month || inv.billing_month || 'ফি'} • ৳
                      {toBengaliDigits(Number(inv.paid_amount ?? 0))} ({inv.status || 'Pending'})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        ) : (
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              {isTeacherOnlyDoc
                ? `শিক্ষক বাছাই করুন (${staffPoolCount} জন):`
                : isStaffOnlyDoc
                ? `কর্মকর্তা বা কর্মচারী বাছাই করুন (${staffPoolCount} জন):`
                : `শিক্ষক বা স্টাফ বাছাই করুন (${staffPoolCount} জন):`}
            </label>
            <select
              value={selectedTeacherId}
              onChange={(e) => {
                setViewingArchivedDoc(null);
                setCustomMemoNo('');
                setSelectedTeacherId(e.target.value);
              }}
              className="w-full text-xs font-semibold p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl focus:outline-emerald-600"
            >
              {staffPoolCount === 0 && <option value="">কোনো তথ্য পাওয়া যায়নি</option>}
              {!isStaffOnlyDoc && teachers.length > 0 && (
                <optgroup label="শিক্ষকমণ্ডলী">
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name_bn} ({t.designation}) - {t.teacher_id}
                    </option>
                  ))}
                </optgroup>
              )}
              {!isTeacherOnlyDoc && staffList.length > 0 && (
                <optgroup label="কর্মকর্তা ও কর্মচারী">
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name_bn} ({s.designation}) - {s.employee_id}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
        )}
      </div>

      {/* 3. Live Database Info Connection Summary Card */}
      <div className="bg-gradient-to-br from-emerald-900 to-teal-950 text-white p-4 rounded-2xl shadow-md">
        <div className="flex items-center justify-between pb-2 border-b border-emerald-800/80 mb-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-black tracking-wide">ডাটাবেজ থেকে সংগৃহীত লাইভ তথ্য</span>
          </div>
          <span className="flex items-center gap-1 text-[10px] bg-emerald-800/70 text-emerald-200 px-2 py-0.5 rounded-full font-bold">
            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
            স্বয়ংক্রিয় লোড
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="bg-white/10 p-2 rounded-xl backdrop-blur-xs">
            <span className="text-[10px] text-emerald-300 block font-medium">নাম (বাংলা ও ইংরেজি):</span>
            <span className="font-bold line-clamp-1">{liveDocumentData.name_bn || 'নির্ধারিত নয়'}</span>
            <span className="text-[10px] text-emerald-200/80 block line-clamp-1">{liveDocumentData.name_en || ''}</span>
          </div>

          <div className="bg-white/10 p-2 rounded-xl backdrop-blur-xs">
            <span className="text-[10px] text-emerald-300 block font-medium">আইডি ও রোল:</span>
            <span className="font-bold">{liveDocumentData.recipient_id || 'N/A'}</span>
            {liveDocumentData.roll_no && (
              <span className="text-[10px] text-emerald-200/80 block">রোল: {liveDocumentData.roll_no}</span>
            )}
          </div>

          <div className="bg-white/10 p-2 rounded-xl backdrop-blur-xs">
            <span className="text-[10px] text-emerald-300 block font-medium">শ্রেণি ও বিভাগ:</span>
            <span className="font-bold line-clamp-1">
              {liveDocumentData.class_name || liveDocumentData.department || 'নির্ধারিত নয়'}
            </span>
            <span className="text-[10px] text-emerald-200/80 block">
              সেশন: {liveDocumentData.session || institution.current_session || currentYearBn}
            </span>
          </div>

          <div className="bg-white/10 p-2 rounded-xl backdrop-blur-xs">
            <span className="text-[10px] text-emerald-300 block font-medium">পিতা ও অভিভাবক:</span>
            <span className="font-bold line-clamp-1">{liveDocumentData.father_name || 'নির্ধারিত নয়'}</span>
            <span className="text-[10px] text-emerald-200/80 block">{liveDocumentData.guardian_mobile || ''}</span>
          </div>

          {selectedDocOption.category === 'exam_result' && (
            <div className="col-span-2 bg-emerald-800/40 p-2 rounded-xl border border-emerald-700/50 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-emerald-300 font-medium">ফলাফল ডাটাবেজ:</span>
                <p className="font-bold text-xs">{liveDocumentData.exam_name}</p>
              </div>
              <div className="text-right">
                <span className="px-2 py-0.5 bg-emerald-500 text-emerald-950 font-black rounded-md text-[10px]">
                  {selectedDocOption.id === 'four-semester-result' ? 'CGPA' : 'GPA'}: {liveDocumentData.final_gpa} ({liveDocumentData.final_grade})
                </span>
                <span className="text-[10px] text-emerald-200 block mt-0.5">
                  {selectedDocOption.id === 'four-semester-result' ? 'চূড়ান্ত মেধাক্রম' : 'মেধা'}: {liveDocumentData.position}
                </span>
              </div>
            </div>
          )}

          {selectedDocOption.category === 'finance' && (
            <div className="col-span-2 bg-emerald-800/40 p-2 rounded-xl border border-emerald-700/50 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-emerald-300 font-medium">আর্থিক চালান ডাটা:</span>
                <p className="font-bold text-xs">{liveDocumentData.invoice_number}</p>
              </div>
              <div className="text-right">
                <span className="font-black text-amber-300 text-xs">পরিশোধ: ৳{liveDocumentData.paid_amount}</span>
                <span className="text-[10px] text-emerald-200 block">মাস: {liveDocumentData.month}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3.5 Dynamic Customization & Remarks */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            সনদ কাস্টমাইজেশন ও বিশেষ মন্তব্য
          </span>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">লাইভ আপডেট</span>
        </div>

        {selectedDocOption.id === 'transfer-cert' && (
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">ছাড়পত্র / টিসির কারণ:</label>
            <input
              type="text"
              value={customLeavingReason}
              onChange={(e) => {
                if (viewingArchivedDoc) setViewingArchivedDoc(null);
                setCustomLeavingReason(e.target.value);
              }}
              placeholder="পারিবারিক স্থানান্তর ও জেলা পরিবর্তন"
              className="w-full text-xs font-medium p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl focus:outline-emerald-600"
            />
          </div>
        )}

        {(selectedDocOption.id === 'character-cert' || selectedDocOption.id === 'testimonial') && (
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">চারিত্রিক মন্তব্য:</label>
            <input
              type="text"
              value={customConduct}
              onChange={(e) => {
                if (viewingArchivedDoc) setViewingArchivedDoc(null);
                setCustomConduct(e.target.value);
              }}
              placeholder={isMadrasa ? 'উত্তম, দ্বীনদার ও প্রশংসনীয়' : 'উত্তম, সুশৃঙ্খল ও প্রশংসনীয়'}
              className="w-full text-xs font-medium p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl focus:outline-emerald-600"
            />
          </div>
        )}

        <div>
          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
            কাস্টম স্মারক / সিরিয়াল নং (ঐচ্ছিক):
          </label>
          <input
            type="text"
            value={customMemoNo}
            onChange={(e) => {
              if (viewingArchivedDoc) setViewingArchivedDoc(null);
              setCustomMemoNo(e.target.value);
            }}
            placeholder="স্বয়ংক্রিয় সিরিয়াল (পরিবর্তন করতে এখানে লিখুন)"
            className="w-full text-xs font-mono p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl focus:outline-emerald-600"
          />
        </div>
      </div>

      {/* 4. Action Toolbar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5">
        <button
          type="button"
          onClick={onPrint}
          className="w-full py-3.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-black text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-900/15 transition-all cursor-pointer active:scale-98"
        >
          <Printer className="w-5 h-5" />
          <span>এখনই প্রিন্ট করুন (A4 / ID Card)</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!canManageDocuments || isIssuing}
            onClick={onIssueAndArchive}
            title={!canManageDocuments ? 'শুধুমাত্র অ্যাডমিন বা অনুমোদিত কর্মকর্তা ইস্যু করতে পারবেন' : undefined}
            className="py-2.5 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors border border-slate-200 dark:border-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {canManageDocuments ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <Lock className="w-4 h-4 text-slate-400" />
            )}
            <span>{isIssuing ? 'সংরক্ষণ হচ্ছে...' : 'ইস্যু ও আর্কাইভ'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenPreviewModal}
            className="py-2.5 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors border border-slate-200 dark:border-slate-700"
          >
            <Maximize2 className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <span>ফুল-স্ক্রিন ভিউ</span>
          </button>
        </div>
      </div>
    </div>
  );
};

