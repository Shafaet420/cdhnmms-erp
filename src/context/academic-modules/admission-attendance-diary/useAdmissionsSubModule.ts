import React, { useState, useEffect } from 'react';
import {
  AdmissionApplication,
  Student,
  Guardian,
  AcademicClass,
  Institution,
  WorkflowState,
  OfflineSyncQueueItem,
} from '../../../types';
import { safeStorage, fetchWithAuthRetry } from '../../../utils/safeStorage';
import { initialAdmissions } from '../../../mock/initialData';
import { normalizeBdMobile, normalizeDigitsOnly } from '../../../utils/numberValidation';
import { generateRandom6DigitPin } from '../../../utils/securityCrypto';
import { isDemoSeedEnabled } from '../../../utils/seedPolicy';
import {
  sanitizeAdmissionsForStorage,
  buildApprovedStudentAndGuardian,
  buildAdmissionIdCard,
} from './admissionHelpers';

interface UseAdmissionsSubModuleParams {
  currentInstId: string;
  institution: Institution;
  isMadrasa: boolean;
  isOnline?: boolean;
  students: Student[];
  setStudents: React.Dispatch<React.SetStateAction<Student[]>>;
  guardians: Guardian[];
  setGuardians: React.Dispatch<React.SetStateAction<Guardian[]>>;
  classes: AcademicClass[];
  checkTenantAccess: (targetInstId?: string, actionName?: string) => boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addAuditLog: (action: any, moduleName: string, targetId: string, details: string) => void;
  sendSMSNotification: (mobile: string, recipientName: string, category: any, msg: string) => void;
  addPortalNotification: (notif: any) => void;
  resetUserPassword: (
    userId: string,
    newPass: string,
    opts?: { silent?: boolean; institutionId?: string; displayId?: string; email?: string }
  ) => Promise<boolean> | void;
  issueDocument: (doc: any) => void;
  collectFeePayment: (invoice: any) => any;
  setOfflineSyncQueue: React.Dispatch<React.SetStateAction<OfflineSyncQueueItem[]>>;
}

export function useAdmissionsSubModule({
  currentInstId,
  institution,
  isMadrasa,
  isOnline,
  students,
  setStudents,
  guardians,
  setGuardians,
  classes,
  checkTenantAccess,
  showToast,
  addAuditLog,
  sendSMSNotification: _sendSMSNotification,
  addPortalNotification,
  resetUserPassword,
  issueDocument,
  collectFeePayment,
  setOfflineSyncQueue,
}: UseAdmissionsSubModuleParams) {
  const [admissions, setAdmissions] = useState<AdmissionApplication[]>(() => {
    const allowSeed = isDemoSeedEnabled();
    const saved = safeStorage.getJSON<AdmissionApplication[]>('cdhnms_admissions', []);
    if (Array.isArray(saved) && saved.length > 0) {
      const sanitized = saved.map((a) =>
        a.class_id === 'cls-cdt-6' ? { ...a, class_id: 'cls-cdt-01' } : a
      );
      if (!allowSeed) return sanitized;
      const savedInsts = new Set(sanitized.map((a) => a.institution_id || 'inst-001'));
      const missing = initialAdmissions.filter(
        (a) => !savedInsts.has(a.institution_id || 'inst-001')
      );
      return [...sanitized, ...missing];
    }
    return allowSeed ? initialAdmissions : [];
  });

  useEffect(() => {
    safeStorage.setItem('cdhnms_admissions', JSON.stringify(sanitizeAdmissionsForStorage(admissions)));
  }, [admissions]);

  const submitAdmission = async (
    data: Omit<AdmissionApplication, 'id' | 'application_no' | 'submitted_at' | 'workflow_status'>
  ): Promise<AdmissionApplication | null> => {
    const targetInst = data.institution_id || currentInstId || 'inst-001';
    const tenantAdms = admissions.filter((a) => (a.institution_id || 'inst-001') === targetInst);
    const maxAdmSeq = tenantAdms.reduce((max, a) => {
      const match = String(a.application_no || '').match(/(\d+)$/);
      const num = match ? parseInt(match[1], 10) : 0;
      return num > max ? num : max;
    }, tenantAdms.length + 100);
    const nextNum = maxAdmSeq + 1;
    const year = new Date().getFullYear();
    const instPrefix = institution?.code?.split('-')[0] || 'ADM';
    const application_no = `${instPrefix}-ADM-${year}-${nextNum}`;
    const normalizedMobile = normalizeBdMobile(data.guardian_mobile) || String(data.guardian_mobile || '').trim();
    const normalizedBrn = data.birth_reg_no ? normalizeDigitsOnly(data.birth_reg_no) : '';
    const normalizedFatherNid = data.father_nid ? normalizeDigitsOnly(data.father_nid) : '';
    const normalizedMotherNid = data.mother_nid ? normalizeDigitsOnly(data.mother_nid) : '';

    const newApp: AdmissionApplication = {
      ...data,
      guardian_mobile: normalizedMobile,
      birth_reg_no: normalizedBrn,
      father_nid: normalizedFatherNid,
      mother_nid: normalizedMotherNid,
      session_id: data.session_id || institution?.current_session || String(year),
      id: `adm-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      institution_id: targetInst,
      application_no,
      workflow_status: 'Submitted',
      submitted_at: new Date().toISOString(),
    };

    const online = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
    let savedApp: AdmissionApplication = newApp;
    let syncedToServer = false;

    if (online) {
      try {
        const { id: _clientId, ...submitPayload } = newApp;
        const res = await fetchWithAuthRetry(
          '/api/admissions',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(submitPayload),
          },
          newApp.institution_id || currentInstId
        );
        if (res.ok) {
          const json = await res.json();
          if (json?.data) {
            savedApp = {
              ...newApp,
              id: String(json.data.id || json.data.metaPayload?.id || newApp.id),
              application_no:
                json.data.application_no ||
                json.data.applicationNo ||
                json.data.metaPayload?.application_no ||
                newApp.application_no,
            };
          }
          syncedToServer = true;
        } else if (res.status >= 400 && res.status < 500) {
          const errJson = await res.json().catch(() => null);
          showToast(
            errJson?.error || 'আবেদন দাখিল করা যায়নি। অনুগ্রহ করে তথ্য যাচাই করুন।',
            'error'
          );
          return null;
        }
      } catch (err) {
        console.warn('Server admission submission failed, queueing offline fallback:', err);
      }
    }

    if (!syncedToServer) {
      setOfflineSyncQueue((prev) => [
        {
          id: `q-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
          entity_type: 'admission',
          action: 'CREATE',
          summary_bn: `ভর্তি আবেদন: ${savedApp.applicant_name_bn} (${savedApp.application_no})`,
          payload: savedApp,
          created_at: new Date().toISOString(),
          synced: false,
          retry_count: 0,
        },
        ...prev,
      ]);
    }

    setAdmissions((prev) => [savedApp, ...prev]);

    addAuditLog(
      'CREATE',
      'ADMISSION',
      savedApp.application_no,
      `ভর্তি আবেদন দাখিল হয়েছে: ${savedApp.applicant_name_bn}`
    );

    showToast(
      syncedToServer
        ? `ভর্তি আবেদন সার্ভারে সফলভাবে দাখিল হয়েছে (আবেদন নং: ${savedApp.application_no})`
        : `অফলাইন মোডে ভর্তি আবেদন সংরক্ষিত হয়েছে (আবেদন নং: ${savedApp.application_no})। ইন্টারনেট পেলে সিঙ্ক হবে।`,
      syncedToServer ? 'success' : 'info'
    );
    return savedApp;
  };

  const updateAdmissionWorkflow = async (
    id: string,
    status: WorkflowState,
    reviewNotes?: string,
    options?: {
      uploaded_documents?: { name: string; url: string }[];
      official_admission_fee?: number;
      admission_payment_status?: 'Paid' | 'Unpaid';
      section_id?: string;
    }
  ): Promise<AdmissionApplication | undefined> => {
    const target = admissions.find((a) => a.id === id);
    if (!target) return undefined;
    if (!checkTenantAccess(target.institution_id, 'ভর্তি অনুমোদন')) return undefined;
    if (status === 'Approved' && target.workflow_status === 'Approved') {
      showToast('এই ভর্তি আবেদনটি ইতিমধ্যে অনুমোদিত হয়েছে।', 'info');
      return target;
    }

    const online = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
    const mergedDocs = options?.uploaded_documents ?? target.uploaded_documents ?? [];
    const resolvedAppInst = target.institution_id || currentInstId || institution.id || 'inst-001';
    const classObj = classes.find((c) => c.id === target.class_id);
    const resolvedSection =
      (options?.section_id ?? target.section ?? classObj?.sections?.[0] ?? 'ক').trim() || 'ক';

    const rawAdmissionFee =
      options?.official_admission_fee ??
      target.official_admission_fee ??
      classObj?.admission_fee ??
      target.application_fee;
    const hasExplicitAdmissionFee =
      rawAdmissionFee !== undefined && rawAdmissionFee !== null && String(rawAdmissionFee).trim() !== '';
    const parsedFee = hasExplicitAdmissionFee ? Number(rawAdmissionFee) : NaN;
    const resolvedAdmissionFee = Number.isFinite(parsedFee) ? Math.max(0, parsedFee) : 0;
    const resolvedPaymentStatus: 'Paid' | 'Unpaid' =
      options?.admission_payment_status ??
      (target.payment_status === 'Paid' ? 'Paid' : 'Unpaid');

    const approvedByLabel =
      status === 'Approved'
        ? isMadrasa
          ? 'মুহতামিম / অধ্যক্ষ'
          : 'অধ্যক্ষ / প্রধান শিক্ষক'
        : target.approved_by;
    const verifiedByLabel = status === 'Verified' ? 'ভর্তি কর্মকর্তা' : target.verified_by;

    let admissionInvoiceNo = target.admission_invoice_no;
    let newlyCreatedStudent: Student | null = null;
    let newlyCreatedGuardian: Guardian | null = null;
    let guardianUsername = '';
    let newGuardianId = '';
    let nextStdNumForId = 1;

    if (status === 'Approved' && target.workflow_status !== 'Approved') {
      const built = buildApprovedStudentAndGuardian({
        app: { ...target, section: resolvedSection },
        resolvedAppInst,
        institution,
        students,
        guardians,
        classObj,
      });
      newlyCreatedGuardian = built.newlyCreatedGuardian;
      newGuardianId = built.newGuardianId;
      guardianUsername = built.guardianUsername;
      nextStdNumForId = built.nextStdNumForId;
      let finalStd = built.newStd;
      let atomicApprovedOnServer = false;
      let serverApprovedInvoice: any = null;
      let serverApprovedAdmission: any = null;
      let serverSmsNotification: { sent?: boolean; mode?: string; code?: string; quota?: any; error?: string } | null = null;

      if (online) {
        try {
          const isPaidOnApproval = resolvedPaymentStatus === 'Paid' && resolvedAdmissionFee > 0;
          const approveRes = await fetchWithAuthRetry(
            `/api/admissions/${encodeURIComponent(id)}/approve`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                class_id: target.class_id,
                section_id: resolvedSection,
                review_notes: reviewNotes ?? target.review_notes,
                uploaded_documents: mergedDocs,
                ...(hasExplicitAdmissionFee ? { admission_fee_amount: resolvedAdmissionFee } : {}),
                paid_amount: isPaidOnApproval ? resolvedAdmissionFee : 0,
              }),
            },
            resolvedAppInst
          );
          if (approveRes.ok) {
            const approveJson = await approveRes.json();
            const srvStd = approveJson?.data?.student;
            const srvAdm = approveJson?.data?.admission;
            const srvInv = approveJson?.data?.invoice;
            serverApprovedInvoice = srvInv || null;
            serverApprovedAdmission = srvAdm || null;
            serverSmsNotification = approveJson?.data?.sms_notification || null;
            if (serverSmsNotification?.quota && typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('cdhnms_messaging_quota_updated', {
                  detail: { institution_id: resolvedAppInst, quota: serverSmsNotification.quota },
                })
              );
            }
            if (srvStd) {
              finalStd = {
                ...finalStd,
                id: String(srvStd.id || srvStd.metaPayload?.id || finalStd.id),
                student_id: srvStd.student_id || srvStd.studentId || finalStd.student_id,
                roll_no: srvStd.roll_no || srvStd.metaPayload?.roll_no || finalStd.roll_no,
                section_id: srvStd.section_id || srvStd.metaPayload?.section_id || resolvedSection,
                qr_token: srvStd.qr_token || srvStd.metaPayload?.qr_token || finalStd.qr_token,
              };
            }
            if (srvInv?.invoice_no || srvAdm?.admission_invoice_no) {
              admissionInvoiceNo = srvInv?.invoice_no || srvAdm?.admission_invoice_no;
            }
            atomicApprovedOnServer = true;
          } else if (approveRes.status >= 400 && approveRes.status < 500) {
            const errJson = await approveRes.json().catch(() => null);
            showToast(errJson?.error || 'ভর্তি চূড়ান্ত অনুমোদন সম্পন্ন করা যায়নি।', 'error');
            return undefined;
          }
        } catch (err) {
          console.warn('Atomic server admission approval fallback to offline queue:', err);
        }
      }

      if (!atomicApprovedOnServer) {
        const isPaidOnApproval = resolvedPaymentStatus === 'Paid' && resolvedAdmissionFee > 0;
        setOfflineSyncQueue((prev) => [
          {
            id: `q-adm-app-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
            entity_type: 'admission',
            action: 'UPDATE',
            summary_bn: `ভর্তি চূড়ান্ত অনুমোদন: ${target.applicant_name_bn} (${target.application_no})`,
            payload: {
              id,
              institution_id: resolvedAppInst,
              _approve_atomic: true,
              class_id: target.class_id,
              section_id: resolvedSection,
              review_notes: reviewNotes ?? target.review_notes,
              uploaded_documents: mergedDocs,
              ...(hasExplicitAdmissionFee ? { admission_fee_amount: resolvedAdmissionFee } : {}),
              paid_amount: isPaidOnApproval ? resolvedAdmissionFee : 0,
            },
            created_at: new Date().toISOString(),
            synced: false,
            retry_count: 0,
          },
          ...prev,
        ]);
      }

      newlyCreatedStudent = finalStd;

      // Sync Finance state & auto-documents locally (invoice_no is idempotent on server)
      const app = target;
      const year = new Date().getFullYear();
      const activeSession = app.session_id || institution.current_session || String(year);

      if (newlyCreatedGuardian) {
        setGuardians((g) => [newlyCreatedGuardian!, ...g]);
        addAuditLog(
          'CREATE',
          'USER_MANAGEMENT',
          newGuardianId,
          `স্বয়ংক্রিয় অভিভাবক ইউজার একাউন্ট সক্রিয় করা হয়েছে (ইউজারনেম: ${guardianUsername}, পাসওয়ার্ড গোপন)।`
        );
      }

      setStudents((s) => {
        const deduped = s.filter((st) => st.id !== finalStd.id && st.student_id !== finalStd.student_id);
        const next = [finalStd, ...deduped];
        safeStorage.setItem(
          'cdhnms_students',
          JSON.stringify(
            next.map((st) =>
              st.photo_url && st.photo_url.startsWith('data:') && st.photo_url.length > 200000
                ? { ...st, photo_url: '' }
                : st
            )
          )
        );
        return next;
      });

      try {
        const syncedTotal = Number(serverApprovedInvoice?.total_amount ?? resolvedAdmissionFee) || 0;
        const shouldRecordLocalInvoice = atomicApprovedOnServer
          ? Boolean(serverApprovedInvoice && syncedTotal > 0)
          : syncedTotal > 0;

        if (shouldRecordLocalInvoice) {
          const isPaidOnApproval =
            serverApprovedInvoice?.status === 'Paid' || resolvedPaymentStatus === 'Paid';
          const syncedPaid =
            serverApprovedInvoice?.paid_amount !== undefined
              ? Number(serverApprovedInvoice.paid_amount) || 0
              : isPaidOnApproval
              ? syncedTotal
              : 0;
          const syncedDue = Math.max(0, syncedTotal - syncedPaid);
          const syncedStatus: 'Paid' | 'Partial' | 'Unpaid' =
            syncedDue <= 0 ? 'Paid' : syncedPaid > 0 ? 'Partial' : 'Unpaid';
          const createdInvoice = collectFeePayment({
            id: String(serverApprovedInvoice?.id || `inv-adm-${finalStd.student_id}`),
            institution_id: resolvedAppInst,
            invoice_no: admissionInvoiceNo || `ADM-INV-${finalStd.student_id}`,
            student_id: finalStd.student_id,
            student_name: finalStd.name_bn,
            class_id: finalStd.class_id,
            total_amount: syncedTotal,
            paid_amount: syncedPaid,
            due_amount: syncedDue,
            status: syncedStatus,
            month: serverApprovedInvoice?.month || `ভর্তি ফি ${activeSession}`,
            year: Number(activeSession) || year,
            payment_method: serverApprovedInvoice?.payment_method || 'Cash',
            payment_date: syncedPaid > 0 ? new Date().toISOString().split('T')[0] : '',
            collected_by: syncedPaid > 0 ? 'ভর্তি শাখা' : 'বকেয়া লেজার (ভর্তি শাখা)',
            items:
              Array.isArray(serverApprovedInvoice?.items) && serverApprovedInvoice.items.length > 0
                ? serverApprovedInvoice.items
                : [{ head_id: 'ft-adm', head_name: 'ভর্তি ফি', amount: syncedTotal }],
            qr_token: `QR-REC-ADM-${finalStd.student_id}-VERIFIED`,
            _skipServerSync: atomicApprovedOnServer,
          });
          admissionInvoiceNo =
            createdInvoice?.invoice_no || admissionInvoiceNo || `ADM-INV-${finalStd.student_id}`;
        } else {
          admissionInvoiceNo = undefined;
        }
      } catch (err) {
        console.warn('Finance collectFeePayment during admission failed:', err);
      }

      // Redacted audit log — NEVER store plaintext password in audit trails
      addAuditLog(
        'CREATE',
        'USER_MANAGEMENT',
        finalStd.id,
        `স্বয়ংক্রিয় শিক্ষার্থী পোর্টাল একাউন্ট সক্রিয়: ${finalStd.student_id} (৬-অঙ্কের গোপন পিন নিরাপদভাবে হ্যাশকৃত ও সংরক্ষিত)`
      );

      const newIdCard = buildAdmissionIdCard({
        finalStd,
        app,
        resolvedAppInst,
        institution,
        classes,
        classObj,
        nextStdNumForId,
      });
      issueDocument(newIdCard as any);

      // Sync client-side credential store only when offline (server already provisioned a 6-digit random PIN when online)
      const defaultPassword = generateRandom6DigitPin();
      if (!atomicApprovedOnServer) {
        void resetUserPassword(finalStd.id, defaultPassword, {
          silent: true,
          institutionId: resolvedAppInst,
          displayId: finalStd.student_id,
        });
        if (newlyCreatedGuardian) {
          void resetUserPassword(newGuardianId, defaultPassword, {
            silent: true,
            institutionId: resolvedAppInst,
            displayId: guardianUsername,
          });
        }
      }

      const smsStatusNote = !atomicApprovedOnServer
        ? 'অফলাইন সিঙ্ক সম্পন্ন হলে সার্ভার থেকে কনফার্মেশন SMS পাঠানো হবে।'
        : serverSmsNotification?.sent
        ? serverSmsNotification.mode === 'central_sandbox'
          ? 'অভিভাবকের মোবাইলে কনফার্মেশন SMS প্রেরিত (স্যান্ডবক্স মোড)।'
          : 'অভিভাবকের নিবন্ধিত মোবাইলে কনফার্মেশন SMS সফলভাবে পাঠানো হয়েছে।'
        : 'SMS সার্ভিস বন্ধ বা ব্যালেন্স শূন্য থাকায় কনফার্মেশন SMS পাঠানো যায়নি।';

      addPortalNotification({
        target_portal: 'admin',
        title: 'ভর্তি নিশ্চিতকরণ ও নিরাপদ অ্যাকাউন্ট সক্রিয়',
        message: `শিক্ষার্থী ${app.applicant_name_bn} (আইডি: ${finalStd.student_id}, রোল: ${finalStd.roll_no})-এর ভর্তি অ্যাটমিকভাবে নিশ্চিত হয়েছে। ${smsStatusNote}`,
        type: 'system',
      });

      const finalOfficialFee =
        serverApprovedAdmission?.official_admission_fee !== undefined
          ? Number(serverApprovedAdmission.official_admission_fee)
          : resolvedAdmissionFee;
      const finalPaymentStatus =
        (serverApprovedAdmission?.payment_status as AdmissionApplication['payment_status']) ||
        (finalOfficialFee === 0 ? 'Paid' : resolvedPaymentStatus);

      const updatedApp: AdmissionApplication = {
        ...target,
        section: finalStd.section_id || resolvedSection,
        workflow_status: 'Approved',
        review_notes: reviewNotes ?? target.review_notes,
        uploaded_documents: mergedDocs,
        official_admission_fee: finalOfficialFee,
        payment_status: finalPaymentStatus,
        admission_invoice_no: admissionInvoiceNo,
        admitted_student_id: finalStd.student_id,
        admitted_roll_no: finalStd.roll_no,
        approved_by: serverApprovedAdmission?.approved_by || approvedByLabel,
        verified_by: verifiedByLabel,
      };

      setAdmissions((prev) => prev.map((a) => (a.id === id ? updatedApp : a)));

      addAuditLog(
        'APPROVE',
        'ADMISSION_WORKFLOW',
        target.application_no,
        `ভর্তি চূড়ান্ত অনুমোদন সম্পন্ন: ${target.applicant_name_bn} → আইডি ${finalStd.student_id}, রোল ${finalStd.roll_no}`
      );

      showToast(`ভর্তি চূড়ান্তভাবে অনুমোদিত হয়েছে (আইডি: ${finalStd.student_id}, রোল: ${finalStd.roll_no})`, 'success');
      return updatedApp;
    }

    const updatedAdmPayload: Record<string, any> = {
      id,
      institution_id: resolvedAppInst,
      status,
      workflow_status: status,
      section: resolvedSection,
      section_id: resolvedSection,
      review_notes: reviewNotes ?? target.review_notes,
      uploaded_documents: mergedDocs,
      ...(options?.official_admission_fee !== undefined
        ? { official_admission_fee: options.official_admission_fee }
        : {}),
      ...(options?.admission_payment_status !== undefined &&
      options.admission_payment_status !== target.payment_status
        ? { payment_status: options.admission_payment_status }
        : {}),
      ...(admissionInvoiceNo ? { admission_invoice_no: admissionInvoiceNo } : {}),
      ...(verifiedByLabel ? { verified_by: verifiedByLabel } : {}),
    };

    let admSynced = false;
    let statusSmsSent = false;
    let statusSmsMode: string | undefined;
    if (online) {
      try {
        const res = await fetchWithAuthRetry(
          `/api/admissions/${encodeURIComponent(id)}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedAdmPayload),
          },
          resolvedAppInst
        );
        if (res.ok) {
          const putJson = await res.json().catch(() => null);
          statusSmsSent = Boolean(putJson?.sms_notification?.sent);
          statusSmsMode = putJson?.sms_notification?.mode;
          if (putJson?.sms_notification?.quota && typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('cdhnms_messaging_quota_updated', {
                detail: { institution_id: resolvedAppInst, quota: putJson.sms_notification.quota },
              })
            );
          }
          admSynced = true;
        } else if (res.status >= 400 && res.status < 500) {
          const errJson = await res.json().catch(() => null);
          showToast(errJson?.error || 'ভর্তি স্ট্যাটাস পরিবর্তন অনুমোদিত হয়নি।', 'error');
          return undefined;
        }
      } catch (err) {
        console.warn('API sync fallback on updateAdmissionWorkflow:', err);
      }
    }

    if (!admSynced) {
      setOfflineSyncQueue((prev) => [
        {
          id: `q-adm-upd-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          entity_type: 'admission',
          action: 'UPDATE',
          summary_bn: `ভর্তি স্ট্যাটাস (${status}): ${target.applicant_name_bn} (${target.application_no})`,
          payload: updatedAdmPayload,
          created_at: new Date().toISOString(),
          synced: false,
          retry_count: 0,
        },
        ...prev,
      ]);
    }

    const updatedApp: AdmissionApplication = {
      ...target,
      section: resolvedSection,
      workflow_status: status,
      review_notes: reviewNotes ?? target.review_notes,
      uploaded_documents: mergedDocs,
      official_admission_fee: options?.official_admission_fee ?? target.official_admission_fee,
      payment_status: options?.admission_payment_status ?? target.payment_status,
      admission_invoice_no: admissionInvoiceNo,
      approved_by: approvedByLabel,
      verified_by: verifiedByLabel,
    };

    setAdmissions((prev) => prev.map((app) => (app.id === id ? updatedApp : app)));

    addAuditLog(
      status === 'Rejected' ? 'REJECT' : 'UPDATE',
      'ADMISSION_WORKFLOW',
      target.application_no,
      `ভর্তি আবেদনের অবস্থা পরিবর্তন: ${target.workflow_status} → ${status}`
    );

    showToast(
      statusSmsSent
        ? `আবেদনের স্ট্যাটাস পরিবর্তিত হয়েছে: ${status} (অভিভাবককে SMS ${statusSmsMode === 'central_sandbox' ? 'স্যান্ডবক্সে' : 'সফলভাবে'} পাঠানো হয়েছে)`
        : `আবেদনের স্ট্যাটাস পরিবর্তিত হয়েছে: ${status}`,
      statusSmsSent ? 'success' : 'info'
    );
    return updatedApp;
  };

  const deleteAdmission = async (id: string): Promise<boolean> => {
    const target = admissions.find((a) => a.id === id);
    if (!target) return false;
    if (!checkTenantAccess(target.institution_id, 'ভর্তি আবেদন অপসারণ')) return false;
    if (target.workflow_status === 'Approved') {
      showToast('চূড়ান্তভাবে অনুমোদিত (Approved) ভর্তি আবেদন মুছে ফেলা যাবে না।', 'error');
      return false;
    }

    const resolvedAppInst = target.institution_id || currentInstId || institution.id || 'inst-001';
    const online = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
    if (!online) {
      showToast('ভর্তি আবেদন স্থায়ীভাবে মুছতে ইন্টারনেট সংযোগ আবশ্যক। অনলাইনে এসে পুনরায় চেষ্টা করুন।', 'warning');
      return false;
    }

    try {
      const res = await fetchWithAuthRetry(
        `/api/admissions/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        resolvedAppInst
      );
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.error || 'ভর্তি আবেদনটি মুছে ফেলা যায়নি।', 'error');
        return false;
      }
    } catch (err) {
      console.warn('Delete admission request failed:', err);
      showToast('সার্ভারের সাথে সংযোগ ব্যর্থ হওয়ায় আবেদনটি মুছে ফেলা যায়নি।', 'error');
      return false;
    }

    setAdmissions((prev) => prev.filter((a) => a.id !== id));
    addAuditLog(
      'DELETE',
      'ADMISSION_WORKFLOW',
      target.application_no,
      `ভর্তি আবেদন অপসারণ করা হয়েছে: ${target.applicant_name_bn} (${target.application_no})`
    );
    showToast(`ভর্তি আবেদন (${target.application_no}) সফলভাবে অপসারণ করা হয়েছে।`, 'success');
    return true;
  };

  return {
    admissions,
    setAdmissions,
    submitAdmission,
    updateAdmissionWorkflow,
    deleteAdmission,
  };
}
