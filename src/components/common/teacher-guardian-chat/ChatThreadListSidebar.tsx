import React from 'react';
import { Briefcase, GraduationCap, MessageSquare, Phone, Search } from 'lucide-react';
import { ConversationThread } from '../../../types';
import { getGuardianDetailsForThread, getTeacherDetailsForThread } from './chatHubHelpers';

interface ChatThreadListSidebarProps {
  mobileView: 'list' | 'chat';
  hasActiveThread: boolean;
  isTeacherOrAdmin: boolean;
  defaultRecipientRole?: 'teacher' | 'guardian';
  currentUserId: string;
  conversations: ConversationThread[];
  filteredConversations: ConversationThread[];
  activeConversationId: string | null;
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  availableClassNames: string[];
  selectedClassFilter: string;
  setSelectedClassFilter: (val: string) => void;
  filterTab: 'all' | 'unread';
  setFilterTab: (tab: 'all' | 'unread') => void;
  students: any[];
  teachers: any[];
  guardians: any[];
  onSelectThread: (convId: string) => void;
  onOpenNewChatModal: () => void;
}

export const ChatThreadListSidebar: React.FC<ChatThreadListSidebarProps> = ({
  mobileView,
  hasActiveThread,
  isTeacherOrAdmin,
  defaultRecipientRole,
  currentUserId,
  conversations,
  filteredConversations,
  activeConversationId,
  searchQuery,
  setSearchQuery,
  availableClassNames,
  selectedClassFilter,
  setSelectedClassFilter,
  filterTab,
  setFilterTab,
  students,
  teachers,
  guardians,
  onSelectThread,
  onOpenNewChatModal,
}) => {
  return (
    <div
      className={`${
        mobileView === 'chat' && hasActiveThread ? 'hidden md:flex' : 'flex'
      } w-full md:w-72 lg:w-80 xl:w-96 md:shrink-0 min-w-0 border-r border-slate-200 dark:border-slate-800 flex-col bg-slate-50/50 dark:bg-slate-900/40`}
    >
      {/* Search & Filter Header */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isTeacherOrAdmin
                ? 'শিক্ষার্থী, রোল বা অভিভাবকের নাম/মোবাইল খুঁজুন...'
                : 'শিক্ষকের নাম, পদবি বা বিষয় খুঁজুন...'
            }
            className="w-full pl-9 pr-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
          />
        </div>

        {/* Teacher Class Filter Dropdown */}
        {isTeacherOrAdmin && availableClassNames.length > 0 && (
          <div>
            <select
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
              className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none cursor-pointer"
            >
              <option value="all">সকল শ্রেণি ({conversations.length})</option>
              {availableClassNames.map((clsName) => (
                <option key={clsName} value={clsName}>
                  শ্রেণি: {clsName}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center gap-1 bg-slate-200/60 dark:bg-slate-800/80 p-0.5 rounded-lg">
          <button
            onClick={() => setFilterTab('all')}
            className={`flex-1 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
              filterTab === 'all'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            সকল ({conversations.length})
          </button>
          <button
            onClick={() => setFilterTab('unread')}
            className={`flex-1 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
              filterTab === 'unread'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            অপঠিত ({conversations.reduce((sum, c) => sum + c.unread_count, 0)})
          </button>
        </div>
      </div>

      {/* Conversation List */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden divide-y divide-slate-100 dark:divide-slate-800/60">
        {filteredConversations.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30 text-emerald-600" />
            <p>কোনো কথোপকথন পাওয়া যায়নি</p>
            <button
              onClick={onOpenNewChatModal}
              className="mt-3 text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
            >
              নতুন বার্তা শুরু করুন
            </button>
          </div>
        ) : (
          filteredConversations.map((thread) => {
            const isSelected = thread.conversation_id === activeConversationId;
            const guardianInfo = getGuardianDetailsForThread(thread, students, guardians);
            const teacherInfo = getTeacherDetailsForThread(thread, teachers);
            const otherPartyName = isTeacherOrAdmin ? guardianInfo.name : teacherInfo.name;

            return (
              <button
                key={thread.conversation_id}
                onClick={() => onSelectThread(thread.conversation_id)}
                className={`w-full text-left p-3.5 flex items-start gap-3 transition-colors cursor-pointer min-w-0 ${
                  isSelected
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-r-4 border-emerald-600'
                    : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="relative shrink-0">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 flex items-center justify-center font-bold text-xs border border-emerald-200 dark:border-emerald-700">
                    {otherPartyName.slice(0, 2)}
                  </div>
                  {thread.unread_count > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center animate-pulse">
                      {thread.unread_count}
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{otherPartyName}</h4>
                    <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                      {thread.last_message?.created_at
                        ? new Date(thread.last_message.created_at).toLocaleTimeString('bn-BD', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : ''}
                    </span>
                  </div>

                  {isTeacherOrAdmin ? (
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 mb-0.5 min-w-0">
                      <Phone className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate font-mono tabular-nums">
                        {guardianInfo.mobile ? `মোবাইল: ${guardianInfo.mobile}` : 'অভিভাবক'}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 mb-0.5 min-w-0">
                      <Briefcase className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">
                        {teacherInfo.designation}
                        {teacherInfo.department ? ` · ${teacherInfo.department}` : ''}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium mb-1 min-w-0">
                    <GraduationCap className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      ছাত্র: {thread.student_name} (
                      {thread.student_roll ? `রোল: ${thread.student_roll}` : thread.class_name})
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {(thread.last_message?.sender_id === currentUserId ||
                      (defaultRecipientRole &&
                        (isTeacherOrAdmin
                          ? thread.last_message?.sender_role !== 'guardian'
                          : thread.last_message?.sender_role === 'guardian'))) && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold mr-1">আপনি:</span>
                    )}
                    {thread.last_message?.message_text || 'কোনো বার্তা নেই'}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
