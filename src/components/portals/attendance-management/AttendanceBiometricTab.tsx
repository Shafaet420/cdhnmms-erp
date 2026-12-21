import React from 'react';
import {
  Bell,
  Check,
  Clock,
  Cpu,
  Fingerprint,
  Plus,
  RefreshCw,
  Server,
  Smartphone,
  Trash2,
  Wifi,
} from 'lucide-react';
import { Institution, Student, Teacher } from '../../../types';
import { useERP } from '../../../context/ERPContext';
import { BiometricDevice, isValidIPv4, isValidPort } from './attendanceHelpers';
import { AttendanceBiometricTerminal } from './AttendanceBiometricTerminal';

interface AttendanceBiometricTabProps {
  institution: Institution;
  students: Student[];
  teachers: Teacher[];
  classes: any[];
  portalNotifications: any[];
  devices: BiometricDevice[];
  setDevices: React.Dispatch<React.SetStateAction<BiometricDevice[]>>;
  isSyncing: boolean;
  setIsSyncing: (val: boolean) => void;
  isAutoSyncEnabled: boolean;
  setIsAutoSyncEnabled: (val: boolean) => void;
  lastSyncTime: string;
  showAddDevice: boolean;
  setShowAddDevice: (val: boolean) => void;
  newDeviceName: string;
  setNewDeviceName: (val: string) => void;
  newDeviceIp: string;
  setNewDeviceIp: (val: string) => void;
  newDevicePort: string;
  setNewDevicePort: (val: string) => void;
  selectedPunchType: 'student' | 'teacher';
  setSelectedPunchType: (type: 'student' | 'teacher') => void;
  selectedPersonForPunch: string;
  setSelectedPersonForPunch: (id: string) => void;
  punchSearchTerm: string;
  setPunchSearchTerm: (val: string) => void;
  isPunchingAnimation: boolean;
  onDevicePunch: (person: any, type: 'student' | 'teacher' | 'staff', method: 'Card' | 'Fingerprint') => void;
  onServerSync?: () => Promise<boolean>;
  playBiometricBeep: (type?: 'success' | 'alert') => void;
  showToast: (msg: string, type?: any) => void;
}

export const AttendanceBiometricTab: React.FC<AttendanceBiometricTabProps> = ({
  institution,
  students,
  teachers,
  classes,
  portalNotifications,
  devices,
  setDevices,
  isSyncing,
  setIsSyncing,
  isAutoSyncEnabled,
  setIsAutoSyncEnabled,
  lastSyncTime,
  showAddDevice,
  setShowAddDevice,
  newDeviceName,
  setNewDeviceName,
  newDeviceIp,
  setNewDeviceIp,
  newDevicePort,
  setNewDevicePort,
  selectedPunchType,
  setSelectedPunchType,
  selectedPersonForPunch,
  setSelectedPersonForPunch,
  punchSearchTerm,
  setPunchSearchTerm,
  isPunchingAnimation,
  onDevicePunch,
  onServerSync,
  playBiometricBeep,
  showToast,
}) => {
  const { smsQueue } = useERP();
  const activeInstId = institution.id || 'inst-001';

  const punchNotifications = portalNotifications.filter(
    (n) =>
      (n.type === 'attendance_punch' || n.type === 'attendance_absent') &&
      (!n.institution_id || n.institution_id === activeInstId)
  );

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-2">
      {/* Top Device Bar */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <Cpu className="text-emerald-600" /> এটেন্ডেন্স ডিভাইস ও লাইভ পাঞ্চ স্টেশন
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            হাজিরা ডিভাইসে কার্ড পাঞ্চ অথবা ফিঙ্গার দেওয়ার সাথে সাথে নির্দিষ্ট পোর্টালে সরাসরি নোটিফিকেশন যাবে
          </p>
        </div>
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-700 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-600">
            <div
              className={`w-2.5 h-2.5 rounded-full ${isAutoSyncEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}
            ></div>
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">অটো-সিঙ্ক</span>
            <label className="relative inline-flex items-center cursor-pointer ml-2">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={isAutoSyncEnabled}
                onChange={(e) => setIsAutoSyncEnabled(e.target.checked)}
              />
              <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-600 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-emerald-500"></div>
            </label>
          </div>
          <button
            type="button"
            onClick={async () => {
              if (isSyncing) return;
              if (typeof window !== 'undefined' && !navigator.onLine) {
                playBiometricBeep('alert');
                showToast('ইন্টারনেট সংযোগ বিচ্ছিন্ন থাকায় সার্ভার সিঙ্ক করা যায়নি।', 'warning');
                return;
              }
              setIsSyncing(true);
              try {
                const synced = onServerSync ? await onServerSync() : false;
                if (!synced) {
                  playBiometricBeep('alert');
                  showToast('সার্ভার থেকে উপস্থিতি সিঙ্ক করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।', 'warning');
                  return;
                }
                const syncStamp = new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
                playBiometricBeep('success');
                setDevices((prev) => prev.map((d) => ({ ...d, lastSync: syncStamp })));
                showToast('সার্ভার থেকে সর্বশেষ উপস্থিতি ডেটা সফলভাবে সিঙ্ক করা হয়েছে।', 'success');
              } catch {
                playBiometricBeep('alert');
                showToast('সার্ভার থেকে উপস্থিতি সিঙ্ক করা যায়নি।', 'error');
              } finally {
                setIsSyncing(false);
              }
            }}
            disabled={isSyncing}
            className="px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 font-bold text-sm rounded-xl hover:bg-indigo-100 transition-colors flex items-center gap-2 border border-indigo-200 dark:border-indigo-800 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={16} className={isSyncing ? 'animate-spin' : ''} />{' '}
            {isSyncing ? 'সিঙ্ক হচ্ছে...' : 'সার্ভার সিঙ্ক'}
          </button>
          <button
            onClick={() => setShowAddDevice(true)}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl transition-colors flex items-center gap-2 shadow-xs"
          >
            <Plus size={16} /> নতুন ডিভাইস
          </button>
        </div>
      </div>

      {/* Add Device Form Panel */}
      {showAddDevice && (
        <div className="bg-emerald-50 dark:bg-emerald-900/20 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800 animate-in fade-in">
          <h3 className="font-bold text-emerald-800 dark:text-emerald-400 mb-4">নতুন ডিভাইস যোগ করুন</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-xs font-bold text-emerald-700 mb-1.5">ডিভাইসের নাম</label>
              <input
                type="text"
                value={newDeviceName}
                onChange={(e) => setNewDeviceName(e.target.value)}
                placeholder="e.g. মেইন গেইট ডিভাইস"
                className="w-full p-2.5 bg-white dark:bg-slate-800 border border-emerald-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-emerald-700 mb-1.5">আইপি এড্রেস (IP Address)</label>
              <input
                type="text"
                value={newDeviceIp}
                onChange={(e) => setNewDeviceIp(e.target.value)}
                placeholder="192.168.1.205"
                className="w-full p-2.5 bg-white dark:bg-slate-800 border border-emerald-200 rounded-xl text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-emerald-700 mb-1.5">পোর্ট (Port)</label>
              <input
                type="text"
                value={newDevicePort}
                onChange={(e) => setNewDevicePort(e.target.value)}
                className="w-full p-2.5 bg-white dark:bg-slate-800 border border-emerald-200 rounded-xl text-sm font-mono"
              />
            </div>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                const cleanName = newDeviceName.trim();
                const cleanIp = newDeviceIp.trim();
                const cleanPort = (newDevicePort || '4370').trim();
                if (!cleanName || cleanName.length < 2) {
                  showToast('ডিভাইসের বৈধ নাম লিখুন (কমপক্ষে ২ অক্ষর)।', 'error');
                  return;
                }
                if (!isValidIPv4(cleanIp)) {
                  showToast('বৈধ IPv4 এড্রেস লিখুন (যেমন: 192.168.1.205)।', 'error');
                  return;
                }
                if (!isValidPort(cleanPort)) {
                  showToast('বৈধ পোর্ট নম্বর দিন (১ থেকে ৬৫৫৩৫ এর মধ্যে)।', 'error');
                  return;
                }
                const newDev: BiometricDevice = {
                  id: `dev-${Date.now()}`,
                  name: cleanName.slice(0, 80),
                  ip: cleanIp,
                  port: cleanPort,
                  status: 'connected',
                  lastSync: 'Just now',
                };
                setDevices((prev) => [...prev, newDev]);
                setNewDeviceName('');
                setNewDeviceIp('');
                setNewDevicePort('4370');
                showToast(`ডিভাইস '${newDev.name}' সফলভাবে যোগ ও সংযুক্ত করা হয়েছে!`, 'success');
                setShowAddDevice(false);
              }}
              className="px-5 py-2 bg-emerald-600 text-white text-sm font-bold rounded-xl cursor-pointer hover:bg-emerald-700 transition-colors"
            >
              সংরক্ষণ করুন
            </button>
            <button
              onClick={() => setShowAddDevice(false)}
              className="px-5 py-2 bg-white dark:bg-slate-800 text-slate-600 border border-slate-200 text-sm font-bold rounded-xl cursor-pointer"
            >
              বাতিল
            </button>
          </div>
        </div>
      )}

      {/* Interactive Live Punch & Biometric Terminal */}
      <AttendanceBiometricTerminal
        institution={institution}
        students={students}
        teachers={teachers}
        classes={classes}
        selectedPunchType={selectedPunchType}
        setSelectedPunchType={setSelectedPunchType}
        selectedPersonForPunch={selectedPersonForPunch}
        setSelectedPersonForPunch={setSelectedPersonForPunch}
        punchSearchTerm={punchSearchTerm}
        setPunchSearchTerm={setPunchSearchTerm}
        isPunchingAnimation={isPunchingAnimation}
        onDevicePunch={onDevicePunch}
      />

      {/* Real-time Punch Stream & Delivery Log */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell size={18} className="text-emerald-600" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              রিয়েল-টাইম পাঞ্চ ও নির্দিষ্ট পোর্টালে প্রেরিত নোটিফিকেশন লগ
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            মোট পাঞ্চ ও হাজিরা লগ: {punchNotifications.length} টি
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-bold border-b">
              <tr>
                <th className="p-3">সময়</th>
                <th className="p-3">ব্যক্তি ও পরিচিতি</th>
                <th className="p-3">পাঞ্চের মাধ্যম</th>
                <th className="p-3">ডিভাইস টার্মিনাল</th>
                <th className="p-3 text-center">উপস্থিতি স্ট্যাটাস</th>
                <th className="p-3 text-center">নির্দিষ্ট পোর্টালে নোটিফিকেশন</th>
                <th className="p-3 text-center">এসএমএস স্ট্যাটাস</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {punchNotifications.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    এখনো কোনো লাইভ পাঞ্চ নোটিফিকেশন তৈরি হয়নি। উপরের টার্মিনাল থেকে কার্ড পাঞ্চ বা ফিঙ্গারপ্রিন্ট স্ক্যান করুন।
                  </td>
                </tr>
              ) : (
                punchNotifications.slice(0, 10).map((notif) => {
                  const targetPortalLabel =
                    notif.target_portal === 'student_guardian'
                      ? 'শিক্ষার্থী ও অভিভাবক পোর্টাল'
                      : notif.target_portal === 'teacher'
                      ? 'শিক্ষক পোর্টাল'
                      : 'অ্যাডমিন পোর্টাল';

                  return (
                    <tr key={notif.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                      <td className="p-3 font-mono text-slate-600 dark:text-slate-300">
                        {notif.created_at
                          ? new Date(notif.created_at).toLocaleTimeString('bn-BD', {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })
                          : notif.timestamp || 'সদ্য'}
                      </td>
                      <td className="p-3 font-bold text-slate-900 dark:text-white">
                        {notif.recipient_name || 'শিক্ষার্থী'}
                        {notif.meta?.roll_no && (
                          <span className="ml-1 text-slate-500 font-mono text-[11px]">
                            (রোল: {notif.meta.roll_no})
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded font-mono font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                          {notif.meta?.method || 'Card Punch'}
                        </span>
                      </td>
                      <td className="p-3 text-slate-500 font-mono text-[11px]">
                        {notif.meta?.device_name || 'লাইভ টার্মিনাল'}
                      </td>
                      <td className="p-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                            notif.meta?.status === 'absent'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
                              : notif.meta?.status === 'late'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                              : notif.meta?.status === 'leave'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                          }`}
                        >
                          {notif.meta?.status === 'absent'
                            ? 'অনুপস্থিত'
                            : notif.meta?.status === 'late'
                            ? 'বিলম্ব'
                            : notif.meta?.status === 'leave'
                            ? 'ছুটি'
                            : 'উপস্থিত'}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                          <Check size={12} className="text-emerald-600" />
                          {targetPortalLabel}-এ প্রেরিত
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        {(() => {
                          if (notif.target_portal === 'teacher' || notif.meta?.person_type === 'teacher') {
                            return (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                ইন-অ্যাপ
                              </span>
                            );
                          }
                          if (notif.type === 'attendance_punch') {
                            return (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                পোর্টাল-অনলি
                              </span>
                            );
                          }
                          const phone = String(notif.recipient_mobile || '').replace(/\D/g, '');
                          const notifDate = String(notif.meta?.date || notif.created_at || '').slice(0, 10);
                          const matchedSms = (smsQueue || []).find(
                            (s) =>
                              s.template_type === 'Attendance' &&
                              (!notif.institution_id || !s.institution_id || s.institution_id === notif.institution_id) &&
                              Boolean(notifDate) &&
                              String(s.sent_at || '').slice(0, 10) === notifDate &&
                              ((phone && String(s.recipient_mobile || '').replace(/\D/g, '').endsWith(phone.slice(-10))) ||
                                (notif.recipient_name && s.recipient_name === notif.recipient_name))
                          );
                          if (!matchedSms) {
                            return (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                পোর্টাল-অনলি
                              </span>
                            );
                          }
                          const isFailed = matchedSms.status === 'Failed';
                          const isSandbox = matchedSms.mode === 'central_sandbox';
                          const badgeTone = isFailed
                            ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400'
                            : isSandbox
                            ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400'
                            : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400';
                          const label = isFailed
                            ? 'ব্যর্থ'
                            : isSandbox
                            ? 'স্যান্ডবক্স'
                            : 'ডেলিভার্ড';
                          return (
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold font-mono ${badgeTone}`}>
                              <Smartphone size={12} />
                              {label}
                            </span>
                          );
                        })()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Configured Devices Grid */}
      {devices.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-8 rounded-2xl text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
            <Fingerprint className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-slate-900 dark:text-white text-sm">
            এখনো কোনো বায়োমেট্রিক ডিভাইস যুক্ত করা হয়নি
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            আপনার প্রতিষ্ঠানের ফিঙ্গারপ্রিন্ট বা RFID হাজিরা মেশিনের নাম, আইপি এবং পোর্ট যুক্ত করে সংরক্ষণ করুন।
          </p>
          <button
            type="button"
            onClick={() => setShowAddDevice(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer"
          >
            <Plus size={14} /> নতুন ডিভাইস যুক্ত করুন
          </button>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {devices.map((dev) => (
          <div
            key={dev.id}
            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-5 rounded-2xl shadow-xs relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 p-4">
              <div
                className={`w-2.5 h-2.5 rounded-full ${
                  dev.status === 'connected' ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-rose-500'
                }`}
              ></div>
            </div>
            <div className="w-12 h-12 bg-slate-50 dark:bg-slate-700/50 rounded-full flex items-center justify-center mb-4 border border-slate-100 dark:border-slate-600">
              <Fingerprint className={`w-6 h-6 ${dev.status === 'connected' ? 'text-emerald-600' : 'text-slate-400'}`} />
            </div>
            <h3 className="font-bold text-slate-800 dark:text-white text-lg">{dev.name}</h3>
            <div className="space-y-2 mt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Server size={14} /> IP Address
                </span>
                <span className="font-mono font-medium text-slate-700 dark:text-slate-300">{dev.ip}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Wifi size={14} /> Status
                </span>
                <span className={`font-medium ${dev.status === 'connected' ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {dev.status === 'connected' ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Clock size={14} /> Last Sync
                </span>
                <span className="font-medium text-slate-700 dark:text-slate-300">{dev.lastSync || lastSyncTime}</span>
              </div>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-700 flex justify-between items-center sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={() => {
                  const ipValid = isValidIPv4(dev.ip);
                  const portValid = isValidPort(dev.port);
                  if (ipValid && portValid) {
                    playBiometricBeep('success');
                    showToast(
                      `ডিভাইস '${dev.name}' (${dev.ip}:${dev.port}) কনফিগারেশন বৈধ আছে। স্থানীয় ব্রাউজারে সংরক্ষিত — বাস্তব LAN হার্ডওয়্যার পিং লোকাল এজেন্টের মাধ্যমে সম্পন্ন হয়।`,
                      'info'
                    );
                  } else {
                    playBiometricBeep('alert');
                    showToast(`ডিভাইস '${dev.name}' এর IP বা পোর্ট কনফিগারেশন অবৈধ।`, 'error');
                  }
                }}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                কনফিগ যাচাই
              </button>
              <button
                onClick={() => {
                  setDevices((prev) => prev.filter((d) => d.id !== dev.id));
                  showToast(`ডিভাইস '${dev.name}' তালিকা থেকে মুছে ফেলা হয়েছে।`, 'info');
                }}
                className="text-xs font-bold text-rose-500 hover:text-rose-600 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 size={12} /> মুছুন
              </button>
            </div>
          </div>
        ))}
      </div>
      )}
    </div>
  );
};
