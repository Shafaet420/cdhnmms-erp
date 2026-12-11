import React, { useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { useAcademic } from '../../../context/AcademicContext';

interface AcademicDepartmentsClassesPanelProps {
  onOpenRoutine: (classId: string) => void;
  onOpenAssignSubjects: (classId: string) => void;
}

type PendingAcademicDelete =
  | { kind: 'department'; id: string; name: string; linkedClassCount: number }
  | {
      kind: 'class';
      id: string;
      name: string;
      enrolledStudentsCount: number;
      linkedSubjectsCount: number;
      linkedRoutinesCount: number;
    };

export const AcademicDepartmentsClassesPanel: React.FC<AcademicDepartmentsClassesPanelProps> = ({
  onOpenRoutine,
  onOpenAssignSubjects,
}) => {
  const { showToast } = useERP();
  const {
    departments,
    addDepartment,
    updateDepartment,
    deleteDepartment,
    classes,
    addClass,
    updateClass,
    deleteClass,
    students,
    subjects,
    routines,
  } = useAcademic();

  const [pendingDelete, setPendingDelete] = useState<PendingAcademicDelete | null>(null);

  const [showDeptForm, setShowDeptForm] = useState(false);
  const [deptFormNameBn, setDeptFormNameBn] = useState('');
  const [deptFormNameEn, setDeptFormNameEn] = useState('');

  const [showClassForm, setShowClassForm] = useState(false);
  const [classFormNameBn, setClassFormNameBn] = useState('');
  const [classFormNameEn, setClassFormNameEn] = useState('');
  const [classFormDept, setClassFormDept] = useState('');
  const [classFormNumCode, setClassFormNumCode] = useState(0);

  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [editDeptNameBn, setEditDeptNameBn] = useState('');
  const [editDeptNameEn, setEditDeptNameEn] = useState('');

  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editClassNameBn, setEditClassNameBn] = useState('');
  const [editClassNameEn, setEditClassNameEn] = useState('');
  const [editClassDept, setEditClassDept] = useState('');
  const [editClassNumCode, setEditClassNumCode] = useState(0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 2. Departments */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">বিভাগসমূহ (Departments)</h4>
          <button
            onClick={() => setShowDeptForm(!showDeptForm)}
            className="px-3 py-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-lg text-xs font-medium border border-emerald-200 transition-colors"
          >
            {showDeptForm ? '- বাতিল' : '+ নতুন বিভাগ'}
          </button>
        </div>

        {showDeptForm && (
          <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <input
                  type="text"
                  placeholder="নাম (বাংলা) উদাঃ বিজ্ঞান"
                  value={deptFormNameBn}
                  onChange={(e) => setDeptFormNameBn(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div>
                <input
                  type="text"
                  placeholder="Name (English) e.g. Science"
                  value={deptFormNameEn}
                  onChange={(e) => setDeptFormNameEn(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => {
                  if (!deptFormNameBn.trim()) {
                    showToast('বিভাগের বাংলা নাম আবশ্যক।', 'error');
                    return;
                  }
                  addDepartment({ name_bn: deptFormNameBn.trim(), name_en: deptFormNameEn.trim() });
                  setDeptFormNameBn('');
                  setDeptFormNameEn('');
                  setShowDeptForm(false);
                }}
                className="px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                যুক্ত করুন
              </button>
            </div>
          </div>
        )}

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-[11px] uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3">নাম (বাংলা)</th>
                <th className="px-4 py-3">নাম (ইংরেজি)</th>
                <th className="px-4 py-3 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {departments.map((dept) => (
                <tr key={dept.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors text-sm">
                  <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200 font-semibold">
                    {editingDeptId === dept.id ? (
                      <input
                        type="text"
                        value={editDeptNameBn}
                        onChange={(e) => setEditDeptNameBn(e.target.value)}
                        className="px-2 py-1 text-xs border rounded-lg bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 w-full"
                      />
                    ) : (
                      dept.name_bn
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                    {editingDeptId === dept.id ? (
                      <input
                        type="text"
                        value={editDeptNameEn}
                        onChange={(e) => setEditDeptNameEn(e.target.value)}
                        className="px-2 py-1 text-xs border rounded-lg bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 w-full"
                      />
                    ) : (
                      dept.name_en
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right space-x-2">
                    {editingDeptId === dept.id ? (
                      <>
                        <button
                          onClick={() => {
                            if (!editDeptNameBn.trim()) {
                              showToast('বাংলা নাম আবশ্যক।', 'error');
                              return;
                            }
                            updateDepartment(dept.id, { name_bn: editDeptNameBn.trim(), name_en: editDeptNameEn.trim() });
                            setEditingDeptId(null);
                          }}
                          className="text-emerald-600 hover:text-emerald-700 text-xs font-bold cursor-pointer"
                        >
                          সংরক্ষণ
                        </button>
                        <span className="text-slate-300 dark:text-slate-600">|</span>
                        <button
                          onClick={() => setEditingDeptId(null)}
                          className="text-slate-500 hover:text-slate-700 text-xs font-medium cursor-pointer"
                        >
                          বাতিল
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => {
                            setEditingDeptId(dept.id);
                            setEditDeptNameBn(dept.name_bn || '');
                            setEditDeptNameEn(dept.name_en || '');
                          }}
                          className="text-emerald-600 hover:text-emerald-700 text-xs font-medium cursor-pointer"
                        >
                          এডিট
                        </button>
                        <span className="text-slate-300 dark:text-slate-600">|</span>
                        <button
                          onClick={() => {
                            const linkedClassCount = classes.filter((c) => c.department === dept.id).length;
                            setPendingDelete({
                              kind: 'department',
                              id: dept.id,
                              name: dept.name_bn || dept.name_en || 'বিভাগ',
                              linkedClassCount,
                            });
                          }}
                          className="text-red-500 hover:text-red-600 text-xs font-medium cursor-pointer"
                        >
                          ডিলিট
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Classes */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">শ্রেণিসমূহ (Classes)</h4>
          <button
            onClick={() => setShowClassForm(!showClassForm)}
            className="px-3 py-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-lg text-xs font-medium border border-emerald-200 transition-colors"
          >
            {showClassForm ? '- বাতিল' : '+ নতুন শ্রেণি'}
          </button>
        </div>

        {showClassForm && (
          <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <select
                  value={classFormDept}
                  onChange={(e) => setClassFormDept(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                >
                  <option value="">কোনো বিভাগ নয়</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name_bn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <input
                  type="number"
                  placeholder="ক্রমিক কোড (উদাঃ ১, ২)"
                  value={classFormNumCode}
                  onChange={(e) => setClassFormNumCode(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div>
                <input
                  type="text"
                  placeholder="নাম (বাংলা) উদাঃ ৬ষ্ঠ শ্রেণি"
                  value={classFormNameBn}
                  onChange={(e) => setClassFormNameBn(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div>
                <input
                  type="text"
                  placeholder="Name (English) e.g. Class 6"
                  value={classFormNameEn}
                  onChange={(e) => setClassFormNameEn(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => {
                  if (!classFormNameBn.trim()) {
                    showToast('শ্রেণির বাংলা নাম আবশ্যক।', 'error');
                    return;
                  }
                  addClass({
                    name_bn: classFormNameBn.trim(),
                    name_en: classFormNameEn.trim(),
                    numeric_code: classFormNumCode,
                    department: classFormDept || undefined,
                    sections: ['ক'],
                    total_seats: 50,
                    monthly_tuition_fee: 500,
                  });
                  setClassFormNameBn('');
                  setClassFormNameEn('');
                  setShowClassForm(false);
                }}
                className="px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                যুক্ত করুন
              </button>
            </div>
          </div>
        )}

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-xs">
          <div className="max-h-[300px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-[11px] uppercase tracking-wider font-semibold sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="px-4 py-3">বিভাগ</th>
                  <th className="px-4 py-3">নাম</th>
                  <th className="px-4 py-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {classes.map((cls) => (
                  <tr key={cls.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors text-sm">
                    <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400 text-[11px]">
                      {editingClassId === cls.id ? (
                        <select
                          value={editClassDept}
                          onChange={(e) => setEditClassDept(e.target.value)}
                          className="px-2 py-1 text-xs border rounded-lg bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 w-full"
                        >
                          <option value="">কোনো বিভাগ নয়</option>
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name_bn}
                            </option>
                          ))}
                        </select>
                      ) : cls.department ? (
                        departments.find((d) => d.id === cls.department)?.name_bn || '-'
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200 font-semibold">
                      {editingClassId === cls.id ? (
                        <div className="flex flex-col sm:flex-row gap-1.5">
                          <input
                            type="number"
                            placeholder="কোড"
                            value={editClassNumCode}
                            onChange={(e) => setEditClassNumCode(Number(e.target.value))}
                            className="px-2 py-1 text-xs border rounded-lg bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 w-16 font-normal"
                          />
                          <input
                            type="text"
                            placeholder="নাম (বাংলা)"
                            value={editClassNameBn}
                            onChange={(e) => setEditClassNameBn(e.target.value)}
                            className="px-2 py-1 text-xs border rounded-lg bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 w-full"
                          />
                          <input
                            type="text"
                            placeholder="Name (English)"
                            value={editClassNameEn}
                            onChange={(e) => setEditClassNameEn(e.target.value)}
                            className="px-2 py-1 text-xs border rounded-lg bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 w-full font-normal"
                          />
                        </div>
                      ) : (
                        cls.name_bn
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right space-x-2">
                      {editingClassId === cls.id ? (
                        <>
                          <button
                            onClick={() => {
                              if (!editClassNameBn.trim()) {
                                showToast('বাংলা নাম আবশ্যক।', 'error');
                                return;
                              }
                              updateClass(cls.id, {
                                name_bn: editClassNameBn.trim(),
                                name_en: editClassNameEn.trim(),
                                department: editClassDept || undefined,
                                numeric_code: Number(editClassNumCode) || cls.numeric_code,
                              });
                              setEditingClassId(null);
                            }}
                            className="text-emerald-600 hover:text-emerald-700 text-xs font-bold cursor-pointer"
                          >
                            সংরক্ষণ
                          </button>
                          <span className="text-slate-300 dark:text-slate-600">|</span>
                          <button
                            onClick={() => setEditingClassId(null)}
                            className="text-slate-500 hover:text-slate-700 text-xs font-medium cursor-pointer"
                          >
                            বাতিল
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => onOpenRoutine(cls.id)}
                            className="text-amber-600 hover:text-amber-700 text-xs font-medium cursor-pointer"
                          >
                            রুটিন
                          </button>
                          <span className="text-slate-300 dark:text-slate-600">|</span>
                          <button
                            onClick={() => onOpenAssignSubjects(cls.id)}
                            className="text-blue-600 hover:text-blue-700 text-xs font-medium cursor-pointer"
                          >
                            বিষয়সমূহ
                          </button>
                          <span className="text-slate-300 dark:text-slate-600">|</span>
                          <button
                            onClick={() => {
                              setEditingClassId(cls.id);
                              setEditClassNameBn(cls.name_bn || '');
                              setEditClassNameEn(cls.name_en || '');
                              setEditClassDept(cls.department || '');
                              setEditClassNumCode(cls.numeric_code || 0);
                            }}
                            className="text-emerald-600 hover:text-emerald-700 text-xs font-medium cursor-pointer"
                          >
                            এডিট
                          </button>
                          <span className="text-slate-300 dark:text-slate-600">|</span>
                          <button
                            onClick={() => {
                              const enrolledStudentsCount = (students || []).filter(
                                (s) =>
                                  s.class_id === cls.id &&
                                  s.status !== 'archived' &&
                                  s.status !== 'graduated' &&
                                  s.status !== 'inactive'
                              ).length;
                              const linkedSubjectsCount = (subjects || []).filter(
                                (sub) => sub.class_id === cls.id
                              ).length;
                              const linkedRoutinesCount = (routines || []).filter(
                                (r) => r.class_id === cls.id
                              ).length;
                              setPendingDelete({
                                kind: 'class',
                                id: cls.id,
                                name: cls.name_bn || cls.name_en || 'শ্রেণি',
                                enrolledStudentsCount,
                                linkedSubjectsCount,
                                linkedRoutinesCount,
                              });
                            }}
                            className="text-red-500 hover:text-red-600 text-xs font-medium cursor-pointer"
                          >
                            ডিলিট
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Confirmation / Safety Guard Modal */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setPendingDelete(null)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {pendingDelete.kind === 'class' && pendingDelete.enrolledStudentsCount > 0
                    ? 'শ্রেণিটি মুছে ফেলা যাবে না'
                    : pendingDelete.kind === 'department'
                    ? 'বিভাগ মুছে ফেলার নিশ্চিতকরণ'
                    : 'শ্রেণি মুছে ফেলার নিশ্চিতকরণ'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs text-slate-600 dark:text-slate-300">
              {pendingDelete.kind === 'department' ? (
                <>
                  <p>
                    আপনি কি নিশ্চিতভাবে <strong className="text-slate-900 dark:text-white">“{pendingDelete.name}”</strong> বিভাগটি মুছে ফেলতে চান?
                  </p>
                  {pendingDelete.linkedClassCount > 0 && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200">
                      এই বিভাগের অধীনে বর্তমানে <strong>{pendingDelete.linkedClassCount}টি শ্রেণি</strong> যুক্ত আছে। বিভাগটি মুছে ফেললে ওই শ্রেণিগুলো “বিভাগ বিহীন” হয়ে যাবে।
                    </div>
                  )}
                </>
              ) : pendingDelete.enrolledStudentsCount > 0 ? (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 space-y-1.5">
                  <p className="font-bold">
                    “{pendingDelete.name}” শ্রেণিতে বর্তমানে {pendingDelete.enrolledStudentsCount} জন সক্রিয় শিক্ষার্থী ভর্তি রয়েছে।
                  </p>
                  <p>
                    শিক্ষার্থীদের ডাটা সুরক্ষিত রাখতে প্রথমে তাদের অন্য শ্রেণিতে প্রমোশন বা স্থানান্তর (Transfer) করুন, তারপর শ্রেণিটি মুছে ফেলুন।
                  </p>
                </div>
              ) : (
                <>
                  <p>
                    আপনি কি নিশ্চিতভাবে <strong className="text-slate-900 dark:text-white">“{pendingDelete.name}”</strong> শ্রেণিটি স্থায়ীভাবে মুছে ফেলতে চান?
                  </p>
                  {(pendingDelete.linkedSubjectsCount > 0 || pendingDelete.linkedRoutinesCount > 0) && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 space-y-1">
                      <p className="font-bold">এর সাথে নিচের তথ্যগুলোও মুছে যাবে:</p>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {pendingDelete.linkedSubjectsCount > 0 && (
                          <li>এই শ্রেণির {pendingDelete.linkedSubjectsCount}টি নির্ধারিত বিষয়</li>
                        )}
                        {pendingDelete.linkedRoutinesCount > 0 && (
                          <li>এই শ্রেণির {pendingDelete.linkedRoutinesCount}টি ক্লাস রুটিন স্লট</li>
                        )}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {pendingDelete.kind === 'class' && pendingDelete.enrolledStudentsCount > 0 ? 'বুঝেছি' : 'বাতিল'}
              </button>
              {!(pendingDelete.kind === 'class' && pendingDelete.enrolledStudentsCount > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    if (pendingDelete.kind === 'department') {
                      deleteDepartment(pendingDelete.id);
                    } else {
                      deleteClass(pendingDelete.id);
                    }
                    setPendingDelete(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>স্থায়ীভাবে মুছে ফেলুন</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
