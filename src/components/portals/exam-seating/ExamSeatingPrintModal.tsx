import React from 'react';
import { FileText, Printer, X } from 'lucide-react';
import { ExamSeatingPlan, Institution } from '../../../types';
import { printElement } from '../../../utils/printUtils';

interface ExamSeatingPrintModalProps {
  plan: ExamSeatingPlan;
  printType: 'gate_notice' | 'bench_stickers';
  institution: Institution;
  isMadrasa: boolean;
  onClose: () => void;
}

export const ExamSeatingPrintModal: React.FC<ExamSeatingPrintModalProps> = ({
  plan,
  printType,
  institution,
  isMadrasa,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700 no-print">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-600" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {printType === 'gate_notice'
                ? 'পরীক্ষা হল কক্ষ গেট নোটিশ (Door Gate Notice)'
                : 'বেঞ্চ স্টিকার শিট (Bench Stickers)'}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => printElement(document.getElementById('printable-seating-container'), 'Seating Plan')}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট করুন</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Content */}
        <div id="printable-seating-container" className="bg-white text-slate-900 p-8 rounded-2xl border border-slate-300">
          {printType === 'gate_notice' ? (
            /* 1. Hall Door Gate Notice */
            <div className="space-y-6">
              <div className="text-center border-b-2 border-emerald-800 pb-4">
                <img
                  src={institution.logo_url}
                  alt={institution.name_bn}
                  className="w-16 h-16 object-contain mx-auto mb-2"
                />
                <h1 className="text-xl font-black text-emerald-950 font-serif">{institution.name_bn}</h1>
                <p className="text-xs text-slate-600 font-medium">{institution.address_bn}</p>
                <div className="mt-2 text-sm font-bold text-slate-900">{plan.exam_title}</div>
                <div className="mt-2 inline-block px-5 py-1.5 rounded-full bg-emerald-800 text-white text-sm font-black tracking-wide uppercase">
                  পরীক্ষার হল সিটিং প্ল্যান ও গেট নোটিশ
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-300 flex items-center justify-between text-xs font-bold">
                <div>
                  <span className="text-slate-500">পরীক্ষা কক্ষ:</span>{' '}
                  <strong className="text-emerald-900 text-sm">{plan.room_no}</strong>
                </div>
                <div>
                  <span className="text-slate-500">কক্ষ পরিদর্শক:</span>{' '}
                  <strong>{plan.invigilator_name}</strong>
                </div>
                <div>
                  <span className="text-slate-500">মোট পরীক্ষার্থী:</span>{' '}
                  <strong>{plan.allocated_students.length} জন</strong>
                </div>
              </div>

              {/* Student Table */}
              <table className="w-full text-left border-collapse text-xs border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-800">
                    <th className="p-2 border-r border-slate-300 text-center w-12">ক্র.</th>
                    <th className="p-2 border-r border-slate-300 text-center w-20">রোল নম্বর</th>
                    <th className="p-2 border-r border-slate-300">শিক্ষার্থীর নাম</th>
                    <th className="p-2 border-r border-slate-300">শ্রেণি</th>
                    <th className="p-2 border-r border-slate-300 text-center w-24">বেঞ্চ নং</th>
                    <th className="p-2 text-center w-32">আসন অবস্থান</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {plan.allocated_students.map((st, i) => (
                    <tr key={st.student_id} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                      <td className="p-2 border-r border-slate-300 text-center font-mono">{i + 1}</td>
                      <td className="p-2 border-r border-slate-300 text-center font-bold font-mono text-emerald-800 text-sm">
                        {st.roll_no}
                      </td>
                      <td className="p-2 border-r border-slate-300 font-bold">{st.student_name}</td>
                      <td className="p-2 border-r border-slate-300 text-slate-700">{st.class_name}</td>
                      <td className="p-2 border-r border-slate-300 text-center font-bold font-mono">
                        বেঞ্চ {st.bench_no}
                      </td>
                      <td className="p-2 text-center text-[11px] text-slate-600">{st.seat_position}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="grid grid-cols-3 gap-4 pt-12 text-center text-xs">
                <div className="border-t border-slate-400 pt-1 font-semibold">কক্ষ পরিদর্শকের স্বাক্ষর</div>
                <div className="border-t border-slate-400 pt-1 font-semibold">পরীক্ষা নিয়ন্ত্রণ কমিটি</div>
                <div className="border-t border-slate-400 pt-1 font-bold text-emerald-950">
                  {isMadrasa ? 'মুহতামিম / অধ্যক্ষের অনুমোদন' : 'অধ্যক্ষ / প্রধান শিক্ষকের অনুমোদন'}
                </div>
              </div>
            </div>
          ) : (
            /* 2. Bench Stickers Sheet */
            <div className="space-y-6">
              <div className="text-center border-b pb-3 mb-4">
                <h2 className="text-base font-bold text-slate-900">
                  {institution.name_bn} - ডেস্ক ও বেঞ্চ স্টিকার
                </h2>
                <p className="text-xs text-slate-500">
                  {plan.exam_title} | {plan.room_no}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {plan.allocated_students.map((st) => (
                  <div
                    key={st.student_id}
                    className="p-3.5 border-2 border-dashed border-emerald-800 rounded-xl bg-emerald-50/20 text-center space-y-1"
                  >
                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      বেঞ্চ {String(st.bench_no).padStart(2, '0')} • {st.seat_position}
                    </div>
                    <div className="text-2xl font-black font-mono text-emerald-900">রোল: {st.roll_no}</div>
                    <div className="text-xs font-bold text-slate-900 truncate">{st.student_name}</div>
                    <div className="text-[11px] text-slate-600 font-medium">{st.class_name}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
