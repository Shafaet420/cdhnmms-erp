import React from 'react';
import {
  AlertCircle,
  Building2,
  Copy,
  Eye,
  EyeOff,
  Key,
  Lock,
  Search,
  ShieldOff,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { UserRole } from '../../../types';
import { ROLE_METAS } from './rbacMetadata';

export type UserDirectoryTab = 'teachers' | 'staff' | 'students' | 'admins' | 'all';

interface UserDirectoryTableProps {
  allUsers: any[];
  filteredUsers: any[];
  teachersCount: number;
  staffCount: number;
  studentsCount: number;
  activeTab: UserDirectoryTab;
  setActiveTab: (tab: UserDirectoryTab) => void;
  roleFilter: string;
  setRoleFilter: (role: string) => void;
  searchTerm: string;
  setSearchTerm: (q: string) => void;
  isSuperAdmin: boolean;
  institutions?: Array<{ id: string; name_bn?: string; name_en?: string }>;
  selectedInstitutionFilter?: string;
  setSelectedInstitutionFilter?: (instId: string) => void;
  userPasswords: Record<string, string>;
  canManageUser?: (user: any) => boolean;
  canDeleteUser?: (user: any) => boolean;
  revealedPins?: Record<string, string>;
  revealingUserKey?: string | null;
  onRevealUserPin?: (user: any) => Promise<string | null> | void;
  onHideUserPin?: (user: any) => void;
  onCopyUserPin?: (pin: string, userName?: string) => void;
  onOpenPasswordReset: (user: any) => void;
  onOpenEditRoles: (user: any) => void;
  onToggleStatusQuick: (user: any) => void;
  onRequestDeleteUser?: (user: any) => void;
}

export const UserDirectoryTable: React.FC<UserDirectoryTableProps> = ({
  allUsers,
  filteredUsers,
  teachersCount,
  staffCount,
  studentsCount,
  activeTab,
  setActiveTab,
  roleFilter,
  setRoleFilter,
  searchTerm,
  setSearchTerm,
  isSuperAdmin,
  institutions = [],
  selectedInstitutionFilter,
  setSelectedInstitutionFilter,
  userPasswords: _userPasswords,
  canManageUser,
  canDeleteUser,
  revealedPins = {},
  revealingUserKey = null,
  onRevealUserPin,
  onHideUserPin,
  onCopyUserPin,
  onOpenPasswordReset,
  onOpenEditRoles,
  onToggleStatusQuick,
  onRequestDeleteUser,
}) => {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
      {/* Controls Bar */}
      <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 flex flex-col lg:flex-row gap-4 justify-between items-stretch lg:items-center">
        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 p-1 bg-slate-200/80 dark:bg-slate-700/80 rounded-xl">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'all'
                ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            সব ইউজার ({allUsers.length})
          </button>
          <button
            onClick={() => setActiveTab('teachers')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'teachers'
                ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            শিক্ষকবৃন্দ ({teachersCount})
          </button>
          <button
            onClick={() => setActiveTab('staff')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'staff'
                ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            কর্মকর্তা ও স্টাফ ({staffCount})
          </button>
          <button
            onClick={() => setActiveTab('students')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'students'
                ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            শিক্ষার্থী ({studentsCount})
          </button>
          <button
            onClick={() => setActiveTab('admins')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'admins'
                ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            অ্যাডমিন ও অন্যান্য ({allUsers.filter((u) => u.type === 'custom' || u.role === 'super_admin' || u.role === 'institution_admin').length})
          </button>
        </div>

        {/* Search, Institution & Role Filter */}
        <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
          {isSuperAdmin && institutions.length > 1 && setSelectedInstitutionFilter && (
            <div className="relative w-full sm:w-52">
              <Building2 className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-indigo-500 pointer-events-none" />
              <select
                value={selectedInstitutionFilter || 'all'}
                onChange={(e) => setSelectedInstitutionFilter(e.target.value)}
                aria-label="প্রতিষ্ঠান ফিল্টার"
                className="w-full pl-8 pr-7 py-2 text-xs font-semibold rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-slate-200"
              >
                <option value="all">সকল প্রতিষ্ঠান ({institutions.length})</option>
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name_bn || inst.name_en || inst.id}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Role Filter */}
          <div className="relative w-full sm:w-44">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-full pl-3 pr-8 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-slate-200"
            >
              <option value="all">সব রোল ফিল্টার</option>
              {Object.values(ROLE_METAS)
                .filter((meta) => isSuperAdmin || meta.role !== 'super_admin')
                .map((meta) => (
                  <option key={meta.role} value={meta.role}>
                    {meta.icon} {meta.labelBn}
                  </option>
                ))}
            </select>
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="নাম, ইউজার আইডি বা মোবাইল..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-200 placeholder-slate-400"
            />
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
            <tr>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">ইউজার পরিচিতি</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">অর্পিত রোলসমূহ</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">লগইন পাসওয়ার্ড স্ট্যাটাস</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">স্ট্যাটাস</th>
              <th className="px-6 py-4 text-right text-xs font-bold text-slate-500 uppercase tracking-wider">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                  <AlertCircle className="w-10 h-10 mx-auto text-slate-400 mb-3" />
                  <p className="font-semibold text-slate-700 dark:text-slate-300">কোন ব্যবহারকারী পাওয়া যায়নি</p>
                  <p className="text-xs text-slate-400 mt-1">অনুগ্রহ করে সার্চ কিওয়ার্ড অথবা ফিল্টার পরিবর্তন করুন</p>
                </td>
              </tr>
            ) : (
              filteredUsers.map((user) => {
                const assignedRoles: UserRole[] = user.roles && user.roles.length > 0 ? user.roles : [user.role];
                const isActive = user.status === 'Active' || user.status === 'active';
                const rowKey = user.uid || `${user.type}-${user.id}-${user.displayId}`;
                const revealedPin = revealedPins[rowKey];
                const isRevealing = revealingUserKey === rowKey;
                const isTargetSuper = user.role === 'super_admin' || user.roles?.includes('super_admin');
                const manageable = canManageUser ? canManageUser(user) : !isTargetSuper || isSuperAdmin;

                return (
                  <tr
                    key={rowKey}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    {/* User Identity */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {user.photo ? (
                          <img
                            src={user.photo}
                            alt={user.name}
                            className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-bold text-sm shrink-0">
                            {(user.name || '?').charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white text-sm truncate flex items-center gap-1.5">
                            <span>{user.name}</span>
                            {user.type === 'teacher' && (
                              <span className="text-[10px] bg-blue-50 text-blue-700 px-1.5 py-0.2 rounded font-medium">শিক্ষক</span>
                            )}
                            {user.type === 'staff' && (
                              <span className="text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded font-medium">স্টাফ</span>
                            )}
                            {user.type === 'custom' && (
                              <span className="text-[10px] bg-purple-50 text-purple-700 px-1.5 py-0.2 rounded font-medium">অ্যাডমিন</span>
                            )}
                          </p>
                          <p className="font-mono text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            আইডি: <span className="font-semibold text-slate-700 dark:text-slate-300">{user.displayId}</span>
                            {user.mobile && <span> • 📱 {user.mobile}</span>}
                          </p>
                          {isSuperAdmin && selectedInstitutionFilter === 'all' && user.institutionName && (
                            <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium mt-0.5 truncate">
                              {user.institutionName}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Assigned Roles */}
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1.5 max-w-xs">
                        {assignedRoles.map((r) => {
                          const meta = ROLE_METAS[r] || {
                            labelBn: r,
                            icon: '🔹',
                            badgeBg: 'bg-slate-100',
                            badgeText: 'text-slate-800',
                            badgeBorder: 'border-slate-200',
                          };
                          return (
                            <span
                              key={r}
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}
                            >
                              <span>{meta.icon}</span>
                              <span>{meta.labelBn}</span>
                            </span>
                          );
                        })}
                      </div>
                    </td>

                    {/* Password / 6-Digit PIN Status & Admin Reveal */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {user.login_disabled ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 dark:border-rose-800">
                            <ShieldOff className="w-3.5 h-3.5 text-rose-500" />
                            <span>লগইন বিচ্ছিন্ন</span>
                          </span>
                        ) : isTargetSuper ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 border-purple-200 dark:border-purple-800">
                            <Lock className="w-3.5 h-3.5 text-purple-500" />
                            <span>সুরক্ষিত (সুপার অ্যাডমিন)</span>
                          </span>
                        ) : revealedPin ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800">
                            <span className="font-mono text-xs font-extrabold text-indigo-800 dark:text-indigo-200 tracking-wider select-all">
                              {revealedPin}
                            </span>
                            {onCopyUserPin && (
                              <button
                                type="button"
                                onClick={() => onCopyUserPin(revealedPin, user.name)}
                                className="p-1 rounded-md text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer"
                                title="পিন/পাসওয়ার্ড কপি করুন"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {onHideUserPin && (
                              <button
                                type="button"
                                onClick={() => onHideUserPin(user)}
                                className="p-1 rounded-md text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title="লুকান"
                              >
                                <EyeOff className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800">
                              <Key className="w-3.5 h-3.5 text-emerald-600" />
                              <span>৬-অঙ্কের পিন সক্রিয়</span>
                            </span>
                            {manageable && onRevealUserPin && (
                              <button
                                type="button"
                                disabled={isRevealing}
                                onClick={() => void onRevealUserPin(user)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/70 border border-indigo-200 dark:border-indigo-800 transition-colors cursor-pointer disabled:opacity-60"
                                title="বর্তমান পিন/পাসওয়ার্ড দেখুন"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>{isRevealing ? 'লোড...' : 'দেখুন'}</span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>

                    {/* Account Status */}
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                          isActive
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-400'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                        {isActive ? 'সক্রিয়' : 'স্থগিত'}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4 text-right">
                      {(canManageUser
                        ? !canManageUser(user)
                        : (user.role === 'super_admin' || user.roles?.includes('super_admin')) && !isSuperAdmin) ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                          <Lock className="w-3 h-3" />
                          <span>সংরক্ষিত</span>
                        </span>
                      ) : (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => onOpenPasswordReset(user)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-amber-900 dark:text-amber-200 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/80 border border-amber-200 dark:border-amber-800 transition-all shadow-2xs"
                            title="পাসওয়ার্ড রিসেট করুন"
                          >
                            <Key className="w-3.5 h-3.5 text-amber-600" />
                            <span>পাসওয়ার্ড রিসেট</span>
                          </button>

                          <button
                            onClick={() => onOpenEditRoles(user)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 active:scale-95 transition-all shadow-xs"
                            title="রোল ও পারমিশন পরিবর্তন করুন"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            <span>রোল ও পারমিশন</span>
                          </button>

                          <button
                            onClick={() => onToggleStatusQuick(user)}
                            className={`p-1.5 rounded-xl transition-colors ${
                              isActive
                                ? 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                            }`}
                            title={isActive ? 'একাউন্ট স্থগিত করুন' : 'একাউন্ট সক্রিয় করুন'}
                          >
                            {isActive ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                          </button>

                          {onRequestDeleteUser && canDeleteUser && canDeleteUser(user) && (
                            <button
                              type="button"
                              onClick={() => onRequestDeleteUser(user)}
                              className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title="ডিলিট করুন (রিসাইকেল বিনে সংরক্ষিত থাকবে)"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
