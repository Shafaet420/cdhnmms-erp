import React, { useState } from 'react';
import { ArrowRight, BookMarked, Plus, X } from 'lucide-react';
import { Institution, Student, Teacher } from '../../../types';
import { BookItem, InventoryItem, IssuedBookRecord, RequisitionRecord } from './futureModulesHelpers';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

export const IssueBookModal: React.FC<{
  book: BookItem | null;
  students: Student[];
  selectedStudentId: string;
  setSelectedStudentId: (id: string) => void;
  dueDate: string;
  setDueDate: (val: string) => void;
  onClose: () => void;
  onIssue: (book: BookItem, record: IssuedBookRecord, studentName: string) => void | Promise<void>;
}> = ({
  book,
  students,
  selectedStudentId,
  setSelectedStudentId,
  dueDate,
  setDueDate,
  onClose,
  onIssue,
}) => {
  const { isSubmitting, runWithLock } = useSubmitLock();

  if (!book) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <BookMarked className="w-4 h-4 text-emerald-600" />
            <span>বই ইস্যু করুন (Book Issue)</span>
          </h3>
          <button type="button" disabled={isSubmitting} onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-100 disabled:opacity-50">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 rounded-xl space-y-1 text-xs">
          <div className="font-bold text-emerald-800 dark:text-emerald-300">{book.title}</div>
          <div className="text-slate-500">
            লেখক: {book.author} | ক্যাটাগরি: {book.category}
          </div>
          <div className="text-[11px] text-emerald-700 font-bold">
            মওজুদ কপি: {book.availableCopies} টি
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">শিক্ষার্থী নির্বাচন করুন *</label>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name_bn} (রোল: {s.roll_no} | {s.student_id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold mb-1">ফেরত দেওয়ার শেষ তারিখ *</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              type="button"
              isSubmitting={isSubmitting}
              label="ইস্যু নিশ্চিত করুন"
              loadingLabel="সংরক্ষণ হচ্ছে..."
              onClick={() => {
                void runWithLock(() => {
                  const std = students.find((s) => s.id === selectedStudentId) || students[0];
                  if (!std) return;
                  const newIssue: IssuedBookRecord = {
                    id: `ISS-${Date.now().toString().slice(-4)}`,
                    bookId: book.id,
                    bookTitle: book.title,
                    studentId: std.student_id || std.id,
                    studentName: std.name_bn,
                    rollNo: std.roll_no || '০১',
                    issueDate: new Date().toISOString().split('T')[0],
                    dueDate,
                    status: 'Issued',
                  };
                  return onIssue(book, newIssue, std.name_bn);
                });
              }}
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export const AddBookModal: React.FC<{
  isOpen: boolean;
  isMadrasa: boolean;
  existingCount: number;
  onClose: () => void;
  onAddBook: (book: BookItem) => void | Promise<void>;
}> = ({ isOpen, isMadrasa, existingCount, onClose, onAddBook }) => {
  const { isSubmitting, runWithLock } = useSubmitLock();
  const [newBookTitle, setNewBookTitle] = useState('');
  const [newBookAuthor, setNewBookAuthor] = useState('');
  const [newBookCategory, setNewBookCategory] = useState('প্রাথমিক পাঠ্য');
  const [newBookCopies, setNewBookCopies] = useState(10);
  const [newBookShelf, setNewBookShelf] = useState('E-01');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-600" />
            <span>নতুন বই ক্যাটালগে যুক্ত করুন</span>
          </h3>
          <button type="button" disabled={isSubmitting} onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-100 disabled:opacity-50">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newBookTitle.trim()) return;
            await runWithLock(async () => {
              const newB: BookItem = {
                id: `BK-00${existingCount + 1}`,
                title: newBookTitle.trim(),
                author: newBookAuthor.trim() || 'অজ্ঞাত লেখক',
                category: newBookCategory,
                isbn: `978-984-06-${Math.floor(1000 + Math.random() * 9000)}-${existingCount}`,
                totalCopies: Number(newBookCopies) || 10,
                availableCopies: Number(newBookCopies) || 10,
                shelfNo: newBookShelf || 'A-01',
              };
              await onAddBook(newB);
              setNewBookTitle('');
              setNewBookAuthor('');
            });
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block font-bold mb-1">গ্রন্থের শিরোনাম / নাম *</label>
            <input
              type="text"
              required
              placeholder={isMadrasa ? 'যেমন: রিয়াযুস সালেহীন (পূর্ণাঙ্গ খণ্ড)' : 'যেমন: উচ্চতর গণিত ও পদার্থবিজ্ঞান সহায়িকা'}
              value={newBookTitle}
              onChange={(e) => setNewBookTitle(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
            />
          </div>

          <div>
            <label className="block font-bold mb-1">লেখক / সংকলক</label>
            <input
              type="text"
              placeholder={isMadrasa ? 'যেমন: ইমাম নববী (রহ.)' : 'যেমন: ড. মুহম্মদ জাফর ইকবাল'}
              value={newBookAuthor}
              onChange={(e) => setNewBookAuthor(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">ক্যাটাগরি</label>
              <select
                value={newBookCategory}
                onChange={(e) => setNewBookCategory(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold"
              >
                <option value="প্রাথমিক পাঠ্য">প্রাথমিক পাঠ্য</option>
                {isMadrasa ? (
                  <>
                    <option value="হিফজ ও কুরআন">হিফজ ও কুরআন</option>
                    <option value="হাদীস শাস্ত্র">হাদীস শাস্ত্র</option>
                    <option value="ফিকহ ও ফতোয়া">ফিকহ ও ফতোয়া</option>
                    <option value="আরবি সাহিত্য">আরবি সাহিত্য</option>
                  </>
                ) : (
                  <>
                    <option value="বিজ্ঞান ও গণিত">বিজ্ঞান ও গণিত</option>
                    <option value="ভাষা ও সাহিত্য">ভাষা ও সাহিত্য</option>
                    <option value="তথ্যপ্রযুক্তি ও কম্পিউটার">তথ্যপ্রযুক্তি ও কম্পিউটার</option>
                    <option value="রেফারেন্স ও সাধারণ জ্ঞান">রেফারেন্স ও সাধারণ জ্ঞান</option>
                  </>
                )}
                <option value="সাধারণ শিক্ষা">সাধারণ শিক্ষা</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">মোট কপি সংখ্যা</label>
              <input
                type="number"
                min="1"
                value={newBookCopies}
                onChange={(e) => setNewBookCopies(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold mb-1">শেলফ / আলমারি নং</label>
            <input
              type="text"
              value={newBookShelf}
              onChange={(e) => setNewBookShelf(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isSubmitting}
              label="সংরক্ষণ করুন"
              loadingLabel="সংরক্ষণ হচ্ছে..."
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
            />
          </div>
        </form>
      </div>
    </div>
  );
};

export const AddInventoryModal: React.FC<{
  isOpen: boolean;
  existingCount: number;
  defaultVendor: string;
  onClose: () => void;
  onAddInventory: (item: InventoryItem) => void | Promise<void>;
}> = ({ isOpen, existingCount, defaultVendor, onClose, onAddInventory }) => {
  const { isSubmitting, runWithLock } = useSubmitLock();
  const [newInvName, setNewInvName] = useState('');
  const [newInvCategory, setNewInvCategory] = useState('আসবাবপত্র');
  const [newInvQty, setNewInvQty] = useState(10);
  const [newInvUnit, setNewInvUnit] = useState('টি');
  const [newInvPrice, setNewInvPrice] = useState(500);
  const [newInvVendor, setNewInvVendor] = useState(defaultVendor);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-600" />
            <span>নতুন প্রাতিষ্ঠানিক মালামাল এন্ট্রি</span>
          </h3>
          <button type="button" disabled={isSubmitting} onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-100 disabled:opacity-50">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newInvName.trim()) return;
            await runWithLock(async () => {
              const newInv: InventoryItem = {
                id: `INV-${100 + existingCount + 1}`,
                name: newInvName.trim(),
                category: newInvCategory,
                quantity: Number(newInvQty) || 1,
                unit: newInvUnit,
                unitPrice: Number(newInvPrice) || 0,
                vendor: newInvVendor.trim() || 'লোকাল সাপ্লায়ার',
                lastUpdated: new Date().toISOString().split('T')[0],
                status: 'In Stock',
              };
              await onAddInventory(newInv);
              setNewInvName('');
            });
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block font-bold mb-1">মালামাল / সরঞ্জামের নাম *</label>
            <input
              type="text"
              required
              placeholder="যেমন: ক্লাসরুম সিলিং ফ্যান (৫৬ ইঞ্চি)"
              value={newInvName}
              onChange={(e) => setNewInvName(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">ক্যাটাগরি</label>
              <select
                value={newInvCategory}
                onChange={(e) => setNewInvCategory(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold"
              >
                <option value="আসবাবপত্র">আসবাবপত্র</option>
                <option value="ক্লাসরুম সরঞ্জাম">ক্লাসরুম সরঞ্জাম</option>
                <option value="ইলেকট্রনিক্স">ইলেকট্রনিক্স</option>
                <option value="আইটি সরঞ্জাম">আইটি সরঞ্জাম</option>
                <option value="স্টেশনারি">স্টেশনারি</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">পরিমাণ ও একক</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="1"
                  value={newInvQty}
                  onChange={(e) => setNewInvQty(Number(e.target.value))}
                  className="w-20 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
                <input
                  type="text"
                  value={newInvUnit}
                  onChange={(e) => setNewInvUnit(e.target.value)}
                  placeholder="টি / সেট"
                  className="flex-1 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">একক মূল্য (৳)</label>
              <input
                type="number"
                value={newInvPrice}
                onChange={(e) => setNewInvPrice(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">ভেন্ডর / সরবরাহকারী</label>
              <input
                type="text"
                value={newInvVendor}
                onChange={(e) => setNewInvVendor(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isSubmitting}
              label="সংরক্ষণ করুন"
              loadingLabel="সংরক্ষণ হচ্ছে..."
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
            />
          </div>
        </form>
      </div>
    </div>
  );
};

export const InventoryRequisitionModal: React.FC<{
  isOpen: boolean;
  isMadrasa: boolean;
  inventory: InventoryItem[];
  requisitionsCount: number;
  institution: Institution;
  firstTeacher?: Teacher;
  onClose: () => void;
  onSubmitRequisition: (req: RequisitionRecord) => void | Promise<void>;
}> = ({
  isOpen,
  isMadrasa,
  inventory,
  requisitionsCount,
  institution,
  firstTeacher,
  onClose,
  onSubmitRequisition,
}) => {
  const { isSubmitting, runWithLock } = useSubmitLock();
  const [reqItemId, setReqItemId] = useState(inventory[1]?.id || inventory[0]?.id || 'INV-102');
  const [reqQty, setReqQty] = useState(1);
  const [reqPurpose, setReqPurpose] = useState('');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <ArrowRight className="w-4 h-4 text-amber-600" />
            <span>মালামাল রিকুইজিশন চাহিদাপত্র প্রেরণ</span>
          </h3>
          <button type="button" disabled={isSubmitting} onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-100 disabled:opacity-50">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const item = inventory.find((i) => i.id === reqItemId) || inventory[0];
            if (!item) return;
            await runWithLock(async () => {
              const newReq: RequisitionRecord = {
                id: `REQ-0${requisitionsCount + 1}`,
                itemId: item.id,
                itemName: item.name,
                quantity: reqQty,
                requestedBy: `${firstTeacher?.name_bn || institution.principal_name || 'সিনিয়র শিক্ষক'} (শিক্ষক)`,
                purpose: reqPurpose.trim() || 'শ্রেণিকক্ষের নিয়মিত পাঠদান ও কার্যক্রমের প্রয়োজনে',
                status: 'Pending',
                date: new Date().toISOString().split('T')[0],
              };
              await onSubmitRequisition(newReq);
              setReqPurpose('');
            });
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block font-bold mb-1">প্রয়োজনীয় মালামাল নির্বাচন করুন *</label>
            <select
              value={reqItemId}
              onChange={(e) => setReqItemId(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
            >
              {inventory.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.name} (মওজুদ: {inv.quantity} {inv.unit})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold mb-1">চাহিদাকৃত পরিমাণ *</label>
            <input
              type="number"
              min="1"
              max="100"
              value={reqQty}
              onChange={(e) => setReqQty(Number(e.target.value))}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono font-bold"
            />
          </div>

          <div>
            <label className="block font-bold mb-1">ব্যবহারের উদ্দেশ্য ও শ্রেণিকক্ষ *</label>
            <textarea
              rows={2}
              required
              placeholder={
                isMadrasa
                  ? 'যেমন: হিফজ বা একাডেমিক নতুন শাখার শ্রেণিকক্ষের জন্য জরুরি প্রয়োজন...'
                  : 'যেমন: নতুন একাডেমিক ভবনের বিজ্ঞানাগার ও শ্রেণিকক্ষের জন্য জরুরি প্রয়োজন...'
              }
              value={reqPurpose}
              onChange={(e) => setReqPurpose(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isSubmitting}
              label="রিকুইজিশন দাখিল করুন"
              loadingLabel="দাখিল হচ্ছে..."
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold shadow-xs cursor-pointer"
            />
          </div>
        </form>
      </div>
    </div>
  );
};
