import React from 'react';
import { ArrowLeft, Check, CheckCheck, MessageSquare, Mic, Send, Sparkles, Volume2 } from 'lucide-react';
import { ConversationThread, DirectMessage } from '../../../types';
import { getGuardianDetailsForThread, getTeacherDetailsForThread } from './chatHubHelpers';

interface ActiveChatWindowProps {
  mobileView: 'list' | 'chat';
  setMobileView: (view: 'list' | 'chat') => void;
  activeThread?: ConversationThread;
  activeMessages: DirectMessage[];
  isTeacherOrAdmin: boolean;
  defaultRecipientRole?: 'teacher' | 'guardian';
  currentUserId: string;
  students: any[];
  teachers: any[];
  guardians: any[];
  quickPresets: string[];
  inputText: string;
  setInputText: (val: string) => void;
  audioSimulation: boolean;
  setAudioSimulation: (val: boolean) => void;
  isSending: boolean;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  onSendMessage: (e?: React.FormEvent) => void;
  onOpenNewChatModal: () => void;
}

export const ActiveChatWindow: React.FC<ActiveChatWindowProps> = ({
  mobileView,
  setMobileView,
  activeThread,
  activeMessages,
  isTeacherOrAdmin,
  defaultRecipientRole,
  currentUserId,
  students,
  teachers,
  guardians,
  quickPresets,
  inputText,
  setInputText,
  audioSimulation,
  setAudioSimulation,
  isSending,
  messagesEndRef,
  onSendMessage,
  onOpenNewChatModal,
}) => {
  if (!activeThread) {
    return (
      <div
        className={`${
          mobileView === 'list' ? 'hidden md:flex' : 'flex'
        } flex-1 min-w-0 flex-col items-center justify-center p-8 text-center text-slate-400 bg-slate-50/50 dark:bg-slate-950/20`}
      >
        <MessageSquare className="w-12 h-12 mb-3 text-slate-300 dark:text-slate-600" />
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">
          কোনো কথোপকথন নির্বাচন করা হয়নি
        </h3>
        <p className="text-xs max-w-sm mb-4">
          {isTeacherOrAdmin
            ? 'বাম পাশের তালিকা থেকে যেকোনো শিক্ষার্থীর অভিভাবকের সাথে কথোপকথন চালু করুন।'
            : 'বাম পাশের তালিকা থেকে যেকোনো শিক্ষকের সাথে কথোপকথন চালু করুন।'}
        </p>
        <button
          onClick={onOpenNewChatModal}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
        >
          নতুন বার্তা শুরু করুন
        </button>
      </div>
    );
  }

  const activeGuardianInfo = getGuardianDetailsForThread(activeThread, students, guardians);
  const activeTeacherInfo = getTeacherDetailsForThread(activeThread, teachers);
  const headerPartyName = isTeacherOrAdmin ? activeGuardianInfo.name : activeTeacherInfo.name;

  return (
    <div
      className={`${
        mobileView === 'list' ? 'hidden md:flex' : 'flex'
      } flex-1 min-w-0 min-h-0 flex-col bg-white dark:bg-slate-900 overflow-hidden`}
    >
      {/* Chat Header */}
      <div className="px-3.5 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-3 bg-white dark:bg-slate-900 shrink-0 min-w-0">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setMobileView('list')}
            className="md:hidden p-1.5 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
            title="তালিকায় ফিরুন"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs sm:text-sm shadow-xs shrink-0">
            {headerPartyName.slice(0, 2)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{headerPartyName}</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                {isTeacherOrAdmin
                  ? activeGuardianInfo.mobile
                    ? `অভিভাবক · ${activeGuardianInfo.mobile}`
                    : 'অভিভাবক'
                  : `${activeTeacherInfo.designation}${activeTeacherInfo.department ? ` · ${activeTeacherInfo.department}` : ''}`}
              </span>
            </div>
            <div className="flex items-center gap-x-2 gap-y-0.5 flex-wrap text-xs text-slate-500 dark:text-slate-400 min-w-0">
              <span className="truncate">
                শিক্ষার্থী: <strong className="text-slate-800 dark:text-slate-200">{activeThread.student_name}</strong>
              </span>
              <span>•</span>
              <span className="truncate">শ্রেণি: {activeThread.class_name}</span>
              {activeThread.student_roll && (
                <>
                  <span>•</span>
                  <span className="shrink-0">রোল: {activeThread.student_roll}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden lg:flex items-center gap-1.5 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold rounded-xl border border-emerald-200/60 dark:border-emerald-800/60">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>সক্রিয় যোগাযোগ সেশন</span>
          </div>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 min-w-0 min-h-0 overflow-y-auto overflow-x-hidden p-3.5 sm:p-6 space-y-4 bg-slate-50/50 dark:bg-slate-950/30">
        {activeMessages.length === 0 ? (
          <div className="text-center py-12 text-slate-400 text-xs">
            <p>এই কথোপকথনে এখনো কোনো বার্তা নেই। নিচে লিখে আলোচনা শুরু করুন।</p>
          </div>
        ) : (
          activeMessages.map((msg) => {
            const isMe = defaultRecipientRole
              ? isTeacherOrAdmin
                ? msg.sender_role !== 'guardian'
                : msg.sender_role === 'guardian'
              : msg.sender_id === currentUserId;
            const isAudio = msg.attachment_type === 'audio';

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-[88%] sm:max-w-[75%] min-w-0 ${
                  isMe ? 'ml-auto' : 'mr-auto'
                }`}
              >
                {!isMe && (
                  <div className="flex items-center gap-1.5 mb-1 px-1 max-w-full min-w-0">
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 truncate">
                      {msg.sender_name}
                    </span>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      ({msg.sender_role === 'teacher' || msg.sender_role === 'principal' ? 'শিক্ষক' : 'অভিভাবক'})
                    </span>
                  </div>
                )}

                <div
                  className={`max-w-full min-w-0 break-words rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-xs relative ${
                    isMe
                      ? 'bg-emerald-600 text-white rounded-br-xs'
                      : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700/80 rounded-bl-xs'
                  }`}
                >
                  {msg.subject && msg.subject !== 'শ্রেণি ও শিক্ষার্থী বিষয়ক' && (
                    <div
                      className={`text-[10px] font-bold mb-1 pb-1 border-b break-words ${
                        isMe
                          ? 'border-emerald-500/50 text-emerald-100'
                          : 'border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      বিষয়: {msg.subject}
                    </div>
                  )}

                  <p className="whitespace-pre-wrap break-words">{msg.message_text}</p>

                  {isAudio && (
                    <div
                      className={`mt-2 flex items-center gap-2 p-2 rounded-xl text-[11px] font-medium ${
                        isMe ? 'bg-emerald-700/60 text-emerald-100' : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>কণ্ঠবার্তা / অডিও নোট সংযুক্ত</span>
                    </div>
                  )}

                  <div
                    className={`mt-1.5 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                      isMe ? 'text-emerald-100/90' : 'text-slate-400'
                    }`}
                  >
                    <span>
                      {new Date(msg.created_at).toLocaleTimeString('bn-BD', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {isMe && (
                      <span>
                        {msg.is_read ? (
                          <span title="পঠিত (Read)">
                            <CheckCheck className="w-3.5 h-3.5 text-emerald-200" />
                          </span>
                        ) : (
                          <span title="প্রেরিত (Sent)">
                            <Check className="w-3.5 h-3.5 opacity-80" />
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Presets Bar */}
      <div className="w-full min-w-0 px-3.5 sm:px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 overflow-x-auto flex items-center gap-2 no-scrollbar shrink-0">
        <span className="text-[11px] font-bold text-slate-400 shrink-0 flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-amber-500" />
          <span>{isTeacherOrAdmin ? 'শিক্ষকের দ্রুত বার্তা:' : 'অভিভাবকের দ্রুত বার্তা:'}</span>
        </span>
        {quickPresets.map((preset, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setInputText(preset)}
            className="shrink-0 px-2.5 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-[11px] text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-400 whitespace-nowrap transition-colors cursor-pointer"
          >
            {preset.slice(0, 34)}...
          </button>
        ))}
      </div>

      {/* Input Composer */}
      <form
        onSubmit={onSendMessage}
        className="w-full min-w-0 p-2.5 sm:p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-end gap-2 shrink-0"
      >
        <button
          type="button"
          onClick={() => setAudioSimulation(!audioSimulation)}
          className={`p-2.5 rounded-xl border transition-colors cursor-pointer shrink-0 ${
            audioSimulation
              ? 'bg-rose-50 border-rose-400 text-rose-600 dark:bg-rose-950/60'
              : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
          title="ভয়েস নোট বা অডিও বার্তা ফ্ল্যাগ"
        >
          <Mic className="w-4 h-4" />
        </button>

        <div className="flex-1 min-w-0 relative">
          <textarea
            rows={2}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                onSendMessage();
              }
            }}
            placeholder={
              isTeacherOrAdmin
                ? 'অভিভাবকের উদ্দেশ্যে পরামর্শ বা বার্তা লিখুন... (Enter চাপলে পাঠানো হবে)'
                : 'সম্মানিত শিক্ষকের উদ্দেশ্যে আপনার বার্তা লিখুন... (Enter চাপলে পাঠানো হবে)'
            }
            className="w-full resize-none px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 outline-none leading-relaxed"
          />
        </div>

        <button
          type="submit"
          disabled={!inputText.trim() || isSending}
          className="px-3.5 sm:px-4 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">পাঠান</span>
        </button>
      </form>
    </div>
  );
};
