import React, { useState, useEffect } from 'react';
import {
  Edit,
  Image as ImageIcon,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CMSGalleryAlbum, Institution } from '../../../types';
import { optimizeCmsImageToDataUrl } from '../../../utils/fileCompression';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';

interface CMSGalleryTabProps {
  institution: Institution;
  isMadrasa: boolean;
  galleryAlbums: CMSGalleryAlbum[];
  addGalleryAlbum: (album: any) => void;
  updateGalleryAlbum: (id: string, data: any) => void;
  deleteGalleryAlbum: (id: string) => void;
  showToast: (msg: string, type?: any) => void;
}

export const CMSGalleryTab: React.FC<CMSGalleryTabProps> = ({
  institution,
  isMadrasa,
  galleryAlbums,
  addGalleryAlbum,
  updateGalleryAlbum,
  deleteGalleryAlbum,
  showToast,
}) => {
  const [albumForm, setAlbumForm] = useState({
    title: '',
    category: (isMadrasa ? 'Quran Recitation' : 'Campus') as CMSGalleryAlbum['category'],
    date: new Date().toISOString().split('T')[0],
    cover_image: isMadrasa
      ? 'https://images.unsplash.com/photo-1585036156171-384164a8c675?w=800&auto=format&fit=crop&q=80'
      : 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=800&auto=format&fit=crop&q=80',
    images: isMadrasa
      ? [
          'https://images.unsplash.com/photo-1585036156171-384164a8c675?w=800&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&auto=format&fit=crop&q=80',
        ]
      : [
          'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=800&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=800&auto=format&fit=crop&q=80',
        ],
  });
  const [newImageUrl, setNewImageUrl] = useState('');
  const [editingAlbumId, setEditingAlbumId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!editingAlbumId) {
      setAlbumForm((prev) => ({
        ...prev,
        category: (isMadrasa ? 'Quran Recitation' : 'Campus') as CMSGalleryAlbum['category'],
        cover_image: isMadrasa
          ? 'https://images.unsplash.com/photo-1585036156171-384164a8c675?w=800&auto=format&fit=crop&q=80'
          : 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=800&auto=format&fit=crop&q=80',
      }));
    }
  }, [institution.id, isMadrasa, editingAlbumId]);

  const handleAlbumCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const optimized = await optimizeCmsImageToDataUrl(file, {
        maxWidth: 1080,
        maxHeight: 800,
        maxTargetBytes: 180 * 1024,
      });
      setAlbumForm((prev) => ({
        ...prev,
        cover_image: optimized.dataUrl,
        images: prev.images.includes(optimized.dataUrl)
          ? prev.images
          : [optimized.dataUrl, ...prev.images],
      }));
      showToast(`অ্যালবাম কভার ফটো অটো-অপটিমাইজ (${optimized.kbFormatted}) হয়ে যুক্ত হয়েছে`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'বৈধ JPG, PNG বা WebP ছবি নির্বাচন করুন।', 'error');
    }
  };

  const handleAlbumMultiPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;

    const MAX_BATCH = 10;
    const selectedFiles = files.slice(0, MAX_BATCH);
    if (files.length > MAX_BATCH) {
      showToast(`একসাথে সর্বোচ্চ ${MAX_BATCH} টি ছবি আপলোড করা যাবে। প্রথম ${MAX_BATCH} টি প্রসেস করা হচ্ছে।`, 'info');
    }

    const optimizedUrls: string[] = [];
    let rejectedCount = 0;
    let lastError = '';

    for (const file of selectedFiles) {
      try {
        const optimized = await optimizeCmsImageToDataUrl(file, {
          maxWidth: 1080,
          maxHeight: 800,
          maxTargetBytes: 160 * 1024,
        });
        optimizedUrls.push(optimized.dataUrl);
      } catch (err: any) {
        rejectedCount += 1;
        lastError = err?.message || 'অসমর্থিত ফাইল বাদ দেওয়া হয়েছে।';
      }
    }

    if (optimizedUrls.length > 0) {
      setAlbumForm((prev) => ({
        ...prev,
        images: [...prev.images, ...optimizedUrls],
      }));
      showToast(
        `${optimizedUrls.length} টি ছবি অটো-অপটিমাইজ হয়ে অ্যালবামে যোগ করা হয়েছে${rejectedCount > 0 ? ` (${rejectedCount} টি অবৈধ ফাইল বাদ পড়েছে)` : ''}`,
        'success'
      );
    } else if (rejectedCount > 0) {
      showToast(lastError || 'কোনো বৈধ JPG, PNG বা WebP ছবি পাওয়া যায়নি।', 'error');
    }
  };

  const handleAddImageUrlToAlbum = () => {
    const cleanUrl = newImageUrl.trim();
    if (!cleanUrl) return;
    if (!isSafeClientUrl(cleanUrl, false)) {
      showToast('অনুগ্রহ করে বৈধ ও নিরাপদ ছবির লিঙ্ক (https://...) প্রদান করুন।', 'warning');
      return;
    }
    setAlbumForm((prev) => ({
      ...prev,
      images: [...prev.images, cleanUrl],
    }));
    setNewImageUrl('');
    showToast('ছবির লিঙ্ক যোগ করা হয়েছে', 'success');
  };

  const handleRemovePhotoFromAlbum = (index: number) => {
    setAlbumForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== index),
    }));
  };

  const handleSaveAlbum = (e: React.FormEvent) => {
    e.preventDefault();
    if (!albumForm.title.trim()) {
      showToast('অনুগ্রহ করে অ্যালবামের শিরোনাম লিখুন', 'warning');
      return;
    }
    if (albumForm.images.length === 0) {
      showToast('অনুগ্রহ করে অন্তত ১টি ছবি যুক্ত করুন', 'warning');
      return;
    }
    if (
      (albumForm.cover_image && !isSafeClientUrl(albumForm.cover_image, true)) ||
      albumForm.images.some((img) => !isSafeClientUrl(img, false))
    ) {
      showToast('অ্যালবামের ছবির লিঙ্ক নিরাপদ নয়। অনুগ্রহ করে বৈধ ছবি ব্যবহার করুন।', 'warning');
      return;
    }

    if (editingAlbumId) {
      updateGalleryAlbum(editingAlbumId, {
        title: albumForm.title.trim(),
        category: albumForm.category,
        date: albumForm.date,
        cover_image: albumForm.cover_image || albumForm.images[0],
        images: albumForm.images,
      });
      setEditingAlbumId(null);
    } else {
      addGalleryAlbum({
        institution_id: institution.id,
        title: albumForm.title.trim(),
        category: albumForm.category,
        date: albumForm.date,
        cover_image: albumForm.cover_image || albumForm.images[0],
        images: albumForm.images,
      });
    }

    setAlbumForm({
      title: '',
      category: isMadrasa ? 'Quran Recitation' : 'Campus',
      date: new Date().toISOString().split('T')[0],
      cover_image: isMadrasa
        ? 'https://images.unsplash.com/photo-1585036156171-384164a8c675?w=800&auto=format&fit=crop&q=80'
        : 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=800&auto=format&fit=crop&q=80',
      images: [],
    });
  };

  const handleEditAlbum = (album: CMSGalleryAlbum) => {
    setEditingAlbumId(album.id);
    setAlbumForm({
      title: album.title,
      category: album.category,
      date: album.date,
      cover_image: album.cover_image,
      images: album.images || [album.cover_image],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Form: Create / Edit Album */}
      <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
          <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-emerald-600" />
            <span>{editingAlbumId ? 'ফটো অ্যালবাম সম্পাদনা করুন' : 'নতুন ফটো অ্যালবাম ও ছবি যোগ করুন'}</span>
          </h3>
          {editingAlbumId && (
            <button
              onClick={() => {
                setEditingAlbumId(null);
                setAlbumForm({
                  title: '',
                  category: isMadrasa ? 'Quran Recitation' : 'Campus',
                  date: new Date().toISOString().split('T')[0],
                  cover_image: isMadrasa
                    ? 'https://images.unsplash.com/photo-1585036156171-384164a8c675?w=800&auto=format&fit=crop&q=80'
                    : 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=800&auto=format&fit=crop&q=80',
                  images: [],
                });
              }}
              className="text-xs text-rose-500 hover:underline flex items-center gap-1 font-bold"
            >
              <X className="w-3.5 h-3.5" /> বাতিল
            </button>
          )}
        </div>

        <form onSubmit={handleSaveAlbum} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              অ্যালবামের শিরোনাম (বাংলা) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder={isMadrasa ? 'উদা: বার্ষিক কেরাত প্রতিযোগিতা ও পাগড়ি প্রদান ২০২৬' : 'উদা: বার্ষিক বিজ্ঞান প্রদর্শনী ও পুরস্কার বিতরণী ২০২৬'}
              value={albumForm.title}
              onChange={(e) => setAlbumForm({ ...albumForm, title: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">ক্যাটাগরি</label>
              <select
                value={albumForm.category}
                onChange={(e) => setAlbumForm({ ...albumForm, category: e.target.value as any })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium"
              >
                <option value="Campus">ক্যাম্পাস ও পরিবেশ</option>
                <option value="Quran Recitation">{isMadrasa ? 'হিফজ ও কুরআন প্রতিযোগিতা' : 'একাডেমিক ও সহশিক্ষা কার্যক্রম'}</option>
                <option value="Annual Sports">বার্ষিক ক্রীড়া ও কসরত</option>
                <option value="Prize Giving">পুরস্কার বিতরণী ও সমাবর্তন</option>
                <option value="Events">{isMadrasa ? 'অন্যান্য অনুষ্ঠান ও মাহফিল' : 'বার্ষিক উৎসব ও সেমিনার'}</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">তারিখ</label>
              <input
                type="date"
                value={albumForm.date}
                onChange={(e) => setAlbumForm({ ...albumForm, date: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="space-y-2 bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
            <label className="block font-bold text-slate-700 dark:text-slate-200">
              অ্যালবামের কভার ছবি (Cover Photo)
            </label>
            <label className="cursor-pointer flex items-center justify-center gap-2 px-3 py-2 bg-white dark:bg-slate-800 border border-dashed border-emerald-400 rounded-xl text-emerald-700 dark:text-emerald-400 font-bold hover:bg-emerald-50 dark:hover:bg-slate-700/50 transition-colors">
              <Upload className="w-4 h-4" />
              <span>কভার ছবি আপলোড করুন</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAlbumCoverUpload}
                className="hidden"
              />
            </label>

            {albumForm.cover_image && (
              <div className="relative rounded-xl overflow-hidden h-28 border border-slate-200 dark:border-slate-700 mt-2">
                <img
                  src={albumForm.cover_image}
                  alt="Cover"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-1 right-1 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-bold">
                  কভার প্রিভিউ
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2 bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <label className="block font-bold text-slate-700 dark:text-slate-200">
                অ্যালবামের ছবিসমূহ ({albumForm.images.length} টি নির্বাচিত)
              </label>
            </div>

            <label className="cursor-pointer flex items-center justify-center gap-2 px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 border border-dashed border-emerald-500 rounded-xl text-emerald-700 dark:text-emerald-300 font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors">
              <Upload className="w-4 h-4" />
              <span>কম্পিউটার/মোবাইল থেকে একাধিক ছবি নির্বাচন করুন</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleAlbumMultiPhotoUpload}
                className="hidden"
              />
            </label>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="url"
                placeholder="অথবা সরাসরি ছবির ওয়েব লিঙ্ক দিন..."
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                className="flex-1 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
              <button
                type="button"
                onClick={handleAddImageUrlToAlbum}
                className="px-3 py-2 bg-slate-800 text-white rounded-lg text-xs font-bold hover:bg-slate-700"
              >
                যোগ করুন
              </button>
            </div>

            {albumForm.images.length > 0 && (
              <div className="grid grid-cols-4 gap-2 pt-2 max-h-40 overflow-y-auto">
                {albumForm.images.map((img, idx) => (
                  <div key={idx} className="relative group rounded-lg overflow-hidden h-16 border border-slate-200 dark:border-slate-700">
                    <img src={img} alt={`Thumb ${idx}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => handleRemovePhotoFromAlbum(idx)}
                      className="absolute top-1 right-1 p-1 bg-rose-600 text-white rounded-full opacity-80 hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-sm"
          >
            <Save className="w-4 h-4" />
            <span>{editingAlbumId ? 'অ্যালবাম আপডেট করুন' : 'ফটো অ্যালবাম পাবলিশ করুন'}</span>
          </button>
        </form>
      </div>

      {/* Right List: All Photo Albums */}
      <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
        <div className="border-b border-slate-100 dark:border-slate-700 pb-4">
          <h3 className="font-black text-base text-slate-900 dark:text-white">বিদ্যমান ফটো অ্যালবামসমূহ</h3>
          <p className="text-xs text-slate-500">মোট {galleryAlbums.length} টি অ্যালবাম ওয়েবসাইটে প্রকাশিত</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[700px] overflow-y-auto pr-1">
          {galleryAlbums.map((album) => (
            <div
              key={album.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between"
            >
              <div className="relative h-36 bg-slate-100 dark:bg-slate-800">
                <img
                  src={album.cover_image}
                  alt={album.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex flex-col justify-end p-3 text-white">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white w-fit mb-1">
                    {album.category}
                  </span>
                  <h4 className="font-bold text-sm text-white line-clamp-1">{album.title}</h4>
                  <p className="text-[11px] text-slate-300">
                    {album.date} • {(album.images || []).length} টি ছবি
                  </p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-between border-t border-slate-100 dark:border-slate-700">
                <button
                  onClick={() => handleEditAlbum(album)}
                  className="text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-emerald-600 flex items-center gap-1"
                >
                  <Edit className="w-3.5 h-3.5" /> সম্পাদনা
                </button>
                {confirmDeleteId === album.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        deleteGalleryAlbum(album.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 cursor-pointer"
                    >
                      নিশ্চিত?
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold cursor-pointer"
                    >
                      না
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(album.id)}
                    className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> মুছুন
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
