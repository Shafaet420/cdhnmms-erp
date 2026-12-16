import React from 'react';
import { Student, AcademicClass } from '../../../types';
import {
  safeStorage,
  fetchWithAuthRetry,
  invalidateSettingsBundleCache,
} from '../../../utils/safeStorage';
import { getLocalIsoDate } from '../../../utils/deletePermissions';

interface UsePromotionEngineSubModuleParams {
  currentInstId: string;
  students: Student[];
  setStudents: React.Dispatch<React.SetStateAction<Student[]>>;
  classes: AcademicClass[];
  checkTenantAccess: (targetInstId?: string, actionName?: string) => boolean;
  issueDocument: (doc: any) => any;
  issueDocumentsBatch?: (docs: any[]) => Promise<{ success: boolean; count: number; error?: string }>;
  addAuditLog: (action: any, moduleName: string, targetId: string, details: string) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function usePromotionEngineSubModule({
  currentInstId,
  students,
  setStudents,
  classes,
  checkTenantAccess,
  issueDocument,
  issueDocumentsBatch,
  addAuditLog,
  showToast,
}: UsePromotionEngineSubModuleParams) {
  const promoteStudentsBatch = async (
    promotions: Array<{
      student_id: string;
      target_class_id: string;
      new_roll_no: string;
      target_session: string;
      status: 'promoted' | 'retained' | 'conditional';
      merit_position?: number;
      total_marks?: number;
      gpa?: number;
      basis: '4-semester-cumulative' | 'final-exam-only';
    }>
  ) => {
    const targetInst = currentInstId || 'inst-001';
    if (!checkTenantAccess(targetInst, 'প্রমোশন')) return false;
    if (!Array.isArray(promotions) || promotions.length === 0) {
      showToast('প্রমোশনের জন্য কোনো শিক্ষার্থী নির্বাচন করা হয়নি।', 'warning');
      return false;
    }

    // Call atomic server endpoint first so RBAC, class validity, and roll-collision rules are verified before mutating local state
    try {
      const res = await fetchWithAuthRetry(
        '/api/exams/promotions/execute',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ promotions }),
        },
        targetInst
      );
      const body = await res.json().catch(() => null);
      if (!res.ok || body?.success === false) {
        showToast(
          body?.error || 'প্রমোশন অনুমোদন করা যায়নি। আপনার অনুমতি ও রোল নম্বর যাচাই করুন।',
          'error'
        );
        return false;
      }
    } catch (err) {
      console.error('Atomic promotion request error:', err);
      showToast('সার্ভারের সাথে সংযোগ স্থাপন করে প্রমোশন সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।', 'error');
      return false;
    }

    const nowIso = new Date().toISOString();
    const applyPromo = (std: Student): { updated: Student; promo?: typeof promotions[number]; oldClassId: string; oldRoll: string } => {
      if ((std.institution_id || 'inst-001') !== targetInst) {
        return { updated: std, oldClassId: std.class_id, oldRoll: std.roll_no };
      }
      const promo = promotions.find(
        (p) => p.student_id === std.id || p.student_id === std.student_id
      );
      if (!promo) return { updated: std, oldClassId: std.class_id, oldRoll: std.roll_no };

      const oldClassId = std.class_id;
      const oldRoll = std.roll_no;
      const isPromoted = promo.status === 'promoted' || promo.status === 'conditional';

      const updated: Student = {
        ...std,
        class_id: isPromoted ? promo.target_class_id : std.class_id,
        roll_no: promo.new_roll_no,
        session_id: promo.target_session,
        updated_at: nowIso,
        meta_payload: {
          ...(std.meta_payload || {}),
          previous_class_id: oldClassId,
          previous_roll_no: oldRoll,
          promotion_date: nowIso,
          promotion_session: promo.target_session,
          promotion_status: promo.status,
          merit_position: promo.merit_position,
          promotion_gpa: promo.gpa,
          promotion_total_marks: promo.total_marks,
          promotion_basis: promo.basis,
        },
      };
      return { updated, promo, oldClassId, oldRoll };
    };

    const docsToIssue: any[] = [];

    students.forEach((std) => {
      const { promo, oldClassId, oldRoll } = applyPromo(std);
      if (!promo) return;
      const isPromoted = promo.status === 'promoted' || promo.status === 'conditional';
      if (isPromoted && promotions.length <= 25) {
        const targetClassObj = classes.find((c) => c.id === promo.target_class_id);
        const sourceClassObj = classes.find((c) => c.id === oldClassId);
        docsToIssue.push({
          institution_id: std.institution_id || targetInst,
          document_type: 'Promotion Certificate' as any,
          recipient_id: std.student_id,
          recipient_name: std.name_bn,
          class_or_designation: targetClassObj?.name_bn || 'পরবর্তী শ্রেণি',
          issue_date: getLocalIsoDate(),
          status: 'Valid',
          digital_signature_present: true,
          meta_payload: {
            template_id: 'tmpl-promotion-cert',
            recipient_type: 'Student',
            student_id: std.student_id,
            name_bn: std.name_bn,
            father_name: std.father_name,
            mother_name: std.mother_name,
            previous_class: sourceClassObj?.name_bn || sourceClassObj?.name || 'পূর্ববর্তী শ্রেণি',
            promoted_class: targetClassObj?.name_bn || targetClassObj?.name || 'পরবর্তী শ্রেণি',
            previous_roll: oldRoll,
            new_roll: promo.new_roll_no,
            session: promo.target_session,
            merit_position: promo.merit_position,
            gpa: promo.gpa,
            basis:
              promo.basis === '4-semester-cumulative'
                ? '৪ সেমিস্টার সমন্বিত মূল্যায়ন (সকল ৪টি সেমিস্টারের প্রাপ্ত নম্বর যোগ করে)'
                : 'ফাইনাল/বার্ষিক পরীক্ষার ফলাফল (২/৩ সেমিস্টার নিয়ম অনুসারে)',
          },
        });
      }
    });

    setStudents((prev) => {
      const updatedStudents = prev.map((std) => applyPromo(std).updated);
      safeStorage.setItem('cdhnms_students', JSON.stringify(updatedStudents));
      return updatedStudents;
    });

    if (docsToIssue.length > 0) {
      try {
        if (issueDocumentsBatch) {
          await issueDocumentsBatch(docsToIssue);
        } else {
          for (const doc of docsToIssue) {
            await issueDocument(doc);
          }
        }
      } catch (e) {
        console.warn('Could not auto-issue promotion certificates:', e);
      }
    }

    invalidateSettingsBundleCache(targetInst);

    const modeBasisText =
      promotions[0]?.basis === '4-semester-cumulative'
        ? '৪ সেমিস্টার মোডে ৪টি সেমিস্টারের নম্বর যোগ করে'
        : '২/৩ সেমিস্টার মোডে শুধু ফাইনাল/বার্ষিক পরীক্ষার ভিত্তিতে';

    addAuditLog(
      'UPDATE',
      'STUDENT_PROMOTION',
      promotions[0]?.target_class_id || 'PROMOTION',
      `মোট ${promotions.length} জন শিক্ষার্থীর প্রমোশন ও রোল নম্বর অ্যাটমিকভাবে কার্যকর করা হয়েছে (${modeBasisText})।`
    );

    const certSkippedNote =
      promotions.length > 25
        ? ' (২৫ জনের বেশি হওয়ায় অটো প্রমোশন সার্টিফিকেট ইস্যু করা হয়নি — ডকুমেন্ট ইঞ্জিন থেকে প্রিন্ট করুন)'
        : '';

    showToast(
      `সফলভাবে ${promotions.length} জন শিক্ষার্থীর প্রমোশন ও নতুন রোল নম্বর কার্যকর করা হয়েছে (${modeBasisText})!${certSkippedNote}`,
      'success'
    );
    return true;
  };

  return {
    promoteStudentsBatch,
  };
}
