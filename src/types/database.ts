export type ProfileStatus = 'pending' | 'approved' | 'rejected' | 'expired';

export interface Profile {
  id: string;
  first_name: string;
  timezone: string;
  email_reminders: boolean;
  default_reminder_time: string;
  whatsapp: string | null;
  status: ProfileStatus;
  plan_expires_at: string | null;
  approved_at: string | null;
  admin_note: string | null;
  is_admin: boolean;
  created_at: string;
}

export interface AdminUserRow {
  id: string;
  first_name: string;
  email: string;
  whatsapp: string | null;
  status: ProfileStatus;
  plan_expires_at: string | null;
  approved_at: string | null;
  admin_note: string | null;
  is_admin: boolean;
  created_at: string;
}

export interface Subject {
  id: string;
  user_id: string;
  name: string;
  color: string;
  is_default: boolean;
  created_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  subject_id: string;
  title: string;
  due_date: string; // YYYY-MM-DD
  remind_at: string | null;
  reminded_at: string | null;
  done: boolean;
  done_at: string | null;
  created_at: string;
  subject?: Subject;
}

export interface Exam {
  id: string;
  user_id: string;
  subject_id: string;
  exam_date: string; // YYYY-MM-DD
  chapters: string;
  created_at: string;
  subject?: Subject;
}

export interface RevisionItem {
  id: string;
  exam_id: string;
  user_id: string;
  title: string;
  done: boolean;
  position: number;
  created_at: string;
}
