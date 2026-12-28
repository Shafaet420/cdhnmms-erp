import { useState, useEffect } from 'react';
import {
  Exam,
  ExamSeatingPlan,
  Student,
  AcademicClass,
  Institution,
} from '../../../types';
import {
  safeStorage,
  fetchWithAuthRetry,
  invalidateSettingsBundleCache,
} from '../../../utils/safeStorage';
import { initialSeatingPlans } from '../../../mock/initialData';
import { isDemoSeedEnabled } from '../../../utils/seedPolicy';

interface UseSeatingPlansSubModuleParams {
  currentInstId: string;
  institution: Institution;
  exams: Exam[];
  tenantStudents: Student[];
  classes: AcademicClass[];
  checkTenantAccess: (targetInstId?: string, actionName?: string) => boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addAuditLog: (action: any, moduleName: string, targetId: string, details: string) => void;
}

export function useSeatingPlansSubModule({
  currentInstId,
  institution,
  exams,
  tenantStudents,
  classes,
  checkTenantAccess,
  showToast,
  addAuditLog,
}: UseSeatingPlansSubModuleParams) {
  const [seatingPlans, setSeatingPlans] = useState<ExamSeatingPlan[]>(() => {
    const allowSeed = isDemoSeedEnabled();
    const saved = safeStorage.getItem('cdhnms_seating_plans');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          if (!allowSeed) return parsed;
          const savedInsts = new Set(
            parsed.map((p: ExamSeatingPlan) => p.institution_id || 'inst-001')
          );
          const missing = initialSeatingPlans.filter(
            (p) => !savedInsts.has(p.institution_id || 'inst-001')
          );
          return missing.length > 0 ? [...parsed, ...missing] : parsed;
        }
      } catch (e) {}
    }
    return allowSeed ? initialSeatingPlans : [];
  });

  useEffect(() => {
    safeStorage.setItem('cdhnms_seating_plans', JSON.stringify(seatingPlans));
  }, [seatingPlans]);

  const syncSeatingPlansToServer = (
    allPlans: ExamSeatingPlan[],
    prevPlans: ExamSeatingPlan[],
    targetInstId: string
  ) => {
    const tenantPlans = allPlans.filter((p) => (p.institution_id || 'inst-001') === targetInstId);
    fetchWithAuthRetry(
      '/api/settings/collections',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seatingPlans: tenantPlans }),
      },
      targetInstId
    )
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok || body?.success === false) {
          setSeatingPlans(prevPlans);
          safeStorage.setItem('cdhnms_seating_plans', JSON.stringify(prevPlans));
          showToast(
            body?.error || 'সিটিং প্ল্যান সংরক্ষণের অনুমতি নেই বা সার্ভারে ত্রুটি হয়েছে।',
            'error'
          );
          return;
        }
        invalidateSettingsBundleCache(targetInstId);
      })
      .catch((err) => {
        console.warn('Seating plans sync failed:', err);
        setSeatingPlans(prevPlans);
        safeStorage.setItem('cdhnms_seating_plans', JSON.stringify(prevPlans));
        showToast('সার্ভারের সাথে সংযোগ ব্যর্থ হওয়ায় সিটিং প্ল্যান সংরক্ষিত হয়নি।', 'error');
      });
  };

  const addSeatingPlan = (plan: ExamSeatingPlan) => {
    const targetInst = plan.institution_id || currentInstId || 'inst-001';
    if (!checkTenantAccess(targetInst, 'তৈরি')) return;
    const enriched = { ...plan, institution_id: targetInst };
    const prevPlans = seatingPlans;
    const nextPlans = [enriched, ...prevPlans];
    setSeatingPlans(nextPlans);
    safeStorage.setItem('cdhnms_seating_plans', JSON.stringify(nextPlans));
    syncSeatingPlansToServer(nextPlans, prevPlans, targetInst);
    showToast(`রুম ${plan.room_no}-এর সিটিং প্ল্যান তৈরি হয়েছে।`, 'success');
  };

  const deleteSeatingPlan = (id: string) => {
    const target = seatingPlans.find((p) => p.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'মুছে ফেলা')) return;
    const targetInst = target.institution_id || currentInstId || 'inst-001';
    const prevPlans = seatingPlans;
    const nextPlans = prevPlans.filter((p) => p.id !== id);
    setSeatingPlans(nextPlans);
    safeStorage.setItem('cdhnms_seating_plans', JSON.stringify(nextPlans));
    syncSeatingPlansToServer(nextPlans, prevPlans, targetInst);
    showToast('সিটিং প্ল্যান মুছে ফেলা হয়েছে।', 'info');
  };

  const generateSeatingPlan = (
    examId: string,
    rooms: Array<{
      room_no: string;
      benches: number;
      per_bench: number;
      teacher_id?: string;
      teacher_name?: string;
    }>,
    classIds: string[]
  ): ExamSeatingPlan[] => {
    const targetInst = currentInstId || 'inst-001';
    if (!checkTenantAccess(targetInst, 'তৈরি')) return [];
    if (!Array.isArray(rooms) || rooms.length === 0) {
      showToast('অন্তত একটি পরীক্ষা হল রুম কনফিগার করুন।', 'warning');
      return [];
    }

    const examObj = exams.find(
      (e) => e.id === examId && (e.institution_id || 'inst-001') === targetInst
    );
    const examTitle = examObj?.title_bn || examObj?.title || `সাময়িক পরীক্ষা ${institution?.current_session || new Date().getFullYear()}`;

    const parseRollNum = (val?: string) => {
      if (!val) return 0;
      const ascii = String(val).replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
      return parseInt(ascii.replace(/\D/g, ''), 10) || 0;
    };

    const activeEligible = tenantStudents
      .filter(
        (s) =>
          classIds.includes(s.class_id) &&
          (!s.status ||
            String(s.status).trim().toLowerCase() === 'active' ||
            String(s.status).trim() === 'সক্রিয়')
      )
      .sort((a, b) => {
        if (a.class_id !== b.class_id) return a.class_id.localeCompare(b.class_id);
        return parseRollNum(a.roll_no) - parseRollNum(b.roll_no);
      });

    if (activeEligible.length === 0) {
      showToast('নির্বাচিত শ্রেণিসমূহে কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।', 'error');
      return [];
    }

    // Interleave students across classes (round-robin) so adjacent bench seats hold different classes
    const bucketsByClass = new Map<string, Student[]>();
    activeEligible.forEach((s) => {
      const bucket = bucketsByClass.get(s.class_id) || [];
      bucket.push(s);
      bucketsByClass.set(s.class_id, bucket);
    });
    const classQueues = Array.from(bucketsByClass.values());
    const eligibleStudents: Student[] = [];
    let maxQueueLen = Math.max(...classQueues.map((q) => q.length));
    for (let i = 0; i < maxQueueLen; i++) {
      for (const q of classQueues) {
        if (i < q.length) eligibleStudents.push(q[i]);
      }
    }

    let studentIndex = 0;
    const newPlans: ExamSeatingPlan[] = [];

    rooms.forEach((room, rIdx) => {
      const safeBenches = Math.max(1, Math.min(200, Math.floor(Number(room.benches) || 1)));
      const safePerBench = Math.max(1, Math.min(4, Math.floor(Number(room.per_bench) || 2)));
      const totalCapacity = safeBenches * safePerBench;
      const allocated: ExamSeatingPlan['allocated_students'] = [];

      for (let b = 1; b <= safeBenches; b++) {
        for (let p = 0; p < safePerBench; p++) {
          if (studentIndex < eligibleStudents.length) {
            const std = eligibleStudents[studentIndex];
            const classObj = classes.find((c) => c.id === std.class_id);
            const benchTag = `বেঞ্চ ${String(b).padStart(2, '0')}`;
            const posLabel =
              safePerBench === 1
                ? `${benchTag} - একক আসন`
                : p === 0
                ? `${benchTag} - বাম (জানালা)`
                : p === safePerBench - 1
                ? `${benchTag} - ডান (করিডোর)`
                : safePerBench === 3
                ? `${benchTag} - মাঝ`
                : `${benchTag} - আসন ${p + 1}`;

            allocated.push({
              student_id: std.student_id || std.id,
              roll_no: std.roll_no,
              student_name: std.name_bn,
              class_id: std.class_id,
              class_name: classObj?.name_bn || 'শ্রেণি',
              bench_no: b,
              seat_position: posLabel,
            });
            studentIndex++;
          }
        }
      }

      if (allocated.length > 0) {
        newPlans.push({
          id: `seat-plan-${Date.now()}-${rIdx}`,
          institution_id: targetInst,
          exam_id: examId,
          exam_title: examTitle,
          room_no: room.room_no?.trim() || `হল রুম ${101 + rIdx}`,
          invigilator_name: room.teacher_name || 'দায়িত্বপ্রাপ্ত পরিদর্শক',
          invigilator_id: room.teacher_id,
          total_benches: safeBenches,
          capacity_per_bench: safePerBench,
          total_capacity: totalCapacity,
          allocated_students: allocated,
          created_at: new Date().toISOString().split('T')[0],
        });
      }
    });

    const prevPlans = seatingPlans;
    const remaining = prevPlans.filter(
      (p) => !(p.exam_id === examId && (p.institution_id || 'inst-001') === targetInst)
    );
    const nextPlans = [...newPlans, ...remaining];
    setSeatingPlans(nextPlans);
    safeStorage.setItem('cdhnms_seating_plans', JSON.stringify(nextPlans));
    syncSeatingPlansToServer(nextPlans, prevPlans, targetInst);

    const unallocatedCount = eligibleStudents.length - studentIndex;
    addAuditLog(
      'CREATE',
      'EXAM_SEATING_PLAN',
      examId,
      `${examTitle}-এর জন্য ${newPlans.length}টি পরীক্ষা হলের সিটিং প্ল্যান তৈরি করা হয়েছে (মোট ${studentIndex} জন শিক্ষার্থী${unallocatedCount > 0 ? `, অবশিষ্ট ${unallocatedCount} জন` : ''})।`
    );
    if (unallocatedCount > 0) {
      showToast(
        `${newPlans.length}টি রুমে ${studentIndex} জন শিক্ষার্থীর আসন বণ্টন হয়েছে। সিট স্বল্পতার কারণে ${unallocatedCount} জন বাকি আছে—আরও রুম বা বেঞ্চ যুক্ত করুন।`,
        'warning'
      );
    } else {
      showToast(
        `মোট ${newPlans.length}টি রুমের জন্য ${studentIndex} জন শিক্ষার্থীর সিটিং প্ল্যান সফলভাবে তৈরি হয়েছে!`,
        'success'
      );
    }
    return newPlans;
  };

  return {
    seatingPlans,
    setSeatingPlans,
    addSeatingPlan,
    deleteSeatingPlan,
    generateSeatingPlan,
  };
}
