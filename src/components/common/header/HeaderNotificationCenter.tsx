import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  CheckCheck,
  Trash2,
  Megaphone,
  UserCheck,
  ShieldCheck,
  AlertTriangle,
  FileText,
  Loader2,
  Send,
  Smartphone,
  Share,
  X,
} from 'lucide-react';
import { HeaderNotificationItem } from './headerNotificationsHelper';
import type { PushPermissionState } from '../../../hooks/useWebPushNotifications';

interface HeaderNotificationCenterProps {
  notifDropdownRef: React.RefObject<HTMLDivElement | null>;
  showNotifications: boolean;
  onToggleNotifications: () => void;
  onCloseNotifications: () => void;
  notifTab: 'all' | 'unread';
  onChangeNotifTab: (tab: 'all' | 'unread') => void;
  userNotifications: HeaderNotificationItem[];
  displayedNotifications: HeaderNotificationItem[];
  unreadCount: number;
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onNotificationClick: (item: HeaderNotificationItem) => void;
  pushSupported?: boolean;
  pushNeedsIOSInstall?: boolean;
  pushPermission?: PushPermissionState;
  pushSubscribed?: boolean;
  pushLoading?: boolean;
  pushTesting?: boolean;
  onEnablePush?: () => void;
  onDisablePush?: () => void;
  onTestPush?: () => void;
}

export const HeaderNotificationCenter: React.FC<HeaderNotificationCenterProps> = ({
  notifDropdownRef,
  showNotifications,
  onToggleNotifications,
  onCloseNotifications,
  notifTab,
  onChangeNotifTab,
  userNotifications,
  displayedNotifications,
  unreadCount,
  onMarkAllRead,
  onClearAll,
  onNotificationClick,
  pushSupported = false,
  pushNeedsIOSInstall = false,
  pushPermission = 'default',
  pushSubscribed = false,
  pushLoading = false,
  pushTesting = false,
  onEnablePush,
  onDisablePush,
  onTestPush,
}) => {
  const [showIOSModal, setShowIOSModal] = useState(false);
  return (
    <div className="relative" ref={notifDropdownRef}>
      <button
        onClick={onToggleNotifications}
        className="p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 transition-colors relative cursor-pointer"
        title="নোটিফিকেশন সেন্টার"
        aria-label="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 px-1.5 py-0.2 min-w-4.5 h-4.5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center font-mono shadow-xs animate-in zoom-in-75">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {showNotifications && (
        <>
          {/* Backdrop for mobile to ensure clean dismissal and focus */}
          <div
            className="fixed inset-0 z-40 bg-slate-950/20 backdrop-blur-2xs sm:hidden"
            onClick={onCloseNotifications}
            aria-hidden="true"
          />
          <div className="fixed sm:absolute top-16 sm:top-full left-3 right-3 sm:left-auto sm:right-[-40px] md:right-0 mt-2 w-auto sm:w-96 max-w-[calc(100vw-1.5rem)] sm:max-w-md mx-auto sm:mx-0 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-3 z-50 animate-in fade-in zoom-in-95 max-h-[82dvh] flex flex-col">
            {/* Header bar */}
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>নোটিফিকেশন</span>
                </span>
                <span className={`text-[10px] font-medium px-2 py-0.5 rounded-md ${
                  unreadCount > 0
                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/40'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}>
                  {unreadCount > 0 ? `${unreadCount} টি অপঠিত` : 'সব পঠিত'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {unreadCount > 0 && (
                  <button
                    onClick={onMarkAllRead}
                    className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                    title="সকল নোটিফিকেশন পঠিত হিসেবে চিহ্নিত করুন"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">সব পঠিত</span>
                  </button>
                )}
                {userNotifications.length > 0 && (
                  <button
                    onClick={onClearAll}
                    className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    title="তালিকা পরিষ্কার করুন"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Device OS Push Control Bar */}
            {pushSupported && (
              <div className="py-2.5 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      pushSubscribed
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                        : pushPermission === 'denied'
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {pushNeedsIOSInstall ? (
                      <Smartphone className="w-3.5 h-3.5" />
                    ) : (
                      <BellRing className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                      ফোন ও পিসি নোটিফিকেশন বার
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {pushNeedsIOSInstall
                        ? 'iOS হোম স্ক্রিনে যুক্ত করুন'
                        : pushPermission === 'denied'
                        ? 'ব্রাউজার সেটিংস থেকে ব্লকড'
                        : pushSubscribed
                        ? 'চালু আছে — অটো অ্যালার্ট সক্রিয়'
                        : 'বন্ধ আছে — চালু করতে সুইচ দিন'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {pushNeedsIOSInstall ? (
                    <button
                      type="button"
                      onClick={() => setShowIOSModal(true)}
                      className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      নির্দেশনা
                    </button>
                  ) : (
                    <>
                      {pushSubscribed && onTestPush && (
                        <button
                          type="button"
                          disabled={pushTesting}
                          onClick={onTestPush}
                          className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-60"
                          title="এই ডিভাইসের নোটিফিকেশন বারে টেস্ট অ্যালার্ট পাঠান"
                        >
                          {pushTesting ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Send className="w-3 h-3" />
                          )}
                          <span>টেস্ট</span>
                        </button>
                      )}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={pushSubscribed}
                        aria-label="ডিভাইস পুশ নোটিফিকেশন চালু বা বন্ধ করুন"
                        disabled={pushLoading || pushPermission === 'denied'}
                        onClick={() => {
                          if (pushSubscribed) {
                            onDisablePush?.();
                          } else {
                            onEnablePush?.();
                          }
                        }}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
                          pushSubscribed
                            ? 'bg-emerald-600'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                            pushSubscribed ? 'translate-x-4.5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Filter Tabs */}
            <div className="flex items-center gap-1 pt-2 pb-2 border-b border-slate-100 dark:border-slate-800/80">
              <button
                onClick={() => onChangeNotifTab('all')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                  notifTab === 'all'
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                সবগুলো ({userNotifications.length})
              </button>
              <button
                onClick={() => onChangeNotifTab('unread')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                  notifTab === 'unread'
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                অপঠিত ({unreadCount})
              </button>
            </div>

            {/* Notifications List */}
            <div className="space-y-1.5 mt-2 max-h-72 overflow-y-auto pr-0.5">
              {displayedNotifications.map((item) => {
                const isUnread = !item.is_read;
                return (
                  <div
                    key={item.id}
                    onClick={() => onNotificationClick(item)}
                    className={`p-2.5 rounded-xl border transition-all cursor-pointer text-left relative ${
                      isUnread
                        ? 'bg-indigo-50/50 dark:bg-indigo-950/30 border-indigo-200/80 dark:border-indigo-800/60 hover:bg-indigo-100/60 dark:hover:bg-indigo-950/50'
                        : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200/60 dark:border-slate-800 hover:bg-slate-100/70 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {/* Icon based on notification type */}
                      <div className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                        item.type === 'attendance_punch' || item.type === 'attendance_submission'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                          : item.type === 'attendance_absent'
                          ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400'
                          : item.type === 'admission'
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                          : item.type === 'fee'
                          ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400'
                          : item.type === 'notice'
                          ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                      }`}>
                        {(item.type === 'attendance_punch' || item.type === 'attendance_submission') && (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        {item.type === 'attendance_absent' && <AlertTriangle className="w-3.5 h-3.5" />}
                        {item.type === 'admission' && <UserCheck className="w-3.5 h-3.5" />}
                        {item.type === 'fee' && <FileText className="w-3.5 h-3.5" />}
                        {item.type === 'notice' && <Megaphone className="w-3.5 h-3.5" />}
                        {item.type === 'system' && <ShieldCheck className="w-3.5 h-3.5" />}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1.5">
                          <h4 className={`text-xs truncate ${isUnread ? 'font-bold text-slate-900 dark:text-white' : 'font-medium text-slate-700 dark:text-slate-300'}`}>
                            {item.title}
                          </h4>
                          {isUnread && (
                            <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0" />
                          )}
                        </div>

                        <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5 leading-snug">
                          {item.message}
                        </p>

                        <div className="flex items-center gap-2 mt-1.5 text-[10px] text-slate-400 font-mono">
                          <span>{item.timeDisplay}</span>
                          {item.badgeText && (
                            <>
                              <span>•</span>
                              <span className="text-emerald-600 dark:text-emerald-400 font-sans font-medium">{item.badgeText}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {displayedNotifications.length === 0 && (
                <div className="py-8 text-center text-slate-400">
                  <BellOff className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2 opacity-60" />
                  <p className="text-xs font-semibold">
                    {notifTab === 'unread' ? 'কোনো অপঠিত নোটিফিকেশন নেই' : 'কোনো নোটিফিকেশন নেই'}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">সব নোটিফিকেশন আপডেট রয়েছে</p>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                iPhone / iPad-এ পুশ চালু করার নিয়ম
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside">
              <li>
                Safari-এর <strong className="inline-flex items-center gap-1 text-slate-900 dark:text-white"><Share className="w-3.5 h-3.5 inline" /> Share</strong> বাটনে ট্যাপ করুন।
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">Add to Home Screen</strong> নির্বাচন করে <strong className="text-slate-900 dark:text-white">Add</strong> চাপুন।
              </li>
              <li>
                হোম স্ক্রিন আইকন থেকে অ্যাপ খুলে এই বেল আইকনের সুইচটি চালু করুন।
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSModal(false)}
              className="w-full py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold cursor-pointer"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
