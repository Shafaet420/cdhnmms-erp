import React, { useState, useEffect, useRef } from 'react';
import {
  Calendar,
  Edit,
  Link as LinkIcon,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CMSNewsEvent, Institution } from '../../../types';
import { optimizeCmsImageToDataUrl } from '../../../utils/fileCompression';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';

interface CMSEventsTabProps {
  institution: Institution;
  isMadrasa: boolean;
  newsEvents: CMSNewsEvent[];
  addNewsEvent: (item: any) => Promise<any> | any;
  updateNewsEvent: (id: string, data: any) => void;
  deleteNewsEvent: (id: string) => void;
  showToast: (msg: string, type?: any) => void;
}

export const CMSEventsTab: React.FC<CMSEventsTabProps> = ({
  institution,
  isMadrasa,
  newsEvents,
  addNewsEvent,
  updateNewsEvent,
  deleteNewsEvent,
  showToast,
}) => {
  const [eventForm, setEventForm] = useState({
    title: '',
    type: 'Event' as 'Event' | 'News' | 'Achievement',
    date: new Date().toISOString().split('T')[0],
    location: institution.name_bn + ' ক্যাম্পাস',
    summary: '',
    content: '',
    image_url: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&auto=format&fit=crop&q=80',
    is_featured: true,
  });
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [eventSearch, setEventSearch] = useState('');

  const prevDefaultLocationRef = useRef<string>(`${institution.name_bn} ক্যাম্পাস`);

  useEffect(() => {
    const nextDefault = `${institution.name_bn} ক্যাম্পাস`;
    setEventForm((prev) => {
      if (editingEventId) return prev;
      if (!prev.location.trim() || prev.location === prevDefaultLocationRef.current) {
        return { ...prev, location: nextDefault };
      }
      return prev;
    });
    prevDefaultLocationRef.current = nextDefault;
  }, [institution.name_bn, editingEventId]);

  const sampleEventImages = isMadrasa
    ? [
        { label: 'হিফজ ও পাগড়ি প্রদান', url: 'https://images.unsplash.com/photo-1585036156171-384164a8c675?w=800&auto=format&fit=crop&q=80' },
        { label: 'কেরাত প্রতিযোগিতা', url: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&auto=format&fit=crop&q=80' },
        { label: 'বার্ষিক ক্রীড়া উৎসব', url: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=800&auto=format&fit=crop&q=80' },
        { label: 'পুরস্কার বিতরণী', url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800&auto=format&fit=crop&q=80' },
        { label: 'ক্যাম্পাস ও সম্মেলন', url: 'https://images.unsplash.com/photo-1564769625905-50e93615e769?w=800&auto=format&fit=crop&q=80' },
      ]
    : [
        { label: 'বিজ্ঞান ও প্রযুক্তি মেলা', url: 'https://images.unsplash.com/photo-1546410531-bb4caa6b424d?w=800&auto=format&fit=crop&q=80' },
        { label: 'শ্রেণিকক্ষ ও সেমিনার', url: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=800&auto=format&fit=crop&q=80' },
        { label: 'বার্ষিক ক্রীড়া উৎসব', url: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=800&auto=format&fit=crop&q=80' },
        { label: 'পুরস্কার বিতরণী', url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800&auto=format&fit=crop&q=80' },
        { label: 'ডিজিটাল ল্যাব ও প্রজেক্ট', url: 'https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=800&auto=format&fit=crop&q=80' },
      ];

  const handleEventImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const optimized = await optimizeCmsImageToDataUrl(file, {
        maxWidth: 1080,
        maxHeight: 720,
        maxTargetBytes: 180 * 1024,
      });
      setEventForm((prev) => ({ ...prev, image_url: optimized.dataUrl }));
      showToast(`ইভেন্ট ছবি অটো-অপটিমাইজ (${optimized.kbFormatted}) হয়ে লোড হয়েছে`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'বৈধ JPG, PNG বা WebP ছবি নির্বাচন করুন।', 'error');
    }
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventForm.title.trim()) {
      showToast('অনুগ্রহ করে ইভেন্ট/সংবাদের শিরোনাম লিখুন', 'warning');
      return;
    }
    if (!eventForm.summary.trim()) {
      showToast('অনুগ্রহ করে সংক্ষিপ্ত বিবরণ প্রদান করুন', 'warning');
      return;
    }
    if (eventForm.image_url.trim() && !isSafeClientUrl(eventForm.image_url, true)) {
      showToast('ইভেন্ট ছবির লিঙ্কটি নিরাপদ নয়। অনুগ্রহ করে বৈধ লিঙ্ক বা আপলোড ব্যবহার করুন।', 'warning');
      return;
    }

    if (editingEventId) {
      updateNewsEvent(editingEventId, {
        title: eventForm.title.trim(),
        type: eventForm.type,
        date: eventForm.date,
        location: eventForm.location.trim(),
        summary: eventForm.summary.trim(),
        content: eventForm.content.trim() || eventForm.summary.trim(),
        image_url: eventForm.image_url,
        is_featured: eventForm.is_featured,
      });
      setEditingEventId(null);
    } else {
      await addNewsEvent({
        institution_id: institution.id,
        title: eventForm.title.trim(),
        type: eventForm.type,
        date: eventForm.date,
        location: eventForm.location.trim(),
        summary: eventForm.summary.trim(),
        content: eventForm.content.trim() || eventForm.summary.trim(),
        image_url: eventForm.image_url,
        is_featured: eventForm.is_featured,
      });
    }

    setEventForm({
      title: '',
      type: 'Event',
      date: new Date().toISOString().split('T')[0],
      location: institution.name_bn + ' ক্যাম্পাস',
      summary: '',
      content: '',
      image_url: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&auto=format&fit=crop&q=80',
      is_featured: true,
    });
  };

  const handleEditEvent = (item: CMSNewsEvent) => {
    setEditingEventId(item.id);
    setEventForm({
      title: item.title,
      type: item.type,
      date: item.date,
      location: item.location || '',
      summary: item.summary || '',
      content: item.content || item.summary || '',
      image_url: item.image_url || '',
      is_featured: item.is_featured,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Form: Add / Edit Event */}
      <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
          <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-600" />
            <span>{editingEventId ? 'ইভেন্ট বা খবর সম্পাদনা করুন' : 'নতুন ইভেন্ট বা খবর যুক্ত করুন'}</span>
          </h3>
          {editingEventId && (
            <button
              onClick={() => {
                setEditingEventId(null);
                setEventForm({
                  title: '',
                  type: 'Event',
                  date: new Date().toISOString().split('T')[0],
                  location: institution.name_bn + ' ক্যাম্পাস',
                  summary: '',
                  content: '',
                  image_url: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&auto=format&fit=crop&q=80',
                  is_featured: true,
                });
              }}
              className="text-xs text-rose-500 hover:underline flex items-center gap-1 font-bold"
            >
              <X className="w-3.5 h-3.5" /> বাতিল
            </button>
          )}
        </div>

        <form onSubmit={handleSaveEvent} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              শিরোনাম (বাংলা) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder={isMadrasa ? 'উদা: বার্ষিক হিফজ সমাপনী পাগড়ি প্রদান অনুষ্ঠান ২০২৬' : 'উদা: বার্ষিক বিজ্ঞান মেলা ও পুরস্কার বিতরণী অনুষ্ঠান ২০২৬'}
              value={eventForm.title}
              onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">ধরন (Type)</label>
              <select
                value={eventForm.type}
                onChange={(e) => setEventForm({ ...eventForm, type: e.target.value as any })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium"
              >
                <option value="Event">আসন্ন ইভেন্ট (Event)</option>
                <option value="News">প্রতিষ্ঠান সংবাদ (News)</option>
                <option value="Achievement">সাফল্য ও গৌরব (Achievement)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">তারিখ</label>
              <input
                type="date"
                value={eventForm.date}
                onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">ভেন্যু / স্থান</label>
            <input
              type="text"
              placeholder={`${institution.name_bn} কেন্দ্রীয় মিলনায়তন`}
              value={eventForm.location}
              onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <div className="space-y-2 bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
            <label className="block font-bold text-slate-700 dark:text-slate-200">
              ইভেন্টের ব্যানার / ছবি আপলোড
            </label>

            <div className="flex items-center gap-2">
              <label className="flex-1 cursor-pointer flex items-center justify-center gap-2 px-3 py-2 bg-white dark:bg-slate-800 border border-dashed border-emerald-400 rounded-xl text-emerald-700 dark:text-emerald-400 font-bold hover:bg-emerald-50 dark:hover:bg-slate-700/50 transition-colors">
                <Upload className="w-4 h-4" />
                <span>ডিভাইস থেকে ছবি আপলোড করুন</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleEventImageFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center gap-2 mt-2">
              <LinkIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="url"
                placeholder={
                  eventForm.image_url.startsWith('data:')
                    ? 'অপটিমাইজড ইভেন্ট ছবি সংযুক্ত আছে (বদলাতে নতুন URL দিন)'
                    : 'অথবা ছবির ওয়েব লিঙ্ক (URL) প্রবেশ করান...'
                }
                value={eventForm.image_url.startsWith('data:') ? '' : eventForm.image_url}
                onChange={(e) => setEventForm({ ...eventForm, image_url: e.target.value })}
                className="flex-1 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>

            <div>
              <span className="text-[11px] text-slate-500 block mb-1">কুইক স্যাম্পল ইমেজ:</span>
              <div className="flex flex-wrap gap-1.5">
                {sampleEventImages.map((s, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => setEventForm({ ...eventForm, image_url: s.url })}
                    className="px-2 py-1 rounded-lg text-[10px] bg-slate-200 dark:bg-slate-800 hover:bg-emerald-100 hover:text-emerald-800 dark:hover:bg-slate-700 transition-colors"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {eventForm.image_url && (
              <div className="mt-2 relative rounded-xl overflow-hidden h-28 border border-slate-200 dark:border-slate-700">
                <img
                  src={eventForm.image_url}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-1 right-1 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-bold">
                  প্রিভিউ
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              সংক্ষিপ্ত বিবরণ (সারসংক্ষেপ) <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={2}
              required
              placeholder="ইভেন্টের মূল উদ্দেশ্য ও সংক্ষিপ্ত সারসংক্ষেপ..."
              value={eventForm.summary}
              onChange={(e) => setEventForm({ ...eventForm, summary: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              বিস্তারিত প্রতিবেদন বা বিজ্ঞপ্তি
            </label>
            <textarea
              rows={3}
              placeholder="অনুষ্ঠানের বিস্তারিত কর্মসূচি, প্রধান অতিথি ও সময়সূচি..."
              value={eventForm.content}
              onChange={(e) => setEventForm({ ...eventForm, content: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="eventFeatured"
              checked={eventForm.is_featured}
              onChange={(e) => setEventForm({ ...eventForm, is_featured: e.target.checked })}
              className="rounded text-emerald-600 focus:ring-emerald-500"
            />
            <label htmlFor="eventFeatured" className="font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              ওয়েবসাইটের প্রচ্ছদে (হোমপেজে) বিশেষ ইভেন্ট হিসেবে প্রদর্শন করুন
            </label>
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-sm"
          >
            <Save className="w-4 h-4" />
            <span>{editingEventId ? 'পরিবর্তন সেভ করুন' : 'ওয়েবসাইটে প্রকাশ করুন'}</span>
          </button>
        </form>
      </div>

      {/* Right List: All Published Events & News */}
      <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-4">
          <div>
            <h3 className="font-black text-base text-slate-900 dark:text-white">সকল প্রকাশিত ইভেন্ট ও সংবাদ</h3>
            <p className="text-xs text-slate-500">মোট {newsEvents.length} টি আইটেম সরাসরি ওয়েবসাইটে দৃশ্যমান</p>
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="ইভেন্ট খুঁজুন..."
              value={eventSearch}
              onChange={(e) => setEventSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>
        </div>

        <div className="space-y-3 max-h-[700px] overflow-y-auto pr-1">
          {newsEvents
            .filter((e) => !eventSearch || e.title.toLowerCase().includes(eventSearch.toLowerCase()))
            .map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40 hover:border-emerald-500/40 transition-all flex flex-col sm:flex-row gap-4"
              >
                <div className="w-full sm:w-28 h-24 rounded-xl overflow-hidden bg-slate-200 shrink-0">
                  <img
                    src={item.image_url}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        item.type === 'Event'
                          ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                          : item.type === 'News'
                          ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-300'
                      }`}
                    >
                      {item.type === 'Event' ? 'ইভেন্ট' : item.type === 'News' ? 'সংবাদ' : 'সাফল্য'}
                    </span>
                    {item.is_featured && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                        ফিচার্ড
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400 ml-auto">{item.date}</span>
                  </div>

                  <h4 className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1">{item.title}</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{item.summary}</p>
                  {item.location && (
                    <p className="text-[11px] text-slate-400">📍 ভেন্যু: {item.location}</p>
                  )}

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      onClick={() => handleEditEvent(item)}
                      className="px-3 py-1 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-emerald-600 flex items-center gap-1"
                    >
                      <Edit className="w-3.5 h-3.5" /> সম্পাদনা
                    </button>
                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            deleteNewsEvent(item.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                        >
                          নিশ্চিত?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg text-xs font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          না
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="px-3 py-1 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> মুছুন
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
