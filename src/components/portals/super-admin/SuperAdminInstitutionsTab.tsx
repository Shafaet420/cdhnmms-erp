import React, { useState } from 'react';
import { Building2, Check, CheckCircle2, Copy, Edit3, Globe, MapPin, Plus, X } from 'lucide-react';
import { getCategoryLabel, MADRASA_CATEGORIES } from './superAdminHelpers';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { useERP } from '../../../context/ERPContext';
import { fetchWithAuthRetry } from '../../../utils/safeStorage';
import { SuperAdminDomainQueuePanel } from './SuperAdminDomainQueuePanel';

interface SuperAdminInstitutionsTabProps {
  institution: any;
  institutions: any[];
  allStudents: any[];
  allTeachers: any[];
  allStaff: any[];
  getPublicLink?: (instId: string) => string;
  copyPublicLink?: (instId: string) => void;
  switchInstitution: (instId: string) => void;
  updateInstitutionStatus: (instId: string, status: 'active' | 'suspended') => void;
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
  const { platformDomainConfig, applyServerInstitutionUpdate, showToast } = useERP();
  const baseDomain = platformDomainConfig?.base_domain || 'cdhnm.top';

  const [confirmSuspendId, setConfirmSuspendId] = useState<string | null>(null);
  const [editingSubdomainInstId, setEditingSubdomainInstId] = useState<string | null>(null);
  const [subdomainDraft, setSubdomainDraft] = useState('');
  const [savingSubdomain, setSavingSubdomain] = useState(false);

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
          <div
            className="w-12 h-12 rounded-xl text-white flex items-center justify-center font-bold text-base shadow-sm shrink-0"
            style={{ backgroundColor: institution?.theme_color || '#047857' }}
          >
            {(institution?.name_bn || 'প').charAt(0)}
          </div>
        </div>
      </div>

      {/* Institution List Header */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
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
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors"
        >
          <Plus className="w-4 h-4" />
          নতুন প্রতিষ্ঠান নিবন্ধন করুন
        </button>
      </div>

      {/* Centralized Custom Domain Governance Queue */}
      <SuperAdminDomainQueuePanel />

      {/* Institutions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {institutions.map((inst) => {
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
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-lg shrink-0 overflow-hidden shadow-xs"
                    style={{ backgroundColor: inst.theme_color || '#047857' }}
                  >
                    {inst.logo_url && isSafeClientUrl(inst.logo_url, false) ? (
                      <img
                        src={inst.logo_url}
                        alt={inst?.name_bn || 'Logo'}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      (inst?.name_bn || 'প').charAt(0)
                    )}
                  </div>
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
                  <span className="text-slate-400 block text-[10px]">সেশন</span>
                  <strong className="font-mono text-slate-800 dark:text-slate-200">{inst.current_session}</strong>
                </div>
              </div>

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
                      onClick={() => (copyPublicLink ? copyPublicLink(inst.id) : null)}
                      className="px-2.5 py-1 text-xs font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg flex items-center gap-1 shadow-2xs cursor-pointer"
                      title="এই প্রতিষ্ঠানের স্বতন্ত্র লিংক কপি করুন"
                    >
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                      কপি
                    </button>
                    <button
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
                    onClick={() => {
                      if (inst.status === 'active') {
                        if (confirmSuspendId !== inst.id) {
                          setConfirmSuspendId(inst.id);
                          return;
                        }
                        setConfirmSuspendId(null);
                        updateInstitutionStatus(inst.id, 'suspended');
                      } else {
                        setConfirmSuspendId(null);
                        updateInstitutionStatus(inst.id, 'active');
                      }
                    }}
                    onBlur={() => {
                      if (confirmSuspendId === inst.id) setConfirmSuspendId(null);
                    }}
                    className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                      inst.status === 'active'
                        ? confirmSuspendId === inst.id
                          ? 'bg-rose-600 text-white border-rose-700 hover:bg-rose-700'
                          : 'border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:hover:bg-rose-950'
                        : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50 dark:border-emerald-800 dark:hover:bg-emerald-950'
                    }`}
                  >
                    {inst.status === 'active'
                      ? confirmSuspendId === inst.id
                        ? 'নিশ্চিত স্থগিত করুন?'
                        : 'স্থগিত করুন'
                      : 'সক্রিয় করুন'}
                  </button>
                </div>

                {isActive ? (
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50">
                    <CheckCircle2 className="w-4 h-4" />
                    সক্রিয় মোডে চলছে
                  </div>
                ) : (
                  <button
                    onClick={() => switchInstitution(inst.id)}
                    className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    <span>এই প্রতিষ্ঠানে সুইচ করুন</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
