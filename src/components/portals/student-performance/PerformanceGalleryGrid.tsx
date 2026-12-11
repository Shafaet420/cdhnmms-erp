import React, { useState } from 'react';
import {
  Calendar,
  Camera,
  Edit,
  Eye,
  Globe,
  Heart,
  Lock,
  MessageSquareQuote,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { Student, StudentPerformance } from '../../../types';
import { getBadgeInfo, getCategoryLabel } from './studentPerformanceHelpers';

interface PerformanceGalleryGridProps {
  filteredPerformances: StudentPerformance[];
  students: Student[];
  canManagePerformance: boolean;
  canApprovePublic?: boolean;
  canDeletePerformance?: boolean;
  onOpenNewUpload: () => void;
  onSelectVideo: (perf: StudentPerformance) => void;
  onSelectPhoto: (perf: StudentPerformance) => void;
  onNavigateToStudent: (studentId: string) => void;
  onLikePerformance: (id: string) => void;
  onEditPerformance: (perf: StudentPerformance) => void;
  onDeletePerformance: (id: string) => void;
  onTogglePublicApproval?: (perf: StudentPerformance) => void;
}

export const PerformanceGalleryGrid: React.FC<PerformanceGalleryGridProps> = ({
  filteredPerformances,
  students,
  canManagePerformance,
  canApprovePublic = false,
  canDeletePerformance = false,
  onOpenNewUpload,
  onSelectVideo,
  onSelectPhoto,
  onNavigateToStudent,
  onLikePerformance,
  onEditPerformance,
  onDeletePerformance,
  onTogglePublicApproval,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  if (filteredPerformances.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 text-center border border-dashed border-slate-300 dark:border-slate-700 space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
          <Camera className="w-8 h-8" />
        </div>
        <div className="max-w-md mx-auto space-y-1">
          <h3 className="font-black text-lg text-slate-800 dark:text-white">
            কোনো পারফরম্যান্স রেকর্ড খুঁজে পাওয়া যায়নি
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            আপনার নির্বাচিত ফিল্টারে কোনো তথ্য নেই। নতুন কেরাত, ক্যালিগ্রাফি বা ক্রীড়া পারফরম্যান্স যুক্ত করতে উপরের বাটনে ক্লিক করুন।
          </p>
        </div>
        {canManagePerformance && (
          <button
            onClick={onOpenNewUpload}
            className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-md transition-all inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>প্রথম পারফরম্যান্স আপলোড করুন</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {filteredPerformances.map((perf) => {
        const badgeInfo = getBadgeInfo(perf.appreciation_badge);
        const BadgeIcon = badgeInfo.icon;
        const taggedStudents = students.filter((s) => perf.student_ids.includes(s.id));

        return (
          <div
            key={perf.id}
            className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs hover:shadow-xl hover:border-emerald-500/50 transition-all flex flex-col justify-between group"
          >
            {/* Media Preview Header */}
            <div className="relative h-52 bg-slate-900 overflow-hidden">
              {perf.media_type === 'video' && !perf.thumbnail_url ? (
                <video
                  src={perf.media_url}
                  muted
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-cover opacity-90"
                />
              ) : (
                <img
                  src={perf.thumbnail_url || perf.media_url}
                  alt={perf.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-95"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>

              {/* Top Badges */}
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-black/60 backdrop-blur-md text-white border border-white/20">
                  {getCategoryLabel(perf.category)}
                </span>

                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] flex items-center gap-1 shadow-md ${badgeInfo.color}`}
                >
                  <BadgeIcon className="w-3 h-3" />
                  <span>{badgeInfo.label}</span>
                </span>
              </div>

              {/* Center Media Play / Zoom Action */}
              <div className="absolute inset-0 flex items-center justify-center">
                {perf.media_type === 'video' ? (
                  <button
                    onClick={() => onSelectVideo(perf)}
                    className="w-14 h-14 rounded-full bg-rose-600/90 hover:bg-rose-600 text-white flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform cursor-pointer"
                    title="ভিডিও প্লে করুন"
                  >
                    <Play className="w-6 h-6 ml-0.5 fill-current" />
                  </button>
                ) : (
                  <button
                    onClick={() => onSelectPhoto(perf)}
                    className="w-12 h-12 rounded-full bg-black/50 hover:bg-emerald-600 text-white flex items-center justify-center backdrop-blur-sm shadow-xl group-hover:scale-110 transition-transform cursor-pointer"
                    title="ছবি বড় করে দেখুন"
                  >
                    <Eye className="w-5 h-5" />
                  </button>
                )}
              </div>

              {/* Bottom Strip on Media */}
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-[11px]">
                <div className="flex items-center gap-1.5 font-medium text-slate-200">
                  <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{perf.performance_date}</span>
                </div>

                {perf.score && (
                  <div className="px-2 py-0.5 rounded-lg bg-emerald-500/80 text-white font-mono font-bold text-[10px]">
                    স্কোর: {perf.score}/১০০
                  </div>
                )}
              </div>
            </div>

            {/* Content Body */}
            <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
              <div className="space-y-3">
                <h3 className="font-black text-base text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors leading-snug line-clamp-2">
                  {perf.title}
                </h3>

                {/* Tagged Students */}
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                    অংশগ্রহণকারী শিক্ষার্থী:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {taggedStudents.length > 0 ? (
                      taggedStudents.map((std) => (
                        <button
                          key={std.id}
                          onClick={() => onNavigateToStudent(std.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 text-xs font-bold transition-colors cursor-pointer"
                          title="শিক্ষার্থী পোর্টাল দেখুন"
                        >
                          <img
                            src={std.photo_url}
                            alt={std.name_bn}
                            className="w-4 h-4 rounded-full object-cover"
                          />
                          <span>
                            {std.name_bn} ({std.roll_no ? `রোল ${std.roll_no}` : std.student_id})
                          </span>
                        </button>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500 font-bold">
                        {(perf.student_names || []).join(', ') || 'শিক্ষার্থী'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Teacher's Remarks / Quote */}
                {perf.remarks && (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed italic relative">
                    <MessageSquareQuote className="w-4 h-4 text-emerald-600 shrink-0 inline-block mr-1 opacity-70" />
                    <span>"{perf.remarks}"</span>
                  </div>
                )}
              </div>

              {/* Card Bottom Actions */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-700/80 flex items-center justify-between text-xs text-slate-500">
                <button
                  onClick={() => onLikePerformance(perf.id)}
                  className="flex items-center gap-1.5 text-rose-600 hover:text-rose-700 font-bold transition-transform active:scale-125 cursor-pointer"
                  title="মাশাআল্লাহ! প্রশংসা করুন"
                >
                  <Heart className="w-4 h-4 fill-current" />
                  <span>{perf.likes_count || 0} প্রশংসা</span>
                </button>

                {canManagePerformance && (
                  <div className="flex items-center gap-1">
                    {canApprovePublic && onTogglePublicApproval && (() => {
                      const isPublicApproved =
                        perf.is_public === true &&
                        String(perf.approval_status || '').toLowerCase() === 'approved';
                      return (
                        <button
                          type="button"
                          onClick={() => onTogglePublicApproval(perf)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                            isPublicApproved
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                              : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100'
                          }`}
                          title={
                            isPublicApproved
                              ? 'পাবলিক ওয়েবসাইট ও অভিভাবক পোর্টালে অনুমোদিত — ক্লিক করে স্থগিত করুন'
                              : 'অভ্যন্তরীণ পেন্ডিং — ক্লিক করে পাবলিক অনুমোদন দিন'
                          }
                        >
                          {isPublicApproved ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                          <span>{isPublicApproved ? 'পাবলিক' : 'পেন্ডিং'}</span>
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => onEditPerformance(perf)}
                      className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                      title="সম্পাদনা করুন"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    {canDeletePerformance && (confirmDeleteId === perf.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeletePerformance(perf.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-700 cursor-pointer"
                        >
                          নিশ্চিত?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-bold cursor-pointer"
                        >
                          না
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(perf.id)}
                        className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                        title="মুছে ফেলুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
