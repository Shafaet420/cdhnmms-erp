import React from 'react';
import { ArrowRight, Check, Package, Plus } from 'lucide-react';
import { InventoryItem, RequisitionRecord } from './futureModulesHelpers';

interface FutureInventoryTabProps {
  inventory: InventoryItem[];
  requisitions: RequisitionRecord[];
  onOpenRequisition: () => void;
  onOpenAddInventory: () => void;
  onApproveRequisition: (req: RequisitionRecord) => void;
  onRejectRequisition: (req: RequisitionRecord) => void;
}

export const FutureInventoryTab: React.FC<FutureInventoryTabProps> = ({
  inventory,
  requisitions,
  onOpenRequisition,
  onOpenAddInventory,
  onApproveRequisition,
  onRejectRequisition,
}) => {
  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-3">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm">
            প্রাতিষ্ঠানিক সম্পদ ও স্টক তালিকা (Asset & Store Management)
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenRequisition}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>মালামাল রিকুইজিশন পাঠান</span>
            </button>
            <button
              onClick={onOpenAddInventory}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন মালামাল এন্ট্রি</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 font-bold border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3">কোড</th>
                <th className="px-4 py-3">মালামালের নাম</th>
                <th className="px-4 py-3">ক্যাটাগরি</th>
                <th className="px-4 py-3 text-center">পরিমাণ / স্টক</th>
                <th className="px-4 py-3 text-right">একক মূল্য (৳)</th>
                <th className="px-4 py-3">ভেন্ডর / সরবরাহকারী</th>
                <th className="px-4 py-3 text-center">স্ট্যাটাস</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {inventory.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    <div className="flex flex-col items-center gap-2">
                      <Package className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        ইনভেন্টরিতে এখনো কোনো মালামাল বা সম্পদ যুক্ত করা হয়নি।
                      </p>
                      <button
                        type="button"
                        onClick={onOpenAddInventory}
                        className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>প্রথম মালামাল যুক্ত করুন</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                inventory.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-750 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-slate-600 dark:text-slate-400">
                      {item.id}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                      {item.name}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {item.category}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-slate-900 dark:text-white">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {item.unitPrice.toLocaleString('bn-BD')}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {item.vendor}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          item.status === 'In Stock'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inventory Requisitions & Approval Log */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
            <Package className="w-4 h-4 text-emerald-600" />
            <span>মালামাল রিকুইজিশন ও অনুমোদন ট্র্যাকার ({requisitions.length} টি)</span>
          </h3>
          <span className="text-xs text-slate-500">শিক্ষক ও স্টাফদের চাহিদাপত্র প্রক্রিয়াকরণ</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 font-bold border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3">রিকুইজিশন নং</th>
                <th className="px-4 py-3">মালামালের নাম</th>
                <th className="px-4 py-3 text-center">পরিমাণ</th>
                <th className="px-4 py-3">আবেদনকারী</th>
                <th className="px-4 py-3">উদ্দেশ্য / নোট</th>
                <th className="px-4 py-3 text-center">তারিখ</th>
                <th className="px-4 py-3 text-center">স্থিতি</th>
                <th className="px-4 py-3 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {requisitions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500 text-xs">
                    কোনো মালামাল রিকুইজিশন এখনো জমা দেওয়া হয়নি।
                  </td>
                </tr>
              ) : (
                requisitions.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-750 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                      {req.id}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                      {req.itemName}
                    </td>
                    <td className="px-4 py-3 text-center font-bold">
                      {req.quantity} টি
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      {req.requestedBy}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {req.purpose}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-slate-500">
                      {req.date}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          req.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : req.status === 'Pending'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {req.status === 'Approved' ? 'অনুমোদিত' : req.status === 'Pending' ? 'অপেক্ষমাণ' : 'প্রত্যাখ্যাত'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {req.status === 'Pending' ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onApproveRequisition(req)}
                            className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-xs"
                          >
                            অনুমোদন
                          </button>
                          <button
                            type="button"
                            onClick={() => onRejectRequisition(req)}
                            className="px-2.5 py-1 bg-slate-100 dark:bg-slate-700 hover:bg-rose-50 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold transition-all cursor-pointer"
                          >
                            বাতিল
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-emerald-600 font-bold flex items-center justify-end gap-1">
                          <Check className="w-3.5 h-3.5" /> নিষ্পত্তিকৃত
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
