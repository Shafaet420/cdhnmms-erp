import React, { useState, useEffect, useRef } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { fetchWithAuthRetry, safeStorage } from '../../utils/safeStorage';
import { AccessDeniedShield } from '../common/AccessDeniedShield';
import {
  CLIENT_INSTITUTION_ADMIN_ROLES,
  hasAnyRole,
  isUserAuthorizedForView,
} from '../../utils/examRoleGuards';
import { BookMarked, Bus, CreditCard, Home, Package, Sparkles } from 'lucide-react';
import {
  BookItem,
  FutureModuleTab,
  GatewayConfigState,
  HostelRoom,
  InventoryItem,
  IssuedBookRecord,
  RequisitionRecord,
  TransportRoute,
} from './future-modules/futureModulesHelpers';
import { FutureLibraryTab } from './future-modules/FutureLibraryTab';
import { FutureInventoryTab } from './future-modules/FutureInventoryTab';
import {
  FutureGatewaysTab,
  FutureHostelTab,
  FutureTransportTab,
} from './future-modules/FutureTransportHostelGatewaysTabs';
import {
  AddBookModal,
  AddInventoryModal,
  InventoryRequisitionModal,
  IssueBookModal,
} from './future-modules/FutureLibraryInventoryModals';
import {
  AddHostelRoomModal,
  AddTransportRouteModal,
  HostelAllotmentModal,
  TransportAllotmentModal,
} from './future-modules/FutureAllotmentModals';
import { getTodayBangladeshISOClient, isValidIPv4 } from './attendance-management/attendanceHelpers';

export const FutureModulesPortal: React.FC = () => {
  const {
    institution,
    showToast,
    paymentGateways = [],
    getInstitutionPaymentGateways,
    currentUserRole,
    currentUserRoles = [],
    currentUserDetails,
    setCurrentView,
  } = useERP();
  const { students, teachers, fetchMonthlyAttendance } = useAcademic();
  const [activeTab, setActiveTab] = useState<FutureModuleTab>('library');
  const [searchQuery, setSearchQuery] = useState('');

  const canManageGateways = hasAnyRole(currentUserRole, currentUserRoles, [
    ...CLIENT_INSTITUTION_ADMIN_ROLES,
    'accountant',
    'office_staff',
  ]);

  const isMadrasa =
    !institution.category ||
    ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(
      institution.category
    );
  const currentInstId = institution.id || 'inst-001';
  const sessionYr = institution.current_session || '২০২৬';
  const campusLocation = (institution.address_bn || institution.address || 'ক্যাম্পাস').split(',')[0]?.trim() || 'ক্যাম্পাস';
  const firstStudent = students[0];
  const firstTeacher = teachers[0];

  // Persisted tenant-isolated operational state (clean empty defaults — no hardcoded sample rows)
  const [books, setBooks] = useState<BookItem[]>(() =>
    safeStorage.getJSON<BookItem[]>(`cdhnms_ops_books_${currentInstId}`, [])
  );
  const [issuedBooks, setIssuedBooks] = useState<IssuedBookRecord[]>(() =>
    safeStorage.getJSON<IssuedBookRecord[]>(`cdhnms_ops_issued_${currentInstId}`, [])
  );
  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>(() =>
    safeStorage.getJSON<RequisitionRecord[]>(`cdhnms_ops_reqs_${currentInstId}`, [])
  );
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    safeStorage.getJSON<InventoryItem[]>(`cdhnms_ops_inv_${currentInstId}`, [])
  );
  const [routes, setRoutes] = useState<TransportRoute[]>(() =>
    safeStorage.getJSON<TransportRoute[]>(`cdhnms_ops_routes_${currentInstId}`, [])
  );
  const [rooms, setRooms] = useState<HostelRoom[]>(() =>
    safeStorage.getJSON<HostelRoom[]>(`cdhnms_ops_rooms_${currentInstId}`, [])
  );

  // Modals State
  const [showAddBookModal, setShowAddBookModal] = useState(false);
  const [selectedBookForIssue, setSelectedBookForIssue] = useState<BookItem | null>(null);
  const [selectedStudentForBook, setSelectedStudentForBook] = useState(students[0]?.id || '');
  const [bookDueReturnDate, setBookDueReturnDate] = useState(`${sessionYr}-০৪-১০`);

  const [showAddInventoryModal, setShowAddInventoryModal] = useState(false);
  const [showRequisitionModal, setShowRequisitionModal] = useState(false);
  const [showAddRouteModal, setShowAddRouteModal] = useState(false);
  const [showAddRoomModal, setShowAddRoomModal] = useState(false);
  const [isSyncingBiometric, setIsSyncingBiometric] = useState(false);

  const [selectedRouteForAllot, setSelectedRouteForAllot] = useState<TransportRoute | null>(null);
  const [selectedRoomForAllot, setSelectedRoomForAllot] = useState<HostelRoom | null>(null);
  const [allotStudentId, setAllotStudentId] = useState(students[0]?.id || '');

  const tenantGateways = getInstitutionPaymentGateways ? getInstitutionPaymentGateways(institution.id) : paymentGateways;
  const bkashGw = tenantGateways.find((g) => g.provider === 'bKash');
  const nagadGw = tenantGateways.find((g) => g.provider === 'Nagad');
  const rocketGw = tenantGateways.find((g) => g.provider === 'Rocket');

  const savedBio = safeStorage.getJSON<{ model?: string; ip?: string; lastSync?: string }>(
    `cdhnms_ops_biometric_${currentInstId}`,
    {}
  );

  const [gateways, setGateways] = useState<GatewayConfigState>({
    bkashMerchant: bkashGw?.merchant_number || '',
    bkashStatus: Boolean(bkashGw?.is_active),
    nagadMerchant: nagadGw?.merchant_number || '',
    nagadStatus: Boolean(nagadGw?.is_active),
    rocketMerchant: rocketGw?.merchant_number || '',
    rocketStatus: Boolean(rocketGw?.is_active),
    biometricModel: savedBio?.model || '',
    biometricIP: savedBio?.ip || '',
    biometricStatus: Boolean(savedBio?.model && savedBio?.ip),
    biometricLastSync: savedBio?.lastSync || '',
    rfidScannerStatus: Boolean(savedBio?.model && savedBio?.ip),
  });

  const [loadedInstId, setLoadedInstId] = useState<string>(currentInstId);

  // Sync live payment gateway state whenever tenant gateways update
  useEffect(() => {
    setGateways((prev) => ({
      ...prev,
      bkashMerchant: bkashGw?.merchant_number || '',
      bkashStatus: Boolean(bkashGw?.is_active),
      nagadMerchant: nagadGw?.merchant_number || '',
      nagadStatus: Boolean(nagadGw?.is_active),
      rocketMerchant: rocketGw?.merchant_number || '',
      rocketStatus: Boolean(rocketGw?.is_active),
    }));
  }, [bkashGw?.merchant_number, bkashGw?.is_active, nagadGw?.merchant_number, nagadGw?.is_active, rocketGw?.merchant_number, rocketGw?.is_active]);

  // Reload tenant state when switching institution
  useEffect(() => {
    const localBio = safeStorage.getJSON<{ model?: string; ip?: string; lastSync?: string }>(
      `cdhnms_ops_biometric_${currentInstId}`,
      {}
    );
    setBooks(safeStorage.getJSON<BookItem[]>(`cdhnms_ops_books_${currentInstId}`, []));
    setIssuedBooks(safeStorage.getJSON<IssuedBookRecord[]>(`cdhnms_ops_issued_${currentInstId}`, []));
    setRequisitions(safeStorage.getJSON<RequisitionRecord[]>(`cdhnms_ops_reqs_${currentInstId}`, []));
    setInventory(safeStorage.getJSON<InventoryItem[]>(`cdhnms_ops_inv_${currentInstId}`, []));
    setRoutes(safeStorage.getJSON<TransportRoute[]>(`cdhnms_ops_routes_${currentInstId}`, []));
    setRooms(safeStorage.getJSON<HostelRoom[]>(`cdhnms_ops_rooms_${currentInstId}`, []));
    setSelectedStudentForBook(firstStudent?.id || '');
    setAllotStudentId(firstStudent?.id || '');
    setGateways((prev) => ({
      ...prev,
      biometricModel: localBio?.model || '',
      biometricIP: localBio?.ip || '',
      biometricStatus: Boolean(localBio?.model && localBio?.ip),
      biometricLastSync: localBio?.lastSync || '',
    }));
    setLoadedInstId(currentInstId);

    // Hydrate from server persistence so data survives across devices/browsers
    let cancelled = false;
    fetchWithAuthRetry('/api/settings/modules-ops', { method: 'GET' }, currentInstId)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json?.success) return;
        const ops = json?.data?.futureModulesOps;
        if (!ops || typeof ops !== 'object') return;
        if (Array.isArray(ops.books)) setBooks(ops.books);
        if (Array.isArray(ops.issuedBooks)) setIssuedBooks(ops.issuedBooks);
        if (Array.isArray(ops.requisitions)) setRequisitions(ops.requisitions);
        if (Array.isArray(ops.inventory)) setInventory(ops.inventory);
        if (Array.isArray(ops.routes)) setRoutes(ops.routes);
        if (Array.isArray(ops.rooms)) setRooms(ops.rooms);
        if (ops.biometricConfig && typeof ops.biometricConfig === 'object') {
          const cfg = ops.biometricConfig;
          setGateways((prev) => ({
            ...prev,
            biometricModel: String(cfg.model || ''),
            biometricIP: String(cfg.ip || ''),
            biometricStatus: Boolean(cfg.model && cfg.ip),
            biometricLastSync: String(cfg.lastSync || ''),
          }));
          safeStorage.setJSON(`cdhnms_ops_biometric_${currentInstId}`, cfg);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentInstId]);

  const opsSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const opsHydratedRef = useRef(false);

  useEffect(() => {
    if (loadedInstId !== currentInstId) return;
    safeStorage.setJSON(`cdhnms_ops_books_${currentInstId}`, books);
    safeStorage.setJSON(`cdhnms_ops_issued_${currentInstId}`, issuedBooks);
    safeStorage.setJSON(`cdhnms_ops_reqs_${currentInstId}`, requisitions);
    safeStorage.setJSON(`cdhnms_ops_inv_${currentInstId}`, inventory);
    safeStorage.setJSON(`cdhnms_ops_routes_${currentInstId}`, routes);
    safeStorage.setJSON(`cdhnms_ops_rooms_${currentInstId}`, rooms);

    if (!opsHydratedRef.current) {
      opsHydratedRef.current = true;
      return;
    }
    if (opsSyncTimerRef.current) clearTimeout(opsSyncTimerRef.current);
    opsSyncTimerRef.current = setTimeout(() => {
      fetchWithAuthRetry(
        '/api/settings/modules-ops',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            futureModulesOps: { books, issuedBooks, requisitions, inventory, routes, rooms },
          }),
        },
        currentInstId
      ).catch(() => {});
    }, 600);
    return () => {
      if (opsSyncTimerRef.current) clearTimeout(opsSyncTimerRef.current);
    };
  }, [books, issuedBooks, requisitions, inventory, routes, rooms, currentInstId, loadedInstId]);

  const handleSaveBiometricConfig = async () => {
    const model = gateways.biometricModel.trim();
    const ip = gateways.biometricIP.trim();
    if (!model) {
      showToast('অনুগ্রহ করে বায়োমেট্রিক ডিভাইসের মডেল লিখুন।', 'warning');
      return;
    }
    if (ip && !isValidIPv4(ip)) {
      showToast('সঠিক IPv4 ঠিকানা দিন (যেমন: 192.168.1.201)।', 'error');
      return;
    }
    const biometricConfig = {
      model,
      ip,
      lastSync: gateways.biometricLastSync || '',
    };
    safeStorage.setJSON(`cdhnms_ops_biometric_${currentInstId}`, biometricConfig);
    setGateways((prev) => ({ ...prev, biometricStatus: Boolean(model && ip) }));
    try {
      const res = await fetchWithAuthRetry(
        '/api/settings/modules-ops',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ futureModulesOps: { biometricConfig } }),
        },
        currentInstId
      );
      if (res.ok) {
        showToast('বায়োমেট্রিক ডিভাইস কনফিগারেশন সার্ভারে সংরক্ষিত হয়েছে।', 'success');
      } else {
        showToast('স্থানীয়ভাবে সংরক্ষিত হয়েছে (সার্ভার সিঙ্ক ব্যর্থ)।', 'warning');
      }
    } catch {
      showToast('স্থানীয়ভাবে সংরক্ষিত হয়েছে।', 'info');
    }
  };

  const handleSyncBiometricAttendance = async () => {
    if (isSyncingBiometric) return;
    if (typeof window !== 'undefined' && !navigator.onLine) {
      showToast('ইন্টারনেট সংযোগ বিচ্ছিন্ন থাকায় হাজিরা সিঙ্ক করা যায়নি।', 'warning');
      return;
    }
    setIsSyncingBiometric(true);
    try {
      const currentMonth = getTodayBangladeshISOClient().slice(0, 7);
      const rows = fetchMonthlyAttendance ? await fetchMonthlyAttendance(currentMonth) : null;
      if (!Array.isArray(rows)) {
        showToast('সার্ভার থেকে হাজিরা ডাটা সিঙ্ক করা যায়নি।', 'error');
        return;
      }
      const stamp = new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
      const biometricConfig = {
        model: gateways.biometricModel.trim(),
        ip: gateways.biometricIP.trim(),
        lastSync: stamp,
      };
      setGateways((prev) => ({ ...prev, biometricLastSync: stamp }));
      safeStorage.setJSON(`cdhnms_ops_biometric_${currentInstId}`, biometricConfig);
      void fetchWithAuthRetry(
        '/api/settings/modules-ops',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ futureModulesOps: { biometricConfig } }),
        },
        currentInstId
      ).catch(() => {});
      showToast(`চলতি মাসের ${rows.length} টি হাজিরা রেকর্ড সার্ভার থেকে সফলভাবে সিঙ্ক হয়েছে।`, 'success');
    } catch {
      showToast('হাজিরা ডাটা সিঙ্ক করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setIsSyncingBiometric(false);
    }
  };

  const handleVerifyGateways = () => {
    const activeProviders = [
      gateways.bkashStatus && gateways.bkashMerchant ? 'bKash' : null,
      gateways.nagadStatus && gateways.nagadMerchant ? 'Nagad' : null,
      gateways.rocketStatus && gateways.rocketMerchant ? 'Rocket' : null,
    ].filter(Boolean) as string[];

    if (activeProviders.length === 0) {
      showToast(
        'কোনো সক্রিয় পেমেন্ট গেটওয়ে মার্চেন্ট নম্বর পাওয়া যায়নি। "গেটওয়ে কনফিগার করুন" বাটনে গিয়ে সেট করুন।',
        'warning'
      );
      return;
    }
    showToast(
      `সক্রিয় গেটওয়ে যাচাই সম্পন্ন: ${activeProviders.join(', ')} কনফিগার করা আছে।`,
      'success'
    );
  };

  if (
    !isUserAuthorizedForView(
      'future_modules',
      currentUserRole,
      currentUserRoles,
      currentUserDetails
    )
  ) {
    return (
      <AccessDeniedShield
        attemptedView="future_modules"
        userRole={currentUserRole}
        userRoles={currentUserRoles}
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner Header */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                ভবিষ্যৎ মডিউল ও অটোমেশন (Future-Ready Modules)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                লাইব্রেরি, ইনভেন্টরি, পরিবহন, হোস্টেল ও বায়োমেট্রিক/পেমেন্ট ইন্টিগ্রেশন
              </p>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex flex-wrap items-center p-1 bg-slate-100 dark:bg-slate-700/60 rounded-xl gap-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition-all cursor-pointer ${
              activeTab === 'library'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600'
            }`}
          >
            <BookMarked className="w-4 h-4" />
            <span>লাইব্রেরি</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition-all cursor-pointer ${
              activeTab === 'inventory'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>ইনভেন্টরি</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('transport')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition-all cursor-pointer ${
              activeTab === 'transport'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600'
            }`}
          >
            <Bus className="w-4 h-4" />
            <span>পরিবহন</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hostel')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition-all cursor-pointer ${
              activeTab === 'hostel'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>ছাত্রাবাস / হোস্টেল</span>
          </button>
          {canManageGateways && (
            <button
              type="button"
              onClick={() => setActiveTab('gateways')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition-all cursor-pointer ${
                activeTab === 'gateways'
                  ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600'
              }`}
            >
              <CreditCard className="w-4 h-4" />
              <span>স্মার্ট গেটওয়ে</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB VIEWS */}
      {activeTab === 'library' && (
        <FutureLibraryTab
          books={books}
          issuedBooks={issuedBooks}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onOpenAddBook={() => setShowAddBookModal(true)}
          onSelectBookForIssue={(b) => {
            setSelectedBookForIssue(b);
            setSelectedStudentForBook(students[0]?.id || '');
          }}
          onReturnBook={(iss) => {
            setIssuedBooks((prev) =>
              prev.map((x) => (x.id === iss.id ? { ...x, status: 'Returned' } : x))
            );
            setBooks((prev) =>
              prev.map((b) => (b.id === iss.bookId ? { ...b, availableCopies: b.availableCopies + 1 } : b))
            );
            showToast(`বইটি সফলভাবে ফেরত গৃহীত হয়েছে: ${iss.bookTitle}`, 'success');
          }}
        />
      )}

      {activeTab === 'inventory' && (
        <FutureInventoryTab
          inventory={inventory}
          requisitions={requisitions}
          onOpenRequisition={() => {
            if (inventory.length === 0) {
              showToast('রিকুইজিশন পাঠানোর আগে অন্তত একটি মালামাল ইনভেন্টরিতে যুক্ত করুন।', 'warning');
              return;
            }
            setShowRequisitionModal(true);
          }}
          onOpenAddInventory={() => setShowAddInventoryModal(true)}
          onApproveRequisition={(req) => {
            const targetItem = inventory.find((item) => item.id === req.itemId);
            if (targetItem && targetItem.quantity < req.quantity) {
              showToast(`পর্যাপ্ত স্টক নেই! বর্তমান মওজুদ: ${targetItem.quantity} ${targetItem.unit}`, 'error');
              return;
            }
            setRequisitions((prev) =>
              prev.map((r) => (r.id === req.id ? { ...r, status: 'Approved' } : r))
            );
            setInventory((prev) =>
              prev.map((item) => {
                if (item.id !== req.itemId) return item;
                const nextQty = Math.max(0, item.quantity - req.quantity);
                const nextStatus: InventoryItem['status'] =
                  nextQty === 0 ? 'Out of Stock' : nextQty <= 5 ? 'Low Stock' : 'In Stock';
                return { ...item, quantity: nextQty, status: nextStatus };
              })
            );
            showToast(`রিকুইজিশন ${req.id} অনুমোদিত হয়েছে এবং ইনভেন্টরি স্টক সমন্বয় সম্পন্ন হয়েছে।`, 'success');
          }}
          onRejectRequisition={(req) => {
            setRequisitions((prev) =>
              prev.map((r) => (r.id === req.id ? { ...r, status: 'Rejected' } : r))
            );
            showToast(`রিকুইজিশন ${req.id} বাতিল করা হয়েছে।`, 'info');
          }}
        />
      )}

      {activeTab === 'transport' && (
        <FutureTransportTab
          routes={routes}
          onSelectRoute={setSelectedRouteForAllot}
          onOpenAddRoute={() => setShowAddRouteModal(true)}
        />
      )}

      {activeTab === 'hostel' && (
        <FutureHostelTab
          rooms={rooms}
          onSelectRoom={setSelectedRoomForAllot}
          onOpenAddRoom={() => setShowAddRoomModal(true)}
        />
      )}

      {activeTab === 'gateways' && canManageGateways && (
        <FutureGatewaysTab
          gateways={gateways}
          onUpdateBiometricField={(field, val) => setGateways((prev) => ({ ...prev, [field]: val }))}
          onSaveBiometricConfig={() => void handleSaveBiometricConfig()}
          onSyncBiometricAttendance={handleSyncBiometricAttendance}
          isSyncingBiometric={isSyncingBiometric}
          onVerifyGateways={handleVerifyGateways}
          onOpenGatewaySettings={() => setCurrentView('settings')}
        />
      )}

      {/* MODALS */}
      <IssueBookModal
        book={selectedBookForIssue}
        students={students}
        selectedStudentId={selectedStudentForBook}
        setSelectedStudentId={setSelectedStudentForBook}
        dueDate={bookDueReturnDate}
        setDueDate={setBookDueReturnDate}
        onClose={() => setSelectedBookForIssue(null)}
        onIssue={(book, newIssue, studentName) => {
          setIssuedBooks((prev) => [newIssue, ...prev]);
          setBooks((prev) =>
            prev.map((b) =>
              b.id === book.id ? { ...b, availableCopies: Math.max(0, b.availableCopies - 1) } : b
            )
          );
          setSelectedBookForIssue(null);
          showToast(`${studentName}-কে "${book.title}" বইটি সফলভাবে ইস্যু করা হয়েছে।`, 'success');
        }}
      />

      <AddBookModal
        isOpen={showAddBookModal}
        isMadrasa={isMadrasa}
        existingCount={books.length}
        onClose={() => setShowAddBookModal(false)}
        onAddBook={(newB) => {
          setBooks((prev) => [...prev, newB]);
          setShowAddBookModal(false);
          showToast(`"${newB.title}" সফলভাবে লাইব্রেরি ক্যাটালগে যুক্ত হয়েছে।`, 'success');
        }}
      />

      <AddInventoryModal
        isOpen={showAddInventoryModal}
        existingCount={inventory.length}
        defaultVendor={`মেসার্স ${campusLocation} ট্রেডার্স`}
        onClose={() => setShowAddInventoryModal(false)}
        onAddInventory={(newInv) => {
          setInventory((prev) => [...prev, newInv]);
          setShowAddInventoryModal(false);
          showToast(`"${newInv.name}" সফলভাবে ইনভেন্টরিতে যুক্ত হয়েছে।`, 'success');
        }}
      />

      <InventoryRequisitionModal
        isOpen={showRequisitionModal}
        isMadrasa={isMadrasa}
        inventory={inventory}
        requisitionsCount={requisitions.length}
        institution={institution}
        firstTeacher={firstTeacher}
        onClose={() => setShowRequisitionModal(false)}
        onSubmitRequisition={(newReq) => {
          setRequisitions((prev) => [newReq, ...prev]);
          setShowRequisitionModal(false);
          showToast(`রিকুইজিশন সফলভাবে দাখিল করা হয়েছে (রিকুইজিশন নং: ${newReq.id})।`, 'success');
        }}
      />

      <AddTransportRouteModal
        isOpen={showAddRouteModal}
        existingCount={routes.length}
        onClose={() => setShowAddRouteModal(false)}
        onAddRoute={(newRoute) => {
          setRoutes((prev) => [...prev, newRoute]);
          setShowAddRouteModal(false);
          showToast(`"${newRoute.routeTitle}" পরিবহন রুট সফলভাবে যুক্ত হয়েছে।`, 'success');
        }}
      />

      <AddHostelRoomModal
        isOpen={showAddRoomModal}
        existingCount={rooms.length}
        defaultBuilding={`${institution.name_bn || 'প্রতিষ্ঠান'} ছাত্রাবাস`}
        defaultSupervisor={firstTeacher?.name_bn || institution.principal_name || ''}
        defaultPhone={firstTeacher?.mobile || institution.phone || ''}
        onClose={() => setShowAddRoomModal(false)}
        onAddRoom={(newRoom) => {
          setRooms((prev) => [...prev, newRoom]);
          setShowAddRoomModal(false);
          showToast(`কক্ষ নং ${newRoom.roomNo} সফলভাবে ছাত্রাবাস তালিকায় যুক্ত হয়েছে।`, 'success');
        }}
      />

      <TransportAllotmentModal
        route={selectedRouteForAllot}
        students={students}
        allotStudentId={allotStudentId}
        setAllotStudentId={setAllotStudentId}
        onClose={() => setSelectedRouteForAllot(null)}
        onConfirm={(route, studentName) => {
          const targetRoute = routes.find((r) => r.id === route.id);
          const existingIds = targetRoute?.allottedStudentIds || [];
          if (allotStudentId && existingIds.includes(allotStudentId)) {
            showToast(`${studentName} ইতিমধ্যেই এই রুটে বরাদ্দকৃত রয়েছেন।`, 'warning');
            return;
          }
          if (targetRoute && targetRoute.totalStudents >= targetRoute.capacity) {
            showToast('এই পরিবহন রুটের সকল আসন পূর্ণ হয়ে গেছে।', 'error');
            return;
          }
          setRoutes((prev) =>
            prev.map((r) =>
              r.id === route.id
                ? {
                    ...r,
                    totalStudents: Math.min(r.capacity, r.totalStudents + 1),
                    allottedStudentIds: allotStudentId
                      ? [...(r.allottedStudentIds || []), allotStudentId]
                      : r.allottedStudentIds || [],
                  }
                : r
            )
          );
          setSelectedRouteForAllot(null);
          showToast(`${studentName}-কে সফলভাবে ${route.routeTitle}-এ পরিবহন আসন বরাদ্দ করা হয়েছে।`, 'success');
        }}
      />

      <HostelAllotmentModal
        room={selectedRoomForAllot}
        students={students}
        allotStudentId={allotStudentId}
        setAllotStudentId={setAllotStudentId}
        onClose={() => setSelectedRoomForAllot(null)}
        onConfirm={(room, studentName) => {
          const targetRoom = rooms.find((rm) => rm.id === room.id);
          const existingIds = targetRoom?.allottedStudentIds || [];
          if (allotStudentId && existingIds.includes(allotStudentId)) {
            showToast(`${studentName} ইতিমধ্যেই কক্ষ নং ${room.roomNo}-এ বরাদ্দকৃত রয়েছেন।`, 'warning');
            return;
          }
          if (targetRoom && targetRoom.allottedStudents >= targetRoom.capacity) {
            showToast(`কক্ষ নং ${room.roomNo}-এর সকল সিট পূর্ণ হয়ে গেছে।`, 'error');
            return;
          }
          setRooms((prev) =>
            prev.map((rm) =>
              rm.id === room.id
                ? {
                    ...rm,
                    allottedStudents: Math.min(rm.capacity, rm.allottedStudents + 1),
                    allottedStudentIds: allotStudentId
                      ? [...(rm.allottedStudentIds || []), allotStudentId]
                      : rm.allottedStudentIds || [],
                  }
                : rm
            )
          );
          setSelectedRoomForAllot(null);
          showToast(`${studentName}-কে সফলভাবে কক্ষ নং ${room.roomNo}-এ সিট বরাদ্দ করা হয়েছে।`, 'success');
        }}
      />
    </div>
  );
};
