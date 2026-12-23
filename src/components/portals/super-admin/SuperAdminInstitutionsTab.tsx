import React, { useState, useMemo } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Globe,
  MapPin,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { getCategoryLabel, MADRASA_CATEGORIES } from './superAdminHelpers';
import { useERP } from '../../../context/ERPContext';
import { fetchWithAuthRetry } from '../../../utils/safeStorage';
import { SuperAdminDomainQueuePanel } from './SuperAdminDomainQueuePanel';
import { InstitutionLogoBadge } from '../../common/InstitutionLogoBadge';
import { TypedConfirmModal } from '../../common/TypedConfirmModal';

interface SuperAdminInstitutionsTabProps {
  institution: any;
  institutions: any[];
  allStudents: any[];
  allTeachers: any[];
  allStaff: any[];
  getPublicLink?: (instId: string) => string;
  copyPublicLink?: (instId: string) => void;
  switchInstitution: (instId: string) => void;
  updateInstitutionStatus: (instId: string, status: 'active' | 'suspended') => Promise<boolean> | void;
  setCurrentView: (view: any) => void;
  onOpenCreateModal: () => void;
}

export const SuperAdminInstitutionsTab: React.FC<SuperAdminInstitutionsTabProps> = ({
  institution,
  institutions,
  allStudents,
  allTeachers,
  allStaff,
  getPublicLink,
  copyPublicLink,
  switchInstitution,
  updateInstitutionStatus,
  setCurrentView,
  onOpenCreateModal,
}) => {
  const {
    platformDomainConfig,
    applyServerInstitutionUpdate,
    updateInstitution,
    navigateToSuperAdminTab,
    showToast,
  } = useERP();
  const baseDomain = platformDomainConfig?.base_domain || 'cdhnm.top';

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'madrasa' | 'school'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');

  const [suspendTarget, setSuspendTarget] = useState<any | null>(null);
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);

  const [editingSubdomainInstId, setEditingSubdomainInstId] = useState<string | null>(null);
  const [subdomainDraft, setSubdomainDraft] = useState('');
  const [savingSubdomain, setSavingSubdomain] = useState(false);

  const [editingPlanInstId, setEditingPlanInstId] = useState<string | null>(null);
  const [planDraft, setPlanDraft] = useState({
    subscription_plan: 'standard',
    subscription_status: 'active',
    ai_quota_limit: '500',
    is_verified: true,
  });
  const [savingPlan, setSavingPlan] = useState(false);

  const filteredInstitutions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return institutions.filter((inst) => {
      if (statusFilter !== 'all' && (inst.status || 'active') !== statusFilter) return false;
      const isMadrasa = MADRASA_CATEGORIES.includes(inst.category);
      if (categoryFilter === 'madrasa' && !isMadrasa) return false;
      if (categoryFilter === 'school' && isMadrasa) return false;
      if (!q) return true;
      return (
        String(inst.name_bn || '').toLowerCase().includes(q) ||
        String(inst.name_en || '').toLowerCase().includes(q) ||
        String(inst.code || '').toLowerCase().includes(q) ||
        String(inst.subdomain || '').toLowerCase().includes(q) ||
        String(inst.domain || '').toLowerCase().includes(q)
      );
    });
  }, [institutions, searchQuery, categoryFilter, statusFilter]);

  const handleSaveSubdomain = async (instId: string) => {
    setSavingSubdomain(true);
    try {
      const res = await fetchWithAuthRetry(
        '/api/domains/subdomain',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ institution_id: instId, subdomain: subdomainDraft.trim().toLowerCase() }),
        },
        instId
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast(data?.error || 'সাব-ডোমেইন সংরক্ষণ করা যায়নি।', 'error');
        return;
      }
      const updatedInst = data?.institution || data?.data?.institution;
      if (updatedInst && applyServerInstitutionUpdate) {
        applyServerInstitutionUpdate(updatedInst);
      }
      setEditingSubdomainInstId(null);
      showToast(data?.message || 'সাব-ডোমেইন সফলভাবে হালনাগাদ হয়েছে।', 'success');
    } catch {
      showToast('সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।', 'error');
    } finally {
      setSavingSubdomain(false);
    }
  };

  const handleOpenPlanEditor = (inst: any) => {
    setEditingPlanInstId(inst.id);
    setPlanDraft({
      subscription_plan: String(inst.subscription_plan || 'standard'),
      subscription_status: String(inst.subscription_status || 'active'),
      ai_quota_limit: String(inst.ai_quota_limit ?? 500),
      is_verified: Boolean(inst.is_verified ?? true),
    });
  };

  const handleSavePlan = async (instId: string) => {
    setSavingPlan(true);
    try {
      const ok = await updateInstitution({
        id: instId,
        subscription_plan: planDraft.subscription_plan,
        subscription_status: planDraft.subscription_status,
        ai_quota_limit: Math.max(0, Number(planDraft.ai_quota_limit) || 0),
        is_verified: planDraft.is_verified,
      } as any);
      if (ok) {
        setEditingPlanInstId(null);
        showToast('প্রতিষ্ঠানের প্ল্যান ও কোটা সফলভাবে হালনাগাদ হয়েছে।', 'success');
      } else {
        showToast('সার্ভারে প্ল্যান ও কোটা সংরক্ষণ করা যায়নি।', 'error');
      }
    } finally {
      setSavingPlan(false);
    }
  };

  const handleConfirmSuspend = async () => {
    if (!suspendTarget) return;
    setStatusBusyId(suspendTarget.id);
    try {
      const ok = await updateInstitutionStatus(suspendTarget.id, 'suspended');
      if (ok !== false) {
        setSuspendTarget(null);
      }
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleActivate = async (instId: string) => {
    setStatusBusyId(instId);
    try {
      await updateInstitutionStatus(instId, 'active');
    } finally {
      setStatusBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">মোট নিবন্ধিত প্রতিষ্ঠান</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{institutions.length} টি</p>
            <p className="text-[10px] text-emerald-600 font-semibold mt-0.5">মাল্টি-টেন্যান্ট ডেটাবেজ আইসোলেটেড</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center font-bold text-lg">
            <Building2 className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">সক্রিয় প্রতিষ্ঠান</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {institutions.filter((i) => i.status === 'active').length} টি
            </p>
            <p className="text-[10px] text-slate-400 font-medium mt-0.5">
              স্থগিত: {institutions.filter((i) => i.status === 'suspended').length} টি
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center font-bold text-lg">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">বর্তমান সক্রিয় টেন্যান্ট</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-[180px] mt-1">
              {institution?.name_bn || 'প্রতিষ্ঠান'}
            </p>
            <p className="text-[10px] font-mono text-slate-500 mt-0.5">{institution?.code || ''}</p>
          </div>
          <InstitutionLogoBadge
            logoUrl={institution?.logo_url}
            name={institution?.name_bn}
            themeColor={institution?.theme_color}
            sizeClass="w-12 h-12"
            roundedClass="rounded-xl"
            textClass="text-base"
          />
        </div>
      </div>

      {/* Institution List Header + Search & Filters */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-emerald-600" />
              শিক্ষা প্রতিষ্ঠান তালিকা ও ক্লাউড টেন্যান্ট কন্ট্রোল (Multi-Tenant Management)
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              নূরানী, কওমি, হিফজ মাদ্রাসা, স্কুল, কলেজ, কিন্ডারগার্টেন ও টেকনিক্যাল ইনস্টিটিউট সাপোর্ট
            </p>
          </div>
          <button
            onClick={onOpenCreateModal}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            নতুন প্রতিষ্ঠান নিবন্ধন করুন
          </button>
        </div>

        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="প্রতিষ্ঠানের নাম, কোড, সাব-ডোমেইন বা ডোমেইন দিয়ে খুঁজুন..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as any)}
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">সকল ক্যাটাগরি</option>
              <option value="madrasa">মাদ্রাসা (নূরানী/কওমি/হিফজ)</option>
              <option value="school">স্কুল ও অন্যান্য</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">সকল স্ট্যাটাস ({institutions.length})</option>
              <option value="active">সক্রিয়</option>
              <option value="suspended">স্থগিত</option>
            </select>
          </div>
        </div>
      </div>

      {/* Centralized Custom Domain Governance Queue */}
      <SuperAdminDomainQueuePanel />

      {/* Institutions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredInstitutions.map((inst) => {
          const isActive = inst.id === institution.id;
          const instStudents = allStudents.filter((s) => (s.institution_id || 'inst-001') === inst.id);
          const instTeachers = allTeachers.filter((t) => (t.institution_id || 'inst-001') === inst.id);
          const instStaff = allStaff.filter((st) => (st.institution_id || 'inst-001') === inst.id);

          return (
            <div
              key={inst.id}
              className={`bg-white dark:bg-slate-800 rounded-2xl border transition-all p-5 space-y-4 shadow-xs ${
                isActive
                  ? 'border-emerald-500 dark:border-emerald-500 ring-2 ring-emerald-500/20'
                  : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <InstitutionLogoBadge
                    logoUrl={inst.logo_url}
                    name={inst.name_bn}
                    themeColor={inst.theme_color}
                    sizeClass="w-12 h-12"
                    roundedClass="rounded-xl"
                    textClass="text-lg"
                  />
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-slate-900 dark:text-white text-sm">{inst.name_bn}</h4>
                      {isActive && (
                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          · বর্তমান সক্রিয়
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{inst.name_en}</p>
                    {inst.name_ar && (
                      <p className="text-xs text-slate-400 dark:text-slate-500 font-arabic mt-0.5" dir="rtl">
                        {inst.name_ar}
                      </p>
                    )}
                  </div>
                </div>

                <span
                  className={`text-xs font-semibold shrink-0 flex items-center gap-1.5 ${
                    inst.status === 'active'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${inst.status === 'active' ? 'bg-emerald-500' : 'bg-rose-500'}`}
                  />
                  {inst.status === 'active' ? 'সক্রিয়' : 'স্থগিত'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs py-2 border-y border-slate-100 dark:border-slate-700/60">
                <div>
                  <span className="text-slate-400 block text-[10px]">কোড / EIIN</span>
                  <strong className="font-mono text-slate-800 dark:text-slate-200">{inst.code}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">ক্যাটাগরি</span>
                  <strong className="text-slate-800 dark:text-slate-200">{getCategoryLabel(inst?.category)}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">
                    {MADRASA_CATEGORIES.includes(inst.category) ? 'প্রধান / মুহতামিম' : 'অধ্যক্ষ / প্রধান শিক্ষক'}
                  </span>
                  <span className="text-slate-700 dark:text-slate-300 truncate block">{inst.principal_name}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">প্ল্যান ও কোটা</span>
                  <div className="flex items-center gap-1.5">
                    <strong className="font-mono text-indigo-700 dark:text-indigo-400 uppercase">
                      {inst.subscription_plan || 'Standard'}
                    </strong>
                    <button
                      type="button"
                      onClick={() =>
                        editingPlanInstId === inst.id
                          ? setEditingPlanInstId(null)
                          : handleOpenPlanEditor(inst)
                      }
                      className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                      title="প্ল্যান ও কোটা সম্পাদনা করুন"
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Inline Super Admin Plan & Quota Governance Editor */}
              {editingPlanInstId === inst.id && (
                <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-indigo-900 dark:text-indigo-200">প্ল্যান ও কোটা কনফিগারেশন</span>
                    <button
                      type="button"
                      onClick={() => setEditingPlanInstId(null)}
                      className="text-slate-500 hover:text-slate-800"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-0.5">প্ল্যান</label>
                      <select
                        value={planDraft.subscription_plan}
                        onChange={(e) => setPlanDraft({ ...planDraft, subscription_plan: e.target.value })}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs"
                      >
                        <option value="free">Free</option>
                        <option value="starter">Starter</option>
                        <option value="standard">Standard</option>
                        <option value="pro">Pro</option>
                        <option value="enterprise">Enterprise</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-0.5">সাবস্ক্রিপশন স্ট্যাটাস</label>
                      <select
                        value={planDraft.subscription_status}
                        onChange={(e) => setPlanDraft({ ...planDraft, subscription_status: e.target.value })}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs"
                      >
                        <option value="active">Active</option>
                        <option value="trial">Trial</option>
                        <option value="expired">Expired</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-0.5">AI কোটা লিমিট</label>
                      <input
                        type="number"
                        min={0}
                        value={planDraft.ai_quota_limit}
                        onChange={(e) => setPlanDraft({ ...planDraft, ai_quota_limit: e.target.value })}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-0.5">
                        SMS / WhatsApp কোটা
                      </label>
                      <button
                        type="button"
                        onClick={() => navigateToSuperAdminTab?.('sms')}
                        className="w-full px-2 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                      >
                        কেন্দ্রীয় SMS কোটা হাব খুলুন
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300 font-semibold">
                      <input
                        type="checkbox"
                        checked={planDraft.is_verified}
                        onChange={(e) => setPlanDraft({ ...planDraft, is_verified: e.target.checked })}
                      />
                      ভেরিফাইড প্রতিষ্ঠান
                    </label>
                    <button
                      type="button"
                      disabled={savingPlan}
                      onClick={() => handleSavePlan(inst.id)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                    >
                      {savingPlan ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
                    </button>
                  </div>
                </div>
              )}

              {/* Headcounts */}
              <div className="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-150 dark:border-slate-700/80 text-center my-1.5">
                <div className="p-1 rounded-lg bg-white dark:bg-slate-800 shadow-2xs">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">ছাত্র-ছাত্রী</span>
                  <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                    {instStudents.length} জন
                  </span>
                </div>
                <div className="p-1 rounded-lg bg-white dark:bg-slate-800 shadow-2xs">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">শিক্ষক</span>
                  <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">
                    {instTeachers.length} জন
                  </span>
                </div>
                <div className="p-1 rounded-lg bg-white dark:bg-slate-800 shadow-2xs">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">কর্মচারী</span>
                  <span className="text-xs font-black text-amber-600 dark:text-amber-400">{instStaff.length} জন</span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                <span className="truncate">{inst.address_bn}</span>
              </div>

              {/* Subdomain & Custom Domain Info + Inline Subdomain Editor */}
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/80 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">সাব-ডোমেইন:</span>
                      {editingSubdomainInstId === inst.id ? (
                        <div className="flex items-center gap-1 flex-wrap">
                          <div className="flex items-center rounded-lg border border-emerald-400 dark:border-emerald-600 bg-white dark:bg-slate-800 overflow-hidden">
                            <input
                              type="text"
                              value={subdomainDraft}
                              onChange={(e) =>
                                setSubdomainDraft(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
                              }
                              placeholder="slug"
                              className="w-28 px-2 py-0.5 text-xs font-mono text-slate-900 dark:text-white bg-transparent focus:outline-none"
                              disabled={savingSubdomain}
                            />
                            <span className="px-1.5 py-0.5 text-[10px] font-mono text-slate-500 bg-slate-100 dark:bg-slate-700">
                              .{baseDomain}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={savingSubdomain}
                            onClick={() => handleSaveSubdomain(inst.id)}
                            className="p-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
                            title="সংরক্ষণ করুন"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={savingSubdomain}
                            onClick={() => setEditingSubdomainInstId(null)}
                            className="p-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                            title="বাতিল"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {inst.subdomain ? `${inst.subdomain}.${baseDomain}` : 'নির্ধারিত নয়'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSubdomainInstId(inst.id);
                              setSubdomainDraft(inst.subdomain || '');
                            }}
                            className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                            title="সাব-ডোমেইন পরিবর্তন করুন"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>এডিট</span>
                          </button>
                        </>
                      )}
                    </div>
                    {inst.domain && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                          কাস্টম ডোমেইন:
                        </span>
                        <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 select-all">
                          {inst.domain}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Dedicated Public Website & ERP Link */}
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                      স্বতন্ত্র পাবলিক ওয়েবসাইট ও ERP লিংক:
                    </span>
                    <span className="font-mono text-xs text-emerald-700 dark:text-emerald-400 font-semibold truncate block select-all">
                      {getPublicLink ? getPublicLink(inst.id) : `/#/inst/${inst.id}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => (copyPublicLink ? copyPublicLink(inst.id) : null)}
                      className="px-2.5 py-1 text-xs font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg flex items-center gap-1 shadow-2xs cursor-pointer"
                      title="এই প্রতিষ্ঠানের স্বতন্ত্র লিংক কপি করুন"
                    >
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                      কপি
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        switchInstitution(inst.id);
                        setCurrentView('public_website');
                      }}
                      className="px-2.5 py-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg flex items-center gap-1 shadow-2xs cursor-pointer"
                      title="এই প্রতিষ্ঠানের পাবলিক ওয়েবসাইট দেখুন"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      সাইট দেখুন
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={statusBusyId === inst.id}
                    onClick={() => {
                      if (inst.status === 'active') {
                        setSuspendTarget(inst);
                      } else {
                        void handleActivate(inst.id);
                      }
                    }}
                    className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                      inst.status === 'active'
                        ? 'border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:hover:bg-rose-950'
                        : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50 dark:border-emerald-800 dark:hover:bg-emerald-950'
                    }`}
                  >
                    {inst.status === 'active' ? 'স্থগিত করুন' : 'সক্রিয় করুন'}
                  </button>
                </div>

                {isActive ? (
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50">
                    <CheckCircle2 className="w-4 h-4" />
                    সক্রিয় মোডে চলছে
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchInstitution(inst.id)}
                    className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    <span>এই প্রতিষ্ঠানে সুইচ করুন</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {filteredInstitutions.length === 0 && (
          <div className="col-span-full p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-500">
            <Building2 className="w-8 h-8 mx-auto text-slate-400 mb-2 opacity-50" />
            <p className="text-sm font-semibold">ফিল্টারের সাথে মিলে এমন কোনো প্রতিষ্ঠান পাওয়া যায়নি</p>
          </div>
        )}
      </div>

      <TypedConfirmModal
        isOpen={Boolean(suspendTarget)}
        title="প্রতিষ্ঠান স্থগিত (Suspend) নিশ্চিতকরণ"
        description={`আপনি "${suspendTarget?.name_bn || ''}" প্রতিষ্ঠানটি সাময়িকভাবে স্থগিত করতে যাচ্ছেন। স্থগিত অবস্থায় এই প্রতিষ্ঠানের কোনো ইউজার লগইন বা API ব্যবহার করতে পারবে না।`}
        warningBullets={[
          'সুপার অ্যাডমিন এক্সেস সর্বদা সচল থাকবে।',
          'সর্বশেষ সক্রিয় প্রতিষ্ঠানটি সার্ভার স্বয়ংক্রিয়ভাবে সুরক্ষিত রাখবে।',
          'এই অ্যাকশনটি স্থায়ী সার্ভার অডিট লগে সংরক্ষিত হবে।',
        ]}
        confirmPhrase="SUSPEND"
        confirmButtonLabel="প্রতিষ্ঠান স্থগিত করুন"
        variant="danger"
        isProcessing={Boolean(suspendTarget && statusBusyId === suspendTarget.id)}
        onConfirm={handleConfirmSuspend}
        onClose={() => setSuspendTarget(null)}
      />
    </div>
  );
};
