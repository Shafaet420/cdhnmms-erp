import React from 'react';
import {
  CheckCircle2,
  CreditCard as CardIcon,
  Fingerprint,
  Sparkles,
} from 'lucide-react';
import { Institution, Student, Teacher } from '../../../types';

interface AttendanceBiometricTerminalProps {
  institution: Institution;
  students: Student[];
  teachers: Teacher[];
  classes: any[];
  selectedPunchType: 'student' | 'teacher';
  setSelectedPunchType: (type: 'student' | 'teacher') => void;
  selectedPersonForPunch: string;
  setSelectedPersonForPunch: (id: string) => void;
  punchSearchTerm: string;
  setPunchSearchTerm: (val: string) => void;
  isPunchingAnimation: boolean;
  onDevicePunch: (person: any, type: 'student' | 'teacher' | 'staff', method: 'Card' | 'Fingerprint') => void;
}

export const AttendanceBiometricTerminal: React.FC<AttendanceBiometricTerminalProps> = ({
  institution,
  students,
  teachers,
  classes,
  selectedPunchType,
  setSelectedPunchType,
  selectedPersonForPunch,
  setSelectedPersonForPunch,
  punchSearchTerm,
  setPunchSearchTerm,
  isPunchingAnimation,
  onDevicePunch,
}) => {
  const targetList: any[] = selectedPunchType === 'student' ? students : teachers;
  const activePerson: any =
    targetList.find((p) => p.id === (selectedPersonForPunch || targetList[0]?.id)) || targetList[0];

  const filteredList = targetList.filter((p: any) => {
    if (!punchSearchTerm) return true;
    const term = punchSearchTerm.toLowerCase();
    return (
      p.name_bn?.toLowerCase().includes(term) ||
      p.name_en?.toLowerCase().includes(term) ||
      p.student_id?.toLowerCase().includes(term) ||
      p.teacher_id?.toLowerCase().includes(term) ||
      (p.roll_no && String(p.roll_no).includes(term)) ||
      (p.mobile && p.mobile.includes(term))
    );
  });

  const [confirmRandomPunch, setConfirmRandomPunch] = React.useState(false);

  return (
    <div className="bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 text-white rounded-3xl p-6 border border-slate-700 shadow-xl space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-700/80 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
            <Fingerprint size={28} className={isPunchingAnimation ? 'animate-ping' : ''} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xl font-black text-white">লাইভ কার্ড পাঞ্চ ও ফিঙ্গারপ্রিন্ট স্টেশন</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Real-time Punch Station
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              কার্ড পাঞ্চ অথবা ফিঙ্গার দেওয়ার সাথে সাথে শিক্ষার্থী/অভিভাবক ও শিক্ষক পোর্টালে ইনস্ট্যান্ট নোটিফিকেশন পৌঁছে যায়
            </p>
          </div>
        </div>

        {confirmRandomPunch ? (
          <div className="flex items-center gap-2 bg-amber-950/60 border border-amber-500/50 px-3 py-2 rounded-xl">
            <span className="text-[11px] text-amber-200 font-semibold">র‍্যান্ডম হাজিরা রেকর্ড হবে — নিশ্চিত?</span>
            <button
              type="button"
              onClick={() => {
                setConfirmRandomPunch(false);
                if (targetList.length > 0) {
                  const randomPerson = targetList[Math.floor(Math.random() * targetList.length)];
                  const randomMethod = Math.random() > 0.5 ? 'Card' : 'Fingerprint';
                  onDevicePunch(randomPerson, selectedPunchType, randomMethod);
                }
              }}
              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] rounded-lg cursor-pointer"
            >
              নিশ্চিত করুন
            </button>
            <button
              type="button"
              onClick={() => setConfirmRandomPunch(false)}
              className="px-2.5 py-1 bg-slate-700 hover:bg-slate-600 text-white font-bold text-[11px] rounded-lg cursor-pointer"
            >
              বাতিল
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={targetList.length === 0}
            onClick={() => setConfirmRandomPunch(true)}
            className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl shadow-lg flex items-center gap-2 transition-all transform active:scale-95 disabled:opacity-40 cursor-pointer"
          >
            <Sparkles size={16} />
            <span>⚡ র‍্যান্ডম লাইভ পাঞ্চ টেস্ট (Instant Live Punch)</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Person Selector */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2 bg-slate-800/80 p-1 rounded-xl border border-slate-700 w-full sm:w-fit max-w-full overflow-x-auto no-scrollbar">
            <button
              onClick={() => {
                setSelectedPunchType('student');
                setSelectedPersonForPunch('');
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                selectedPunchType === 'student'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              শিক্ষার্থী (Students)
            </button>
            <button
              onClick={() => {
                setSelectedPunchType('teacher');
                setSelectedPersonForPunch('');
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                selectedPunchType === 'teacher'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              শিক্ষক ও কর্মকর্তা (Teachers)
            </button>
          </div>

          <div className="relative">
            <input
              type="text"
              placeholder="নাম, রোল অথবা মোবাইল নম্বর দিয়ে সার্চ করুন..."
              value={punchSearchTerm}
              onChange={(e) => setPunchSearchTerm(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-medium"
            />
          </div>

          <div className="max-h-60 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
            {filteredList.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 bg-slate-800/40 rounded-2xl border border-dashed border-slate-700">
                কোনো সদস্য পাওয়া যায়নি
              </div>
            ) : (
            filteredList.map((person: any) => {
              const isSelected =
                (selectedPersonForPunch || (selectedPunchType === 'student' ? students[0]?.id : teachers[0]?.id)) ===
                person.id;
              const primaryId =
                selectedPunchType === 'student' ? `রোল: ${person.roll_no}` : person.designation || 'শিক্ষক';
              const subId =
                selectedPunchType === 'student'
                  ? classes.find((c) => c.id === person.class_id)?.name_bn || classes[0]?.name_bn || 'প্রযোজ্য শ্রেণি'
                  : person.teacher_id || 'টিচার আইডি';

              return (
                <div
                  key={person.id}
                  onClick={() => setSelectedPersonForPunch(person.id)}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-emerald-950/40 border-emerald-500 ring-1 ring-emerald-500'
                      : 'bg-slate-800/40 border-slate-700/60 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {person.photo_url ? (
                      <img
                        src={person.photo_url}
                        alt={person.name_bn}
                        className="w-10 h-10 rounded-xl object-cover border border-slate-600"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-slate-700 text-emerald-400 font-bold flex items-center justify-center text-sm">
                        {(person.name_bn || '?').charAt(0)}
                      </div>
                    )}
                    <div>
                      <p className="font-bold text-sm text-white">{person.name_bn}</p>
                      <p className="text-xs text-slate-400">
                        <span className="font-semibold text-emerald-400">{primaryId}</span> • {subId}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDevicePunch(person, selectedPunchType, 'Card');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600/30 hover:bg-emerald-600 text-emerald-300 hover:text-white text-xs font-bold transition-colors flex items-center gap-1 border border-emerald-500/30"
                      title="কার্ড পাঞ্চ"
                    >
                      <CardIcon size={13} />
                      <span>কার্ড</span>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDevicePunch(person, selectedPunchType, 'Fingerprint');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-teal-600/30 hover:bg-teal-600 text-teal-300 hover:text-white text-xs font-bold transition-colors flex items-center gap-1 border border-teal-500/30"
                      title="ফিঙ্গারপ্রিন্ট রিড"
                    >
                      <Fingerprint size={13} />
                      <span>ফিঙ্গার</span>
                    </button>
                  </div>
                </div>
              );
            })
            )}
          </div>
        </div>

        {/* Right: Active Biometric Hardware Card Terminal */}
        <div className="lg:col-span-5 bg-slate-800/90 rounded-2xl p-5 border border-slate-700 space-y-4">
          {!activePerson ? (
            <div className="text-slate-400 text-sm">কোনো ব্যক্তি পাওয়া যায়নি</div>
          ) : (
            (() => {
              const targetClass =
                selectedPunchType === 'student'
                  ? classes.find((c) => c.id === activePerson.class_id)?.name_bn || '১ম শ্রেণি'
                  : activePerson.designation || 'শিক্ষক';
              const rfidTag = `RFID-${institution.current_session || new Date().getFullYear()}-${(
                activePerson.student_id ||
                activePerson.teacher_id ||
                '001'
              ).slice(-4)}`;

              return (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-700 pb-3">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      নির্বাচিত ব্যক্তি ও স্মার্ট কার্ড
                    </span>
                    <span className="text-[11px] font-mono text-emerald-400 font-bold bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-800">
                      {rfidTag}
                    </span>
                  </div>

                  <div className="flex items-center gap-3.5 bg-slate-900/60 p-3 rounded-xl border border-slate-700/80">
                    {activePerson.photo_url ? (
                      <img
                        src={activePerson.photo_url}
                        alt={activePerson.name_bn}
                        className="w-12 h-12 rounded-xl object-cover border border-emerald-500/50"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-emerald-900/50 text-emerald-300 font-black text-base flex items-center justify-center border border-emerald-700">
                        {(activePerson.name_bn || '?').charAt(0)}
                      </div>
                    )}
                    <div>
                      <h4 className="font-extrabold text-base text-white">{activePerson.name_bn}</h4>
                      <p className="text-xs text-slate-300">
                        {selectedPunchType === 'student'
                          ? `রোল: ${activePerson.roll_no} • ${targetClass}`
                          : targetClass}
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                        মোবাইল: {activePerson.guardian_mobile || activePerson.mobile}
                      </p>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-900/90 rounded-xl border border-dashed border-slate-700 space-y-2 text-center">
                    <p className="text-xs text-slate-400">
                      ডিভাইস সেন্সরে কার্ড স্পর্শ করুন অথবা ফিঙ্গার স্ক্যানার প্রেস করুন:
                    </p>
                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        onClick={() => onDevicePunch(activePerson, selectedPunchType, 'Card')}
                        className="py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex flex-col items-center justify-center gap-1.5 shadow-md transition-all active:scale-95"
                      >
                        <CardIcon size={20} />
                        <span>💳 কার্ড পাঞ্চ করুন (Tap Card)</span>
                      </button>
                      <button
                        onClick={() => onDevicePunch(activePerson, selectedPunchType, 'Fingerprint')}
                        className="py-3 px-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs flex flex-col items-center justify-center gap-1.5 shadow-md transition-all active:scale-95"
                      >
                        <Fingerprint size={20} />
                        <span>👆 ফিঙ্গারপ্রিন্ট রিড (Scan)</span>
                      </button>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400 bg-slate-900/40 p-2.5 rounded-xl border border-slate-700/50 flex items-start gap-2">
                    <CheckCircle2 size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      পাঞ্চ করার সাথে সাথে{' '}
                      <strong>{selectedPunchType === 'student' ? 'শিক্ষার্থী ও অভিভাবক' : 'শিক্ষক'}</strong> পোর্টালে
                      ও ডিভাইসে সরাসরি নোটিফিকেশন যাবে (স্বয়ংক্রিয় এসএমএস বন্ধ)।
                    </span>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );
};
