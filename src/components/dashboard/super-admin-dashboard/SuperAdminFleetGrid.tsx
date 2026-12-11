import React from 'react';
import {
  Building2,
  Users,
  ArrowRight,
  Globe,
  CheckCircle2,
  Copy,
  Check,
  Search,
  GraduationCap,
  Briefcase,
} from 'lucide-react';
import { Institution } from '../../../types';
import {
  TenantCategoryFilter,
  getCategoryLabel,
  isMadrasaInstitutionCategory,
} from './superAdminDashboardHelpers';

interface SuperAdminFleetGridProps {
  institutions: Institution[];
  filteredInstitutions: Institution[];
  activeInstitution?: Institution;
  allStudents: any[];
  allTeachers: any[];
  allStaff: any[];
  searchTerm: string;
  setSearchTerm: (val: string) => void;
  categoryFilter: TenantCategoryFilter;
  setCategoryFilter: (filter: TenantCategoryFilter) => void;
  copiedInstId: string | null;
  getPublicLink?: (instId: string) => string;
  onCopyLink: (instId: string) => void;
  onSwitchTenant: (instId: string, name: string) => void;
  onPreviewPublicSite: (instId: string) => void;
  onUpdateStatus: (instId: string, status: 'active' | 'suspended') => void;
}

export const SuperAdminFleetGrid: React.FC<SuperAdminFleetGridProps> = ({
  institutions,
  filteredInstitutions,
  activeInstitution,
  allStudents,
  allTeachers,
  allStaff,
  searchTerm,
  setSearchTerm,
  categoryFilter,
  setCategoryFilter,
  copiedInstId,
  getPublicLink,
  onCopyLink,
  onSwitchTenant,
  onPreviewPublicSite,
  onUpdateStatus,
}) => {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-indigo-600" />
            <span>মাল্টি-টেন্যান্ট প্রতিষ্ঠান ও ক্যাম্পাস বহর (Active Tenant Fleet)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            এক ক্লিকে যেকোনো প্রতিষ্ঠানে স্যুইচ করুন বা তাদের স্বতন্ত্র পাবলিক ওয়েবসাইট ও পোর্টাল পরিচালনা করুন
          </p>
        </div>

        {/* Interactive Filters & Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="নাম বা কোড দিয়ে খুঁজুন..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Segmented filter buttons */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              onClick={() => setCategoryFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                categoryFilter === 'all'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              সকল ({institutions.length})
            </button>
            <button
              onClick={() => setCategoryFilter('madrasa')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                categoryFilter === 'madrasa'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              মাদ্রাসা
            </button>
            <button
              onClick={() => setCategoryFilter('school')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                categoryFilter === 'school'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              স্কুল ও অন্যান্য
            </button>
            <button
              onClick={() => setCategoryFilter('active')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                categoryFilter === 'active'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              সক্রিয়
            </button>
          </div>
        </div>
      </div>

      {/* Tenant Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredInstitutions.map((inst) => {
          const isCurrent = inst.id === activeInstitution?.id;
          const publicLink = getPublicLink ? getPublicLink(inst.id) : `/#/inst/${inst.id}`;

          const instStudentsCount = allStudents.filter((s: any) => (s.institution_id || 'inst-001') === inst.id).length;
          const instTeachersCount = allTeachers.filter((t: any) => (t.institution_id || 'inst-001') === inst.id).length;
          const instStaffCount = allStaff.filter((st: any) => (st.institution_id || 'inst-001') === inst.id).length;

          return (
            <div
              key={inst.id}
              className={`p-5 rounded-2xl border transition-all space-y-4 ${
                isCurrent
                  ? 'bg-gradient-to-br from-indigo-50/50 via-white to-slate-50 dark:from-indigo-950/20 dark:via-slate-900 dark:to-slate-900 border-indigo-400 dark:border-indigo-600/70 shadow-xs ring-1 ring-indigo-400/20'
                  : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              {/* Header row */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-base shrink-0 overflow-hidden shadow-xs"
                    style={{ backgroundColor: inst.theme_color || '#047857' }}
                  >
                    {inst.logo_url ? (
                      <img
                        src={inst.logo_url}
                        alt={inst.name_bn}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      inst.name_bn?.charAt(0) || 'ই'
                    )}
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {inst.name_bn}
                      </h3>
                      {isCurrent && (
                        <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                          (বর্তমান পরিচালিত)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {inst.name_en || 'English Name Pending'}
                    </p>
                    {/* Zero-pill unboxed metadata */}
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 pt-1">
                      <span className="font-mono text-slate-700 dark:text-slate-300 font-semibold">{inst.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{getCategoryLabel(inst.category)}</span>
                      <span aria-hidden="true">·</span>
                      <span>সেশন: {inst.current_session || '২০২৬'}</span>
                      <span aria-hidden="true">·</span>
                      <span className={inst.status === 'active' ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-rose-500 font-medium'}>
                        {inst.status === 'active' ? 'সক্রিয়' : 'স্থগিত'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status Toggle Button */}
                <button
                  onClick={() => onUpdateStatus(inst.id, inst.status === 'active' ? 'suspended' : 'active')}
                  className={`text-[11px] font-semibold px-2 py-1 rounded-lg border transition-colors cursor-pointer ${
                    inst.status === 'active'
                      ? 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600'
                      : 'border-emerald-200 dark:border-emerald-800 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                  }`}
                >
                  {inst.status === 'active' ? 'স্থগিত করুন' : 'সক্রিয় করুন'}
                </button>
              </div>

              {/* Individual Headcount Roster: Students, Teachers & Staff */}
              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
                <div className="flex items-center gap-2 p-1.5 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40">
                  <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">ছাত্র-ছাত্রী</div>
                    <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white tabular-nums leading-tight">
                      {instStudentsCount} <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">জন</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 p-1.5 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40">
                  <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <Users className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">শিক্ষক</div>
                    <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white tabular-nums leading-tight">
                      {instTeachersCount} <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">জন</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 p-1.5 rounded-lg bg-amber-50/60 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40">
                  <div className="w-7 h-7 rounded-lg bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">কর্মচারী</div>
                    <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white tabular-nums leading-tight">
                      {instStaffCount} <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">জন</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Dedicated Public Link & ERP Domain Bar */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    স্বতন্ত্র পাবলিক ওয়েবসাইট ও ERP লিংক
                  </span>
                  <span className="font-mono text-xs text-slate-700 dark:text-slate-300 font-medium truncate block select-all mt-0.5">
                    {publicLink}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => onCopyLink(inst.id)}
                    className="px-2.5 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                    title="লিংক কপি করুন"
                  >
                    {copiedInstId === inst.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>কপি হয়েছে</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                        <span>কপি</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => onPreviewPublicSite(inst.id)}
                    className="px-2.5 py-1 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                    title="পাবলিক ওয়েবসাইট প্রিভিউ"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>সাইট দেখুন</span>
                  </button>
                </div>
              </div>

              {/* Footer action bar */}
              <div className="flex items-center justify-between pt-1">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <span>প্রধান: {inst.principal_name || (isMadrasaInstitutionCategory(inst.category) ? 'মুহতামিম/অধ্যক্ষ' : 'অধ্যক্ষ/প্রধান শিক্ষক')}</span>
                </div>

                {isCurrent ? (
                  <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>বর্তমানে পরিচালিত হচ্ছে</span>
                  </div>
                ) : (
                  <button
                    onClick={() => onSwitchTenant(inst.id, inst.name_bn)}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-indigo-600 text-white dark:bg-slate-700 dark:hover:bg-indigo-600 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                  >
                    <span>পরিচালনা করুন</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {filteredInstitutions.length === 0 && (
          <div className="col-span-full p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-500">
            <Building2 className="w-8 h-8 mx-auto text-slate-400 mb-2 opacity-50" />
            <p className="text-sm font-semibold">কোনো প্রতিষ্ঠান পাওয়া যায়নি</p>
            <p className="text-xs text-slate-400 mt-1">অন্য কোনো নাম বা ফিল্টার দিয়ে পুনরায় চেষ্টা করুন</p>
          </div>
        )}
      </div>
    </div>
  );
};
