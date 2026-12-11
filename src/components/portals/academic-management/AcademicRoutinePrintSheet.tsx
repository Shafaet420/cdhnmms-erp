import React from 'react';
import { AcademicRoutine, Institution } from '../../../types';
import { DAYS_OF_WEEK, STANDARD_PERIOD_PRESETS } from './academicManagementHelpers';

interface AcademicRoutinePrintSheetProps {
  routinePrintRef: React.RefObject<HTMLDivElement | null>;
  institution: Institution;
  sessionLabel: string;
  isMadrasa: boolean;
  selectedClassObj: any;
  selectedDeptObj: any;
  classRoutines: AcademicRoutine[];
}

export const AcademicRoutinePrintSheet: React.FC<AcademicRoutinePrintSheetProps> = ({
  routinePrintRef,
  institution,
  sessionLabel,
  isMadrasa,
  selectedClassObj,
  selectedDeptObj,
  classRoutines,
}) => {
  return (
    <div className="hidden">
      <div ref={routinePrintRef} className="p-8 bg-white text-slate-900 max-w-4xl mx-auto space-y-6">
        {/* Institutional Header */}
        <div className="text-center border-b-2 border-slate-800 pb-4">
          <h1 className="text-2xl font-black text-emerald-900">{institution.name_bn}</h1>
          <p className="text-sm font-semibold text-slate-600">{institution.name_en}</p>
          <p className="text-xs text-slate-500 mt-1">
            {institution.address} • ফোন: {institution.phone || 'N/A'}
          </p>
          <div className="mt-3 inline-block px-4 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300">
            <h2 className="text-base font-bold text-emerald-950">
              অফিসিয়াল ক্লাস রুটিন ও সময়সূচি — সেশন {sessionLabel}
            </h2>
          </div>
        </div>

        {/* Class & Details Banner */}
        <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
          <div>
            <span className="text-slate-500">শ্রেণি:</span> <strong>{selectedClassObj?.name_bn}</strong>
          </div>
          <div>
            <span className="text-slate-500">বিভাগ:</span> <strong>{selectedDeptObj?.name_bn || 'জেনারেল'}</strong>
          </div>
          <div>
            <span className="text-slate-500">শাখা:</span> <strong>{selectedClassObj?.sections.join(', ')}</strong>
          </div>
        </div>

        {/* Timetable Table */}
        <table className="w-full text-xs text-left border-collapse border border-slate-300">
          <thead>
            <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
              <th className="p-2 border border-slate-300 text-center">দিন / বার</th>
              {STANDARD_PERIOD_PRESETS.map((p) => (
                <th key={p.period} className="p-2 border border-slate-300 text-center">
                  <div>{p.label}</div>
                  <div className="text-[9px] font-normal text-slate-500">
                    {p.start}-{p.end}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAYS_OF_WEEK.map((day) => {
              const dSlots = classRoutines.filter((r) => r.day_of_week === day);
              return (
                <tr key={day} className="border-b border-slate-300">
                  <td className="p-2 font-bold text-center bg-slate-50 border border-slate-300">{day}</td>
                  {STANDARD_PERIOD_PRESETS.map((preset) => {
                    const slot = dSlots.find((r) => r.period_no === preset.period);
                    return (
                      <td key={preset.period} className="p-2 border border-slate-300 text-center align-top">
                        {slot ? (
                          <div>
                            <div className="font-bold text-slate-900">{slot.subject_name}</div>
                            <div className="text-[10px] text-slate-600">{slot.teacher_name}</div>
                            <div className="text-[9px] text-slate-400">রুম: {slot.room_no}</div>
                          </div>
                        ) : (
                          <span className="text-slate-300 text-[10px]">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Footer Signatures */}
        <div className="flex justify-between items-end pt-12 text-xs">
          <div className="text-center">
            <div className="w-36 border-t border-dashed border-slate-700 pt-1 font-bold">শ্রেণি শিক্ষক</div>
            <div className="text-[10px] text-slate-400">স্বাক্ষর ও তারিখ</div>
          </div>
          <div className="text-center">
            <div className="w-36 border-t border-dashed border-slate-700 pt-1 font-bold">রুটিন সমন্বয়কারী</div>
            <div className="text-[10px] text-slate-400">একাডেমিক ইনচার্জ</div>
          </div>
          <div className="text-center">
            <div className="w-40 border-t border-dashed border-slate-700 pt-1 font-bold">
              {isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক'}
            </div>
            <div className="text-[10px] text-slate-400">{institution.name_bn}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
