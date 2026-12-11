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
  getDefaultInventory,
  getDefaultIssuedBooks,
  getDefaultRequisitions,
  getDefaultRooms,
  getDefaultRoutes,
  getInitialBooks,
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
import { HostelAllotmentModal, TransportAllotmentModal } from './future-modules/FutureAllotmentModals';

export const FutureModulesPortal: React.FC = () => {
  const {
    institution,
    showToast,
    paymentGateways = [],
    getInstitutionPaymentGateways,
    currentUserRole,
    currentUserRoles = [],
    currentUserDetails,
  } = useERP();
  const { students, teachers } = useAcademic();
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
  const districtLocation = (institution.address_bn || institution.address || 'সদর').split(',').slice(-1)[0]?.trim() || 'সদর';
  const firstStudent = students[0];
  const secondStudent = students[1] || students[0];
  const firstTeacher = teachers[0];
  const secondTeacher = teachers[1] || teachers[0];

  // Persisted tenant-isolated operational state
  const [books, setBooks] = useState<BookItem[]>(() =>
    safeStorage.getJSON(`cdhnms_ops_books_${currentInstId}`, getInitialBooks(isMadrasa))
  );
  const [issuedBooks, setIssuedBooks] = useState<IssuedBookRecord[]>(() =>
    safeStorage.getJSON(
      `cdhnms_ops_issued_${currentInstId}`,
      getDefaultIssuedBooks(isMadrasa, sessionYr, firstStudent, secondStudent)
    )
  );
  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>(() =>
    safeStorage.getJSON(
      `cdhnms_ops_reqs_${currentInstId}`,
      getDefaultRequisitions(sessionYr, institution, firstTeacher, secondTeacher)
    )
  );
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    safeStorage.getJSON(
      `cdhnms_ops_inv_${currentInstId}`,
      getDefaultInventory(sessionYr, campusLocation, districtLocation)
    )
  );
  const [routes, setRoutes] = useState<TransportRoute[]>(() =>
    safeStorage.getJSON(
      `cdhnms_ops_routes_${currentInstId}`,
      getDefaultRoutes(institution, campusLocation, districtLocation)
    )
  );
  const [rooms, setRooms] = useState<HostelRoom[]>(() =>
    safeStorage.getJSON(
      `cdhnms_ops_rooms_${currentInstId}`,
      getDefaultRooms(institution, firstTeacher, secondTeacher)
    )
  );

  // Modals State
  const [showAddBookModal, setShowAddBookModal] = useState(false);
  const [selectedBookForIssue, setSelectedBookForIssue] = useState<BookItem | null>(null);
  const [selectedStudentForBook, setSelectedStudentForBook] = useState(students[0]?.id || 'std-001');
  const [bookDueReturnDate, setBookDueReturnDate] = useState(`${sessionYr}-০৪-১০`);

  const [showAddInventoryModal, setShowAddInventoryModal] = useState(false);
  const [showRequisitionModal, setShowRequisitionModal] = useState(false);

  const [selectedRouteForAllot, setSelectedRouteForAllot] = useState<TransportRoute | null>(null);
  const [selectedRoomForAllot, setSelectedRoomForAllot] = useState<HostelRoom | null>(null);
  const [allotStudentId, setAllotStudentId] = useState(students[0]?.id || 'std-001');

  const tenantGateways = getInstitutionPaymentGateways ? getInstitutionPaymentGateways(institution.id) : paymentGateways;
  const bkashGw = tenantGateways.find((g) => g.provider === 'bKash');
  const nagadGw = tenantGateways.find((g) => g.provider === 'Nagad');
  const rocketGw = tenantGateways.find((g) => g.provider === 'Rocket');

  const [gateways, setGateways] = useState<GatewayConfigState>({
    bkashMerchant: bkashGw?.merchant_number || institution.phone || '',
    bkashStatus: bkashGw ? bkashGw.is_active : false,
    nagadMerchant: nagadGw?.merchant_number || institution.phone || '',
    nagadStatus: nagadGw ? nagadGw.is_active : false,
    rocketMerchant: rocketGw?.merchant_number || '',
    rocketStatus: rocketGw ? rocketGw.is_active : false,
    biometricModel: 'ZKTeco K40 Pro / SpeedFace-V5L',
    biometricIP: '192.168.1.201',
    biometricStatus: true,
    rfidScannerStatus: true,
  });

  const [loadedInstId, setLoadedInstId] = useState<string>(currentInstId);

  // Reload tenant state when switching institution
  useEffect(() => {
    setBooks(safeStorage.getJSON(`cdhnms_ops_books_${currentInstId}`, getInitialBooks(isMadrasa)));
    setIssuedBooks(
      safeStorage.getJSON(
        `cdhnms_ops_issued_${currentInstId}`,
        getDefaultIssuedBooks(isMadrasa, sessionYr, firstStudent, secondStudent)
      )
    );
    setRequisitions(
      safeStorage.getJSON(
        `cdhnms_ops_reqs_${currentInstId}`,
        getDefaultRequisitions(sessionYr, institution, firstTeacher, secondTeacher)
      )
    );
    setInventory(
      safeStorage.getJSON(
        `cdhnms_ops_inv_${currentInstId}`,
        getDefaultInventory(sessionYr, campusLocation, districtLocation)
      )
    );
    setRoutes(
      safeStorage.getJSON(
        `cdhnms_ops_routes_${currentInstId}`,
        getDefaultRoutes(institution, campusLocation, districtLocation)
      )
    );
    setRooms(
      safeStorage.getJSON(
        `cdhnms_ops_rooms_${currentInstId}`,
        getDefaultRooms(institution, firstTeacher, secondTeacher)
      )
    );
    setSelectedStudentForBook(firstStudent?.id || '');
    setAllotStudentId(firstStudent?.id || '');
    setGateways((prev) => ({
      ...prev,
      bkashMerchant: bkashGw?.merchant_number || institution.phone || '',
      bkashStatus: bkashGw ? bkashGw.is_active : false,
      nagadMerchant: nagadGw?.merchant_number || institution.phone || '',
      nagadStatus: nagadGw ? nagadGw.is_active : false,
      rocketMerchant: rocketGw?.merchant_number || '',
      rocketStatus: rocketGw ? rocketGw.is_active : false,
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
            onClick={() => setActiveTab('library')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition-all ${
              activeTab === 'library'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600'
            }`}
          >
            <BookMarked className="w-4 h-4" />
            <span>লাইব্রেরি</span>
          </button>
          <button
            onClick={() => setActiveTab('inventory')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition-all ${
              activeTab === 'inventory'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>ইনভেন্টরি</span>
          </button>
          <button
            onClick={() => setActiveTab('transport')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition-all ${
              activeTab === 'transport'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600'
            }`}
          >
            <Bus className="w-4 h-4" />
            <span>পরিবহন</span>
          </button>
          <button
            onClick={() => setActiveTab('hostel')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition-all ${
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
              onClick={() => setActiveTab('gateways')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition-all ${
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
            setSelectedStudentForBook(students[0]?.id || 'std-001');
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
          onOpenRequisition={() => setShowRequisitionModal(true)}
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
        <FutureTransportTab routes={routes} onSelectRoute={setSelectedRouteForAllot} />
      )}

      {activeTab === 'hostel' && (
        <FutureHostelTab rooms={rooms} onSelectRoom={setSelectedRoomForAllot} />
      )}

      {activeTab === 'gateways' && canManageGateways && (
        <FutureGatewaysTab gateways={gateways} showToast={showToast} />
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
          showToast(`✅ ${studentName}-কে "${book.title}" বইটি সফলভাবে ইস্যু করা হয়েছে।`, 'success');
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
          showToast(`📚 "${newB.title}" সফলভাবে লাইব্রেরি ক্যাটালগে যুক্ত হয়েছে।`, 'success');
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
          showToast(`📦 "${newInv.name}" সফলভাবে ইনভেন্টরিতে যুক্ত হয়েছে।`, 'success');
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
          showToast(`📝 রিকুইজিশন সফলভাবে দাখিল করা হয়েছে (রিকুইজিশন নং: ${newReq.id})। অনুমোদনের অপেক্ষায় রয়েছে।`, 'success');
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
          showToast(`🚌 ${studentName}-কে সফলভাবে ${route.routeTitle}-এ পরিবহন আসন বরাদ্দ করা হয়েছে।`, 'success');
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
          showToast(`🛏️ ${studentName}-কে সফলভাবে কক্ষ নং ${room.roomNo}-এ সিট বরাদ্দ করা হয়েছে।`, 'success');
        }}
      />
    </div>
  );
};
