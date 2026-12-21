import React from 'react';
import { Bus, Home, X } from 'lucide-react';
import { Student } from '../../../types';
import { HostelRoom, TransportRoute } from './futureModulesHelpers';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

export const TransportAllotmentModal: React.FC<{
  route: TransportRoute | null;
  students: Student[];
  allotStudentId: string;
  setAllotStudentId: (id: string) => void;
  onClose: () => void;
  onConfirm: (route: TransportRoute, studentName: string) => void | Promise<void>;
}> = ({ route, students, allotStudentId, setAllotStudentId, onClose, onConfirm }) => {
  const { isSubmitting, runWithLock } = useSubmitLock();

  if (!route) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Bus className="w-4 h-4 text-amber-600" />
            <span>পরিবহন আসন বরাদ্দ (Transport Seat Allotment)</span>
          </h3>
          <button type="button" disabled={isSubmitting} onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-100 disabled:opacity-50">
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
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              type="button"
              isSubmitting={isSubmitting}
              label="বরাদ্দ নিশ্চিত করুন"
              loadingLabel="সংরক্ষণ হচ্ছে..."
              onClick={() => {
                void runWithLock(() => {
                  const std = students.find((s) => s.id === allotStudentId) || students[0];
                  return onConfirm(route, std?.name_bn || 'শিক্ষার্থী');
                });
              }}
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
            />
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
  onConfirm: (room: HostelRoom, studentName: string) => void | Promise<void>;
}> = ({ room, students, allotStudentId, setAllotStudentId, onClose, onConfirm }) => {
  const { isSubmitting, runWithLock } = useSubmitLock();

  if (!room) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Home className="w-4 h-4 text-emerald-600" />
            <span>ছাত্রাবাস / হোস্টেল সিট বরাদ্দ (Hostel Room Allotment)</span>
          </h3>
          <button type="button" disabled={isSubmitting} onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-100 disabled:opacity-50">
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
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              type="button"
              isSubmitting={isSubmitting}
              label="বরাদ্দ নিশ্চিত করুন"
              loadingLabel="সংরক্ষণ হচ্ছে..."
              onClick={() => {
                void runWithLock(() => {
                  const std = students.find((s) => s.id === allotStudentId) || students[0];
                  return onConfirm(room, std?.name_bn || 'শিক্ষার্থী');
                });
              }}
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export const AddTransportRouteModal: React.FC<{
  isOpen: boolean;
  existingCount: number;
  onClose: () => void;
  onAddRoute: (route: TransportRoute) => void | Promise<void>;
}> = ({ isOpen, existingCount, onClose, onAddRoute }) => {
  const { isSubmitting, runWithLock } = useSubmitLock();
  const [routeTitle, setRouteTitle] = React.useState('');
  const [vehicleNo, setVehicleNo] = React.useState('');
  const [driverName, setDriverName] = React.useState('');
  const [driverPhone, setDriverPhone] = React.useState('');
  const [pickupText, setPickupText] = React.useState('');
  const [monthlyFare, setMonthlyFare] = React.useState('800');
  const [capacity, setCapacity] = React.useState('30');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeTitle.trim() || !vehicleNo.trim() || !driverName.trim()) return;
    await runWithLock(async () => {
      const points = pickupText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await onAddRoute({
        id: `TR-${String(existingCount + 1).padStart(2, '0')}-${Date.now().toString().slice(-3)}`,
        routeTitle: routeTitle.trim(),
        vehicleNo: vehicleNo.trim(),
        driverName: driverName.trim(),
        driverPhone: driverPhone.trim() || 'নির্ধারিত নয়',
        pickupPoints: points.length > 0 ? points : ['প্রধান ফটক'],
        monthlyFare: Math.max(0, Number(monthlyFare) || 0),
        totalStudents: 0,
        capacity: Math.max(1, Number(capacity) || 30),
        allottedStudentIds: [],
      });
      setRouteTitle('');
      setVehicleNo('');
      setDriverName('');
      setDriverPhone('');
      setPickupText('');
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Bus className="w-4 h-4 text-amber-600" />
            <span>নতুন পরিবহন রুট যোগ করুন</span>
          </h3>
          <button type="button" disabled={isSubmitting} onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer disabled:opacity-50">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">রুটের শিরোনাম *</label>
            <input
              type="text"
              required
              value={routeTitle}
              onChange={(e) => setRouteTitle(e.target.value)}
              placeholder="যেমন: সদর রোড - মেইন ক্যাম্পাস"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">গাড়ি নং *</label>
              <input
                type="text"
                required
                value={vehicleNo}
                onChange={(e) => setVehicleNo(e.target.value)}
                placeholder="যেমন: ঢাকা মেট্রো-ছ ১১-১২৩৪"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">চালকের নাম *</label>
              <input
                type="text"
                required
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder="চালকের পূর্ণ নাম"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-bold mb-1">চালকের ফোন</label>
              <input
                type="text"
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">মাসিক ভাড়া (৳)</label>
              <input
                type="number"
                min={0}
                value={monthlyFare}
                onChange={(e) => setMonthlyFare(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">মোট আসন</label>
              <input
                type="number"
                min={1}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold mb-1">স্টপেজসমূহ (কমা দিয়ে লিখুন)</label>
            <input
              type="text"
              value={pickupText}
              onChange={(e) => setPickupText(e.target.value)}
              placeholder="যেমন: বাজার মোড়, স্টেশন রোড, প্রধান গেট"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
            <button type="button" disabled={isSubmitting} onClick={onClose} className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer disabled:opacity-50">
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isSubmitting}
              label="রুট সংরক্ষণ করুন"
              loadingLabel="সংরক্ষণ হচ্ছে..."
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
            />
          </div>
        </form>
      </div>
    </div>
  );
};

export const AddHostelRoomModal: React.FC<{
  isOpen: boolean;
  existingCount: number;
  defaultBuilding: string;
  defaultSupervisor: string;
  defaultPhone: string;
  onClose: () => void;
  onAddRoom: (room: HostelRoom) => void | Promise<void>;
}> = ({ isOpen, existingCount, defaultBuilding, defaultSupervisor, defaultPhone, onClose, onAddRoom }) => {
  const { isSubmitting, runWithLock } = useSubmitLock();
  const [buildingName, setBuildingName] = React.useState(defaultBuilding);
  const [roomNo, setRoomNo] = React.useState('');
  const [floor, setFloor] = React.useState('১ম তলা');
  const [capacity, setCapacity] = React.useState('6');
  const [monthlyCharge, setMonthlyCharge] = React.useState('3500');
  const [supervisor, setSupervisor] = React.useState(defaultSupervisor);
  const [phone, setPhone] = React.useState(defaultPhone);

  React.useEffect(() => {
    if (isOpen) {
      if (!buildingName) setBuildingName(defaultBuilding);
      if (!supervisor) setSupervisor(defaultSupervisor);
      if (!phone) setPhone(defaultPhone);
    }
  }, [isOpen, defaultBuilding, defaultSupervisor, defaultPhone]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomNo.trim() || !buildingName.trim()) return;
    await runWithLock(async () => {
      await onAddRoom({
        id: `HST-${String(existingCount + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`,
        buildingName: buildingName.trim(),
        roomNo: roomNo.trim(),
        floor: floor.trim() || '১ম তলা',
        capacity: Math.max(1, Number(capacity) || 6),
        allottedStudents: 0,
        monthlyCharge: Math.max(0, Number(monthlyCharge) || 0),
        supervisor: supervisor.trim() || 'হোস্টেল সুপার',
        phone: phone.trim() || 'নির্ধারিত নয়',
        allottedStudentIds: [],
      });
      setRoomNo('');
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Home className="w-4 h-4 text-emerald-600" />
            <span>নতুন হোস্টেল / ছাত্রাবাস কক্ষ যোগ করুন</span>
          </h3>
          <button type="button" disabled={isSubmitting} onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer disabled:opacity-50">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">ভবনের নাম *</label>
            <input
              type="text"
              required
              value={buildingName}
              onChange={(e) => setBuildingName(e.target.value)}
              placeholder="যেমন: ছাত্রাবাস ভবন ১"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">কক্ষ নম্বর *</label>
              <input
                type="text"
                required
                value={roomNo}
                onChange={(e) => setRoomNo(e.target.value)}
                placeholder="যেমন: ১০১"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">তলা</label>
              <input
                type="text"
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                placeholder="যেমন: ১ম তলা"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">মোট সিট সংখ্যা</label>
              <input
                type="number"
                min={1}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">মাসিক চার্জ (৳)</label>
              <input
                type="number"
                min={0}
                value={monthlyCharge}
                onChange={(e) => setMonthlyCharge(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">তত্ত্বাবধায়ক</label>
              <input
                type="text"
                value={supervisor}
                onChange={(e) => setSupervisor(e.target.value)}
                placeholder="সুপারের নাম"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">ফোন নম্বর</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
            <button type="button" disabled={isSubmitting} onClick={onClose} className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer disabled:opacity-50">
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isSubmitting}
              label="কক্ষ সংরক্ষণ করুন"
              loadingLabel="সংরক্ষণ হচ্ছে..."
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
            />
          </div>
        </form>
      </div>
    </div>
  );
};

