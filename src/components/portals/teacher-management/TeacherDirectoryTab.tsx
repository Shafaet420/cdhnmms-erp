import React from 'react';
import { Teacher } from '../../../types';
import { EmployeeAvatar } from '../../common/EmployeeAvatar';
import {
  Phone,
  Award,
  QrCode,
  DollarSign,
  Briefcase,
  Edit3,
  Trash2,
} from 'lucide-react';

interface TeacherDirectoryTabProps {
  teachers: Teacher[];
  canManageHR: boolean;
  canViewSensitiveHR: boolean;
  actorIdentifiers: Set<string>;
  onEdit: (teacher: Teacher) => void;
  canDeleteTeacher: (teacher: Teacher) => boolean;
  onDelete: (teacher: Teacher) => void;
  onSelectIdCard: (teacher: Teacher) => void;
  onGenerateCert: (teacher: Teacher) => void;
}

const TEACHER_STATUS_BADGES: Record<string, { label: string; className: string }> = {
  leave: {
    label: 'ছুটিতে',
    className: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300',
  },
  inactive: {
    label: 'নিষ্ক্রিয়',
    className: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700 dark:text-slate-300',
  },
  resigned: {
    label: 'অব্যাহতিপ্রাপ্ত',
    className: 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300',
  },
};

export const TeacherDirectoryTab: React.FC<TeacherDirectoryTabProps> = ({
  teachers,
  canManageHR,
  canViewSensitiveHR,
  actorIdentifiers,
  onEdit,
  canDeleteTeacher,
  onDelete,
  onSelectIdCard,
  onGenerateCert,
}) => {
  if (!teachers || teachers.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-10 text-center text-xs text-slate-500 dark:text-slate-400">
        কোনো শিক্ষক পাওয়া যায়নি। নতুন শিক্ষক যুক্ত করুন অথবা সার্চ ফিল্টার পরিবর্তন করুন।
      </div>
    );
  }

  const isSelfTeacher = (tch: Teacher): boolean => {
    const keys = [tch.id, tch.teacher_id, tch.mobile, tch.email]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase());
    return keys.some((k) => actorIdentifiers.has(k));
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {teachers.map((tch) => {
        const showSensitive = canViewSensitiveHR || isSelfTeacher(tch);
        const showIdCard = canManageHR || isSelfTeacher(tch);
        const statusBadge = tch.status && tch.status !== 'active' ? TEACHER_STATUS_BADGES[tch.status] : null;
        return (
          <div
            key={tch.id}
            className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start gap-3">
                <EmployeeAvatar
                  photoUrl={tch.photo_url}
                  gender={tch.gender}
                  name={tch.name_bn}
                  variant="square"
                  className="w-14 h-14 rounded-2xl border-2 border-emerald-600/60 shadow-xs"
                />
                <div className="truncate flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded border border-emerald-200">
                      {tch.teacher_id}
                    </span>
                    {statusBadge && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusBadge.className}`}>
                        {statusBadge.label}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate mt-1">
                    {tch.name_bn}
                  </h3>
                  <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 truncate">
                    {tch.designation}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-xs border-t border-slate-100 dark:border-slate-700 pt-3 text-slate-600 dark:text-slate-300">
                <p className="flex items-center gap-2 truncate">
                  <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>বিভাগ: <strong>{tch.department}</strong></span>
                </p>
                <p className="flex items-center gap-2 truncate">
                  <Award className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>যোগ্যতা: {tch.qualification}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{tch.mobile}</span>
                </p>
                {showSensitive && (
                  <p className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>মাসিক বেতন স্কেল: ৳{(tch.salary_amount || 0).toLocaleString()}</span>
                  </p>
                )}

                {showSensitive && (
                  <div className="mt-2.5 p-2 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between text-[11px]">
                    <div>
                      <span className="text-[9px] font-bold uppercase text-emerald-800 dark:text-emerald-300 block">লগইন আইডি</span>
                      <span className="font-mono font-bold text-emerald-900 dark:text-emerald-200">{tch.teacher_id}</span>
                    </div>
                    {tch.login_disabled ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                        লগইন বিচ্ছিন্ন
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                        লগইন সক্রিয়
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <span className="text-[10px] text-slate-400">
                অভিজ্ঞতা: {tch.experience_years} বছর
              </span>
              <div className="flex items-center gap-1.5">
                {canManageHR && (
                  <button
                    onClick={() => onEdit(tch)}
                    className="p-1.5 text-xs rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 transition-colors"
                    title="শিক্ষকের তথ্য সম্পাদনা"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
                {canDeleteTeacher(tch) && (
                  <button
                    onClick={() => onDelete(tch)}
                    className="p-1.5 text-xs rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 transition-colors cursor-pointer"
                    title="শিক্ষক মুছে ফেলুন (রিসাইকেল বিনে যাবে)"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                {showIdCard && (
                  <button
                    onClick={() => onSelectIdCard(tch)}
                    className="p-1.5 text-xs rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800 transition-colors"
                    title="স্মার্ট আইডি কার্ড প্রিন্ট"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                  </button>
                )}
                {canManageHR && (
                  <button
                    onClick={() => onGenerateCert(tch)}
                    className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300"
                    title="অভিজ্ঞতা সনদ ইস্যু"
                  >
                    অভিজ্ঞতা সনদ
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
