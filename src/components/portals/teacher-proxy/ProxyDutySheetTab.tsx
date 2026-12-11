import React from 'react';
import { Printer } from 'lucide-react';
import { Institution } from '../../../types';
import { printElement } from '../../../utils/printUtils';
import { DAY_BN_MAP, ProxyAssignment } from './proxyEngineHelpers';

interface ProxyDutySheetTabProps {
  printRef: React.RefObject<HTMLDivElement | null>;
  institution: Institution;
  isMadrasa: boolean;
  selectedDay: string;
  tenantAssignments: ProxyAssignment[];
}

export const ProxyDutySheetTab: React.FC<ProxyDutySheetTabProps> = ({
  printRef,
  institution,
  isMadrasa,
  selectedDay,
  tenantAssignments,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
        <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
          <Printer className="w-4 h-4 text-indigo-600" />
          নোটিশ বোর্ড ও শিক্ষক মিলনায়তনের জন্য প্রিন্ট লেআউট
        </h3>

        <button
          onClick={() => {
            if (printRef.current) {
              printElement(printRef.current, 'Daily-Proxy-Class-Schedule');
            }
          }}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
        >
          <Printer className="w-3.5 h-3.5" />
          প্রিন্ট / PDF বের করুন
        </button>
      </div>

      <div
        ref={printRef}
        className="bg-white text-slate-900 p-8 sm:p-12 rounded-2xl border border-slate-300 shadow-md font-sans text-xs print:m-0 print:p-6 print:border-none print:shadow-none"
        style={{ fontFamily: "'Kalpurush', 'Hind Siliguri', 'SolaimanLipi', sans-serif" }}
      >
        {/* Institution Header */}
        <div className="text-center pb-4 mb-4 border-b-2 border-slate-900 space-y-1">
          <h1 className="text-xl sm:text-2xl font-black text-slate-900">
            {institution.name_bn || 'শিক্ষা প্রতিষ্ঠান'}
          </h1>
          <p className="text-xs text-slate-600 font-medium">
            {institution.address_bn || institution.address || 'বাংলাদেশ'}
          </p>
          <div className="inline-block border border-slate-900 px-4 py-1 rounded my-1">
            <span className="text-sm font-bold text-slate-900">
              দৈনিক বিকল্প শিক্ষক দায়িত্ব বণ্টন তালিকা (Proxy Schedule)
            </span>
          </div>
          <div className="flex justify-between items-center text-xs font-bold pt-2 px-2">
            <div>তারিখ: {new Date().toLocaleDateString('bn-BD')}</div>
            <div>দিন: {DAY_BN_MAP[selectedDay] || 'নিয়মিত পাঠদান দিবস'}</div>
            <div>মোট বিকল্প ক্লাস: {tenantAssignments.length} টি</div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-400 text-center">
            <thead>
              <tr className="bg-slate-100 font-bold">
                <th className="border border-slate-400 p-2">ক্রম</th>
                <th className="border border-slate-400 p-2">পিরিয়ড ও সময়</th>
                <th className="border border-slate-400 p-2">শ্রেণি ও শাখা</th>
                <th className="border border-slate-400 p-2">পাঠ্য বিষয়</th>
                <th className="border border-slate-400 p-2">কক্ষ নং</th>
                <th className="border border-slate-400 p-2">মূল শিক্ষক (অনুপস্থিত)</th>
                <th className="border border-slate-400 p-2 bg-indigo-50">বিকল্প দায়িত্বপ্রাপ্ত শিক্ষক</th>
                <th className="border border-slate-400 p-2">স্বাক্ষর</th>
              </tr>
            </thead>
            <tbody>
              {tenantAssignments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="border border-slate-400 p-6 text-center text-slate-500 italic">
                    নির্বাচিত দিনের জন্য কোনো বিকল্প ক্লাস বরাদ্দ নেই।
                  </td>
                </tr>
              ) : (
                tenantAssignments.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="border border-slate-400 p-2 font-bold">{idx + 1}</td>
                    <td className="border border-slate-400 p-2">{item.period_time}</td>
                    <td className="border border-slate-400 p-2 font-bold">{item.class_name}</td>
                    <td className="border border-slate-400 p-2">{item.subject_name}</td>
                    <td className="border border-slate-400 p-2 font-bold">{item.room_number}</td>
                    <td className="border border-slate-400 p-2 text-rose-700">{item.original_teacher_name}</td>
                    <td className="border border-slate-400 p-2 font-black text-indigo-900 bg-indigo-50/50">
                      {item.substitute_teacher_name}
                    </td>
                    <td className="border border-slate-400 p-2 w-28"></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Notice Footer */}
        <div className="mt-6 text-xs text-slate-700 italic border-l-2 border-slate-700 pl-3">
          বিশেষ অনুরোধ: সম্মানিত {isMadrasa ? 'উস্তাদ ও শিক্ষকগণকে' : 'শিক্ষকগণকে'} নির্ধারিত সময়ের পূর্বেই সংশ্লিষ্ট শ্রেণিকক্ষে উপস্থিত হয়ে পাঠদান পরিচালনা করার জন্য অনুরোধ জানানো হলো।
        </div>

        {/* Signatures */}
        <div className="mt-14 flex justify-between items-end text-xs font-bold">
          <div className="text-center">
            <div className="w-32 border-b border-slate-800 pb-1 mb-1"></div>
            <span>রুটিন দায়িত্বপ্রাপ্ত শিক্ষক</span>
          </div>
          <div className="text-center">
            <div className="w-32 border-b border-slate-800 pb-1 mb-1"></div>
            <span>{isMadrasa ? 'সহকারী প্রধান শিক্ষক / নাযেম' : 'সহকারী প্রধান শিক্ষক / কো-অর্ডিনেটর'}</span>
          </div>
          <div className="text-center">
            <div className="w-32 border-b border-slate-800 pb-1 mb-1"></div>
            <span>{isMadrasa ? 'অধ্যক্ষ / মুহতামিম' : 'অধ্যক্ষ / প্রধান শিক্ষক'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
