import React from 'react';
import { GraduationCap, MessageSquare, Send, X } from 'lucide-react';

interface NewConversationModalProps {
  isOpen: boolean;
  isTeacherOrAdmin: boolean;
  students: any[];
  modalFilteredStudents: any[];
  teachers: any[];
  classes: any[];
  resolvedGuardianStudent: any;
  modalClassFilter: string;
  setModalClassFilter: (val: string) => void;
  newChatStudentId: string;
  setNewChatStudentId: (val: string) => void;
  newChatTeacherId: string;
  setNewChatTeacherId: (val: string) => void;
  newChatSubject: string;
  setNewChatSubject: (val: string) => void;
  newChatMessage: string;
  setNewChatMessage: (val: string) => void;
  subjectQuickTags: string[];
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const NewConversationModal: React.FC<NewConversationModalProps> = ({
  isOpen,
  isTeacherOrAdmin,
  students,
  modalFilteredStudents,
  teachers,
  classes,
  resolvedGuardianStudent,
  modalClassFilter,
  setModalClassFilter,
  newChatStudentId,
  setNewChatStudentId,
  newChatTeacherId,
  setNewChatTeacherId,
  newChatSubject,
  setNewChatSubject,
  newChatMessage,
  setNewChatMessage,
  subjectQuickTags,
  onClose,
  onSubmit,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto my-auto p-6 shadow-xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-emerald-600" />
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">
              {isTeacherOrAdmin
                ? 'অভিভাবকের সাথে নতুন কথোপকথন শুরু (শিক্ষক প্যানেল)'
                : 'শিক্ষকের সাথে নতুন কথোপকথন শুরু (অভিভাবক প্যানেল)'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5 text-xs">
          {isTeacherOrAdmin ? (
            <>
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  শ্রেণি অনুযায়ী ফিল্টার করুন
                </label>
                <select
                  value={modalClassFilter}
                  onChange={(e) => {
                    setModalClassFilter(e.target.value);
                    setNewChatStudentId('');
                  }}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  <option value="all">-- সকল শ্রেণির শিক্ষার্থী ({students.length}) --</option>
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name_bn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  শিক্ষার্থী ও অভিভাবক নির্বাচন করুন *
                </label>
                <select
                  value={newChatStudentId}
                  onChange={(e) => setNewChatStudentId(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  required
                >
                  <option value="">-- শিক্ষার্থী বাছাই করুন ({modalFilteredStudents.length}) --</option>
                  {modalFilteredStudents.map((s) => {
                    const clsName = classes.find((c) => c.id === s.class_id)?.name_bn || '';
                    const mobile = s.guardian_mobile || s.mobile || '';
                    return (
                      <option key={s.id} value={s.id}>
                        {s.name_bn} (রোল: {s.roll_no || 'N/A'}
                        {clsName ? `, ${clsName}` : ''} — অভিভাবক: {s.father_name || 'অভিভাবক'}
                        {mobile ? ` · ${mobile}` : ''})
                      </option>
                    );
                  })}
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  {modalFilteredStudents.length > 1
                    ? 'আপনার সন্তান নির্বাচন করুন *'
                    : 'সংশ্লিষ্ট শিক্ষার্থী (সন্তান অটো-সিলেক্টেড)'}
                </label>
                {modalFilteredStudents.length > 1 ? (
                  <select
                    value={newChatStudentId}
                    onChange={(e) => setNewChatStudentId(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                    required
                  >
                    {modalFilteredStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name_bn} (রোল: {s.roll_no || 'N/A'})
                      </option>
                    ))}
                  </select>
                ) : resolvedGuardianStudent ? (
                  <div className="w-full p-3 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 rounded-xl flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white truncate">
                          {resolvedGuardianStudent.name_bn}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          রোল: {resolvedGuardianStudent.roll_no || '০১'} · শ্রেণি:{' '}
                          {classes.find((c) => c.id === resolvedGuardianStudent.class_id)?.name_bn ||
                            resolvedGuardianStudent.class_id ||
                            'প্রযোজ্য শ্রেণি'}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                      অটো-সিলেক্টেড
                    </span>
                  </div>
                ) : (
                  <div className="w-full p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl text-amber-800 dark:text-amber-200 font-medium">
                    আপনার অ্যাকাউন্টের সাথে কোনো শিক্ষার্থী সংযুক্ত পাওয়া যায়নি। অনুগ্রহ করে প্রতিষ্ঠানের অফিসে যোগাযোগ করুন।
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  শিক্ষক নির্বাচন করুন (পদবি ও বিষয়সহ সকল শিক্ষক) *
                </label>
                <select
                  value={newChatTeacherId}
                  onChange={(e) => setNewChatTeacherId(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  required
                >
                  <option value="">-- শিক্ষক বাছাই করুন ({teachers.length}) --</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.teacher_id || t.id}>
                      {t.name_bn} ({t.designation}
                      {t.department ? ` - ${t.department}` : ''})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* Role-Specific Quick Subject Tags */}
          <div>
            <label className="block font-semibold mb-1.5 text-slate-700 dark:text-slate-300">
              {isTeacherOrAdmin ? 'বার্তার ধরন বা ট্যাগ নির্বাচন করুন' : 'আবেদন বা জিজ্ঞাসার বিষয় নির্বাচন করুন'}
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {subjectQuickTags.map((tag) => {
                const isActiveTag = newChatSubject === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setNewChatSubject(tag)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                      isActiveTag
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={newChatSubject}
              onChange={(e) => setNewChatSubject(e.target.value)}
              placeholder={
                isTeacherOrAdmin
                  ? 'যেমন: পড়া ও ডায়েরি রিপোর্ট / হাজিরা সতর্কতা / আচরণ ও শৃঙ্খলা'
                  : 'যেমন: ছুটির আবেদন / পড়া সংক্রান্ত জিজ্ঞাসা / সাক্ষাতের অনুরোধ'
              }
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
              বার্তার বিস্তারিত বিবরণ *
            </label>
            <textarea
              rows={4}
              value={newChatMessage}
              onChange={(e) => setNewChatMessage(e.target.value)}
              placeholder={
                isTeacherOrAdmin
                  ? 'শিক্ষার্থীর পড়াশোনা, হাজিরা বা আচরণের বিষয়ে অভিভাবকের উদ্দেশ্যে বিস্তারিত লিখুন...'
                  : 'সম্মানিত শিক্ষকের উদ্দেশ্যে আপনার আবেদন বা জিজ্ঞাসা বিস্তারিতভাবে লিখুন...'
              }
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={!isTeacherOrAdmin && !resolvedGuardianStudent && modalFilteredStudents.length === 0}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              <span>পাঠান ও শুরু করুন</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
