export interface CMSNotice {
  id: string;
  notice_no?: string; // e.g. "CDH-NOT-2026-001"
  title?: string;
  title_bn: string;
  title_en?: string;
  institution_id?: string;
  category: 'Academic' | 'Exam' | 'Holiday' | 'Admission' | 'Urgent' | 'General' | string;
  publish_date: string;
  date?: string;
  effective_date?: string;
  content?: string;
  content_bn: string;
  is_pinned?: boolean;
  published_to_web?: boolean;
  is_published?: boolean;
  attachment_name?: string;
  attachment_url?: string;
  priority?: 'normal' | 'important' | 'emergency';
  signed_by?: string;
  target_roles?: ('all' | 'students' | 'guardians' | 'teachers' | 'staff' | 'public')[];
  distribute_to_web?: boolean;
  distribute_to_student_portal?: boolean;
  distribute_to_teacher_portal?: boolean;
  distribute_to_admin_portal?: boolean;
  send_in_app_notification?: boolean;
  send_sms_alert?: boolean;
  sms_sent_count?: number;
  created_at?: string;
}

export interface CMSNewsEvent {
  id: string;
  institution_id?: string;
  title: string;
  type: 'News' | 'Event' | 'Achievement';
  date: string;
  summary: string;
  content: string;
  image_url: string;
  location?: string;
  is_featured: boolean;
}

export interface CMSDownloadItem {
  id: string;
  institution_id?: string;
  title: string;
  category: 'Syllabus' | 'Routine' | 'Form' | 'Prospectus' | 'Booklist' | 'Notice' | 'Result';
  file_name: string;
  file_size: string;
  upload_date: string;
  download_count: number;
  file_url?: string;
  description?: string;
}

export interface CMSGalleryAlbum {
  id: string;
  institution_id?: string;
  title: string;
  category: 'Campus' | 'Events' | 'Annual Sports' | 'Quran Recitation' | 'Prize Giving';
  cover_image: string;
  images: string[];
  date: string;
}

export interface CMSVideoItem {
  id: string;
  institution_id?: string;
  title: string;
  category: 'Campus' | 'Events' | 'Annual Sports' | 'Quran Recitation' | 'Prize Giving' | 'Lecture' | 'Documentary';
  video_url: string;
  youtube_id?: string;
  thumbnail_url?: string;
  date: string;
  description?: string;
  duration?: string;
}

export interface StudentPerformance {
  id: string;
  institution_id: string;
  student_ids: string[]; // List of student IDs
  student_names?: string[]; // Cached student names
  class_id?: string;
  class_name?: string;
  title: string;
  category: 'Qiraat' | 'Nasheed' | 'Speech' | 'Handwriting' | 'Sports' | 'Academic' | 'Hifz' | 'General';
  media_type: 'photo' | 'video';
  media_url: string; // Image base64 data URL or video URL
  thumbnail_url?: string;
  performance_date: string;
  appreciation_badge?: 'Outstanding' | 'First_Prize' | 'Second_Prize' | 'Third_Prize' | 'Excellent' | 'Good' | 'Special_Award';
  score?: number;
  remarks?: string;
  uploaded_by_id?: string;
  uploaded_by_name?: string;
  likes_count?: number;
  is_public?: boolean;
  approval_status?: 'Approved' | 'Pending' | 'Rejected';
  created_at: string;
}
