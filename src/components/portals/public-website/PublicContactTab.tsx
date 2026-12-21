import React, { useState } from 'react';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface PublicContactTabProps {
  institution: any;
  websiteConfig: any;
  isMadrasa: boolean;
  instClasses: any[];
  addPortalNotification?: (payload: any) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const PublicContactTab: React.FC<PublicContactTabProps> = ({
  institution,
  websiteConfig,
  isMadrasa,
  instClasses,
  addPortalNotification,
  showToast,
}) => {
  const [inquiryForm, setInquiryForm] = useState({ name: '', mobile: '', subject: '', message: '' });
  const { isSubmitting, runWithLock } = useSubmitLock();

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const name = inquiryForm.name.trim();
    const mobile = inquiryForm.mobile.trim();
    const subject = inquiryForm.subject.trim() || 'সাধারণ জিজ্ঞাসা';
    const message = inquiryForm.message.trim();
    if (!name || !mobile || !message) {
      showToast('অনুগ্রহ করে নাম, মোবাইল নম্বর ও বার্তা লিখুন।', 'warning');
      return;
    }

    await runWithLock(async () => {
      try {
        const res = await fetch('/api/public/inquiries', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-institution-id': institution?.id || 'inst-001',
          },
          body: JSON.stringify({ name, mobile, subject, message }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          showToast(json?.error || json?.message || 'বার্তা পাঠানো যায়নি। অনুগ্রহ করে তথ্য যাচাই করুন।', 'error');
          return;
        }

        if (addPortalNotification) {
          addPortalNotification({
            institution_id: institution?.id || 'inst-001',
            title: `ওয়েবসাইট অনুসন্ধান: ${subject}`,
            message: `প্রেরক: ${name} (${mobile}) — ${message}`,
            category: 'general',
            target_portal: 'admin',
            target_roles: ['super_admin', 'principal', 'admission_officer'],
          });
        }
        setInquiryForm({ name: '', mobile: '', subject: '', message: '' });
        showToast(
          json?.message || 'আপনার বার্তাটি সফলভাবে প্রতিষ্ঠানের দপ্তরে পাঠানো হয়েছে। আমরা শীঘ্রই যোগাযোগ করব।',
          'success'
        );
      } catch {
        showToast('সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন।', 'error');
      }
    });
  };

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-8 animate-in fade-in duration-300">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Contact Info Card */}
        <div className="md:col-span-1 bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">যোগাযোগের ঠিকানা</h3>

          <div className="space-y-4 text-xs">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-slate-900 dark:text-white block">ক্যাম্পাস অবস্থান</span>
                <p className="text-slate-500 mt-0.5">{institution.address_bn || institution.address}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Phone className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-slate-900 dark:text-white block">হটলাইন ও ফোন</span>
                <p className="text-slate-500 mt-0.5 font-mono">{institution.phone}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-slate-900 dark:text-white block">ইমেইল ও যোগাযোগ</span>
                <p className="text-slate-500 mt-0.5 font-mono">{institution.email}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-slate-900 dark:text-white block">অফিস সময়</span>
                <p className="text-slate-500 mt-0.5">
                  {websiteConfig.office_hours_bn ||
                    (isMadrasa
                      ? 'শনিবার হতে বৃহস্পতিবার: সকাল ৮:০০ - বিকাল ৪:০০ (শুক্রবার সাপ্তাহিক ছুটি)'
                      : 'শনিবার হতে বৃহস্পতিবার: সকাল ৮:৩০ - বিকাল ৪:০০ (শুক্রবার সাপ্তাহিক ছুটি)')}
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-100 dark:border-emerald-900/50">
            <span className="text-[11px] text-emerald-800 dark:text-emerald-300 font-bold block">
              EIIN / প্রতিষ্ঠান কোড
            </span>
            <p className="text-base font-black text-emerald-900 dark:text-emerald-200 font-mono">
              {institution.eiin_or_reg_no || institution.code}
            </p>
          </div>
        </div>

        {/* Quick Inquiry Form */}
        <div className="md:col-span-2 bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">সরাসরি বার্তা বা অনুসন্ধান পাঠান</h3>
          <p className="text-xs text-slate-500">ভর্তি বা যেকোনো তথ্যের জন্য নিচের ফর্মটি পূরণ করুন।</p>

          <form onSubmit={handleInquirySubmit} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">আপনার নাম</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={inquiryForm.name}
                  onChange={(e) => setInquiryForm({ ...inquiryForm, name: e.target.value })}
                  placeholder="পূর্ণ নাম লিখুন"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">মোবাইল নম্বর</label>
                <input
                  type="tel"
                  required
                  maxLength={20}
                  value={inquiryForm.mobile}
                  onChange={(e) => setInquiryForm({ ...inquiryForm, mobile: e.target.value })}
                  placeholder="০১XXXXXXXXX"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">বিষয় / অনুসন্ধানের ধরণ</label>
              <input
                type="text"
                required
                maxLength={200}
                value={inquiryForm.subject}
                onChange={(e) => setInquiryForm({ ...inquiryForm, subject: e.target.value })}
                placeholder={`যেমন: নতুন শিক্ষাবর্ষে ${instClasses[0]?.name_bn || 'ভর্তি'} সংক্রান্ত`}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">আপনার বার্তা বা মন্তব্য</label>
              <textarea
                rows={4}
                required
                maxLength={2000}
                value={inquiryForm.message}
                onChange={(e) => setInquiryForm({ ...inquiryForm, message: e.target.value })}
                placeholder="বিস্তারিত লিখুন..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <ActionSubmitButton
              isSubmitting={isSubmitting}
              label="বার্তা পাঠান (Send Message)"
              loadingLabel="বার্তা পাঠানো হচ্ছে..."
              className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
            />
          </form>
        </div>
      </div>
    </main>
  );
};
