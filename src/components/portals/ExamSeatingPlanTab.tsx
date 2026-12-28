import React, { useState, useEffect, useMemo } from 'react';
import { useAcademic } from '../../context/AcademicContext';
import { useERP } from '../../context/ERPContext';
import { ExamSeatingPlan } from '../../types';
import { Layers, Sparkles, Users, Calendar, Building } from 'lucide-react';
import { ExamSeatingRoomCard } from './exam-seating/ExamSeatingRoomCard';
import { ExamSeatingGeneratorModal, SeatingRoomConfigRow } from './exam-seating/ExamSeatingGeneratorModal';
import { ExamSeatingPrintModal } from './exam-seating/ExamSeatingPrintModal';
import { getExamPermissions } from '../../utils/examRoleGuards';
import { isMadrasaCategory } from '../../utils/institutionCategory';

export const ExamSeatingPlanTab: React.FC = () => {
  const { institution, showToast, currentUserRole, currentUserRoles } = useERP();
  const {
    exams,
    classes,
    teachers,
    students,
    seatingPlans,
    generateSeatingPlan,
    deleteSeatingPlan,
  } = useAcademic();
  const { canManageSeatingPlans } = getExamPermissions(currentUserRole, currentUserRoles);
  const isMadrasa = isMadrasaCategory(institution?.category);

  const activeTeachers = useMemo(
    () => teachers.filter((t) => t.status !== 'inactive' && t.status !== 'resigned'),
    [teachers]
  );

  const [selectedExamId, setSelectedExamId] = useState<string>(exams[0]?.id || '');

  useEffect(() => {
    if (exams.length > 0 && !exams.some((e) => e.id === selectedExamId)) {
      setSelectedExamId(exams[0].id);
    } else if (exams.length === 0 && selectedExamId !== '') {
      setSelectedExamId('');
    }
  }, [exams, selectedExamId]);

  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [selectedPlanForPrint, setSelectedPlanForPrint] = useState<ExamSeatingPlan | null>(null);
  const [printType, setPrintType] = useState<'gate_notice' | 'bench_stickers'>('gate_notice');
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>(() => classes.map((c) => c.id));

  const buildDefaultRooms = (teacherList = activeTeachers): SeatingRoomConfigRow[] => [
    {
      room_no: 'হল রুম ১০১ (১ম তলা - পূর্ব ভবন)',
      benches: 15,
      per_bench: 2,
      teacher_id: teacherList[0]?.teacher_id || '',
      teacher_name: teacherList[0]?.name_bn || institution.principal_name || 'সিনিয়র পরিদর্শক শিক্ষক',
    },
    {
      room_no: 'হল রুম ১০২ (১ম তলা - পশ্চিম ভবন)',
      benches: 12,
      per_bench: 2,
      teacher_id: teacherList[1]?.teacher_id || teacherList[0]?.teacher_id || '',
      teacher_name: teacherList[1]?.name_bn || teacherList[0]?.name_bn || 'সহকারী পরিদর্শক শিক্ষক',
    },
  ];

  const [roomsConfig, setRoomsConfig] = useState<SeatingRoomConfigRow[]>(() => buildDefaultRooms());

  useEffect(() => {
    setSelectedClassIds(classes.map((c) => c.id));
    setRoomsConfig(buildDefaultRooms());
  }, [institution.id]);

  // Sync when classes hydrate asynchronously
  useEffect(() => {
    if (classes.length > 0 && selectedClassIds.length === 0) {
      setSelectedClassIds(classes.map((c) => c.id));
    }
  }, [classes]);

  // Sync default invigilators when activeTeachers hydrate asynchronously
  useEffect(() => {
    if (activeTeachers.length === 0) return;
    setRoomsConfig((prev) =>
      prev.map((room, idx) => {
        if (room.teacher_id && activeTeachers.some((t) => t.teacher_id === room.teacher_id)) {
          return room;
        }
        const fallback = activeTeachers[idx] || activeTeachers[0];
        return {
          ...room,
          teacher_id: fallback.teacher_id,
          teacher_name: fallback.name_bn,
        };
      })
    );
  }, [activeTeachers]);

  const activeExam = exams.find((e) => e.id === selectedExamId) || exams[0];
  const examPlans = seatingPlans.filter(
    (p) => (selectedExamId && p.exam_id === selectedExamId) || (activeExam && p.exam_id === activeExam.id)
  );

  const totalAllocatedStudents = examPlans.reduce((sum, p) => sum + p.allocated_students.length, 0);
  const totalCapacity = examPlans.reduce((sum, p) => sum + p.total_capacity, 0);
  const eligibleStudentsCount = useMemo(
    () =>
      students.filter(
        (s) =>
          selectedClassIds.includes(s.class_id) &&
          (!s.status ||
            String(s.status).trim().toLowerCase() === 'active' ||
            String(s.status).trim() === 'সক্রিয়')
      ).length,
    [students, selectedClassIds]
  );

  const handleOpenGenerateModal = () => {
    if (!canManageSeatingPlans) {
      showToast('শুধুমাত্র পরীক্ষা নিয়ন্ত্রক বা প্রশাসনিক কর্তৃপক্ষ সিটিং প্ল্যান তৈরি করতে পারবেন।', 'warning');
      return;
    }
    if (exams.length === 0) {
      showToast('সিটিং প্ল্যান তৈরির আগে অন্তত একটি পরীক্ষা যুক্ত করুন।', 'warning');
      return;
    }
    setShowGenerateModal(true);
  };

  const handleAddRoomRow = () => {
    const nextRoomNum = 100 + roomsConfig.length + 1;
    const defaultTeacher = activeTeachers[roomsConfig.length % Math.max(1, activeTeachers.length)];
    setRoomsConfig((prev) => [
      ...prev,
      {
        room_no: `হল রুম ${nextRoomNum} (${Math.ceil(nextRoomNum / 100)}ম তলা)`,
        benches: 10,
        per_bench: 2,
        teacher_id: defaultTeacher?.teacher_id || '',
        teacher_name: defaultTeacher?.name_bn || 'কক্ষ পরিদর্শক',
      },
    ]);
  };

  const handleRemoveRoomRow = (index: number) => {
    setRoomsConfig((prev) => prev.filter((_, i) => i !== index));
  };

  const handleToggleClass = (classId: string) => {
    setSelectedClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  };

  const handleRunGenerator = (e: React.FormEvent) => {
    e.preventDefault();
    const targetExamId = selectedExamId || exams[0]?.id;
    if (!targetExamId) {
      showToast('অনুগ্রহ করে একটি পরীক্ষা নির্বাচন করুন।', 'warning');
      return;
    }
    if (selectedClassIds.length === 0) {
      showToast('অনুগ্রহ করে অন্তত একটি শ্রেণি নির্বাচন করুন।', 'warning');
      return;
    }
    if (roomsConfig.length === 0) {
      showToast('অনুগ্রহ করে অন্তত একটি পরীক্ষা হল রুম যুক্ত করুন।', 'warning');
      return;
    }

    const generated = generateSeatingPlan(targetExamId, roomsConfig, selectedClassIds);
    if (Array.isArray(generated) && generated.length > 0) {
      setShowGenerateModal(false);
    }
  };

  const handleOpenPrint = (plan: ExamSeatingPlan, type: 'gate_notice' | 'bench_stickers') => {
    setSelectedPlanForPrint(plan);
    setPrintType(type);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-emerald-950 rounded-3xl p-6 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-3 py-1 rounded-full bg-emerald-700/60 text-emerald-200 text-[11px] font-bold border border-emerald-500/30">
              মডিউল ৬: পরীক্ষা হল ও আসন বণ্টন ইঞ্জিন
            </span>
          </div>
          <h2 className="text-2xl font-black">
            পরীক্ষার সিটিং প্ল্যান ও হল রুম ব্যবস্থাপনা (Exam Seating Plan)
          </h2>
          <p className="text-xs text-emerald-200/90 mt-1 max-w-xl">
            পরীক্ষা অনুযায়ী হল রুম বণ্টন, বেঞ্চ প্রতি শিক্ষার্থী বরাদ্দ, গেট নোটিশ প্রিন্ট এবং বেঞ্চ স্টিকার জেনারেশন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-emerald-950/60 p-1.5 rounded-2xl border border-emerald-500/30 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-300 ml-2" />
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="bg-transparent text-white font-bold text-xs py-1.5 pr-3 outline-none cursor-pointer"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id} className="bg-slate-900 text-white">
                  {ex.title_bn || ex.title}
                </option>
              ))}
            </select>
          </div>

          {canManageSeatingPlans ? (
            <button
              onClick={handleOpenGenerateModal}
              className="px-4 py-2.5 rounded-2xl bg-white text-emerald-950 hover:bg-emerald-50 font-bold text-xs shadow-md transition-all flex items-center gap-2 active:scale-95 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>নতুন সিটিং প্ল্যান তৈরি করুন</span>
            </button>
          ) : (
            <span className="px-3.5 py-2 rounded-2xl bg-emerald-950/60 border border-emerald-500/30 text-emerald-200 text-xs font-bold">
              কেবল প্রদর্শনের অনুমতি (View Only)
            </span>
          )}
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center gap-4">
          <div className="p-3 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 rounded-xl shrink-0">
            <Building className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              বরাদ্দকৃত পরীক্ষা কক্ষ (Rooms)
            </span>
            <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">
              {examPlans.length} টি হল রুম
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center gap-4">
          <div className="p-3 bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 rounded-xl shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              মোট বরাদ্দকৃত পরীক্ষার্থী
            </span>
            <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
              {totalAllocatedStudents} জন
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center gap-4">
          <div className="p-3 bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 rounded-xl shrink-0">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              মোট ধারণক্ষমতা (Capacity)
            </span>
            <p className="text-xl font-extrabold text-blue-600 dark:text-blue-400 mt-0.5">
              {totalCapacity} সিট
            </p>
          </div>
        </div>
      </div>

      {/* Seating Plans Grid */}
      {examPlans.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center shadow-xs">
          <div className="w-16 h-16 rounded-3xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
            <Layers className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {activeExam ? `${activeExam.title_bn || activeExam.title} এর কোনো সিটিং প্ল্যান এখনো তৈরি হয়নি` : 'কোনো পরীক্ষার সিটিং প্ল্যান এখনো তৈরি হয়নি'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            &apos;নতুন সিটিং প্ল্যান তৈরি করুন&apos; বাটনে ক্লিক করে পরীক্ষা হল, বেঞ্চের সংখ্যা এবং পরীক্ষার্থীদের রোল অনুযায়ী স্বয়ংক্রিয় আসন বণ্টন করুন।
          </p>
          {canManageSeatingPlans && (
            <button
              onClick={handleOpenGenerateModal}
              className="mt-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>সিটিং প্ল্যান জেনারেট করুন</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {examPlans.map((plan) => (
            <ExamSeatingRoomCard
              key={plan.id}
              plan={plan}
              canManageSeatingPlans={canManageSeatingPlans}
              onOpenPrint={handleOpenPrint}
              onDeletePlan={deleteSeatingPlan}
            />
          ))}
        </div>
      )}

      {showGenerateModal && canManageSeatingPlans && (
        <ExamSeatingGeneratorModal
          isMadrasa={isMadrasa}
          exams={exams}
          classes={classes}
          teachers={activeTeachers}
          eligibleStudentsCount={eligibleStudentsCount}
          selectedExamId={selectedExamId}
          setSelectedExamId={setSelectedExamId}
          selectedClassIds={selectedClassIds}
          onToggleClass={handleToggleClass}
          roomsConfig={roomsConfig}
          setRoomsConfig={setRoomsConfig}
          onAddRoomRow={handleAddRoomRow}
          onRemoveRoomRow={handleRemoveRoomRow}
          onSubmit={handleRunGenerator}
          onClose={() => setShowGenerateModal(false)}
        />
      )}

      {selectedPlanForPrint && (
        <ExamSeatingPrintModal
          plan={selectedPlanForPrint}
          printType={printType}
          institution={institution}
          isMadrasa={isMadrasa}
          onClose={() => setSelectedPlanForPrint(null)}
        />
      )}
    </div>
  );
};
