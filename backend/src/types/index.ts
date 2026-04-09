export type UserRole = 'admin' | 'teacher' | 'student' | 'parent';

export interface Profile {
  id: string;
  role: UserRole;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  gender?: string;
  date_of_birth?: string;
  address?: string;
  avatar_url?: string;
  is_active: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface Class {
  id: string;
  name: string;
  section?: string;
  grade_level?: number;
  academic_year?: string;
  class_teacher_id?: string;
  room_number?: string;
  max_students: number;
  is_active: boolean;
}

export interface Teacher {
  id: string;
  profile_id: string;
  employee_id?: string;
  department?: string;
  qualification?: string;
  specialization?: string;
  hire_date?: string;
  salary?: number;
  profile?: Profile;
}

export interface Student {
  id: string;
  profile_id: string;
  student_id?: string;
  class_id?: string;
  admission_date?: string;
  admission_number?: string;
  blood_group?: string;
  profile?: Profile;
  class?: Class;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  description?: string;
  credit_hours: number;
  is_active: boolean;
}

export interface Exam {
  id: string;
  name: string;
  exam_type: string;
  class_id?: string;
  subject_id?: string;
  teacher_id?: string;
  date?: string;
  total_marks: number;
  pass_marks: number;
  is_published: boolean;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
  };
}

// Express augmentation
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: UserRole;
        email: string;
      };
    }
  }
}
