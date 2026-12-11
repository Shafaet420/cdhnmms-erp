import React from 'react';
import { Bus, Home, X } from 'lucide-react';
import { Student } from '../../../types';
import { HostelRoom, TransportRoute } from './futureModulesHelpers';

export const TransportAllotmentModal: React.FC<{
  route: TransportRoute | null;
  students: Student[];
  allotStudentId: string;
  setAllotStudentId: (id: string) => void;
  onClose: () => void;
  onConfirm: (route: TransportRoute, studentName: string) => void;
}> = ({ route, students, allotStudentId, setAllotStudentId, onClose, onConfirm }) => {
  if (!route) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Bus className="w-4 h-4 text-amber-600" />
            <span>পরিবহন আসন বরাদ্দ (Transport Seat Allotment)</span>
          </h3>
          <button onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 bg-amber-50 dark:bg-amber-950/60 rounded-xl space-y-1 text-xs">
          <div className="font-bold text-amber-900 dark:text-amber-300">{route.routeTitle}</div>
          <div className="text-slate-500">
            গাড়ি নং: {route.vehicleNo} | চালক: {route.driverName}
          </div>
          <div className="text-emerald-700 font-bold">
            মাসিক ভাড়া: ৳{route.monthlyFare} | ধারণক্ষমতা: {route.totalStudents}/{route.capacity}
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">শিক্ষার্থী নির্বাচন করুন *</label>
            <select
              value={allotStudentId}
              onChange={(e) => setAllotStudentId(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name_bn} (রোল: {s.roll_no} | {s.student_id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold mb-1">পিকআপ পয়েন্ট</label>
            <select className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium">
              {route.pickupPoints.map((pt, idx) => (
                <option key={idx} value={pt}>
                  {pt}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100"
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={() => {
                const std = students.find((s) => s.id === allotStudentId) || students[0];
                onConfirm(route, std?.name_bn || 'শিক্ষার্থী');
              }}
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
            >
              বরাদ্দ নিশ্চিত করুন
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const HostelAllotmentModal: React.FC<{
  room: HostelRoom | null;
  students: Student[];
  allotStudentId: string;
  setAllotStudentId: (id: string) => void;
  onClose: () => void;
  onConfirm: (room: HostelRoom, studentName: string) => void;
}> = ({ room, students, allotStudentId, setAllotStudentId, onClose, onConfirm }) => {
  if (!room) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Home className="w-4 h-4 text-emerald-600" />
            <span>ছাত্রাবাস / হোস্টেল সিট বরাদ্দ (Hostel Room Allotment)</span>
          </h3>
          <button onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 rounded-xl space-y-1 text-xs">
          <div className="font-bold text-emerald-900 dark:text-emerald-300">
            {room.buildingName} - কক্ষ নং {room.roomNo} ({room.floor})
          </div>
          <div className="text-slate-500">
            তত্ত্বাবধায়ক: {room.supervisor} ({room.phone})
          </div>
          <div className="text-emerald-700 font-bold">
            মাসিক বোর্ডিং চার্জ: ৳{room.monthlyCharge} | খালি সিট: {room.capacity - room.allottedStudents} টি
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">শিক্ষার্থী নির্বাচন করুন *</label>
            <select
              value={allotStudentId}
              onChange={(e) => setAllotStudentId(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name_bn} (রোল: {s.roll_no} | {s.student_id})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100"
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={() => {
                const std = students.find((s) => s.id === allotStudentId) || students[0];
                onConfirm(room, std?.name_bn || 'শিক্ষার্থী');
              }}
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
            >
              বরাদ্দ নিশ্চিত করুন
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
