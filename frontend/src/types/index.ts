export type UserRole = 'admin' | 'teacher' | 'student' | 'parent'

export interface Profile {
  id: string
  role: UserRole
  first_name: string
  last_name: string
  email: string
  phone?: string
  gender?: string
  date_of_birth?: string
  address?: string
  avatar_url?: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Institution {
  id: string
  name: string
  tagline?: string
  logo_url?: string
  address?: string
  phone?: string
  email?: string
  website?: string
  established_year?: number
  motto?: string
  principal_name?: string
  academic_year: string
  currency: string
  timezone: string
}

export interface Class {
  id: string
  name: string
  section?: string
  grade_level?: number
  academic_year?: string
  class_teacher_id?: string
  room_number?: string
  max_students: number
  is_active: boolean
  class_teacher?: Pick<Profile, 'first_name' | 'last_name'>
}

export interface Subject {
  id: string
  name: string
  code: string
  description?: string
  credit_hours: number
  is_active: boolean
}

export interface Teacher {
  id: string
  profile_id: string
  employee_id?: string
  department?: string
  qualification?: string
  specialization?: string
  hire_date?: string
  salary?: number
  is_active: boolean
  profile: Profile
}

export interface Student {
  id: string
  profile_id: string
  student_id?: string
  class_id?: string
  admission_date?: string
  admission_number?: string
  blood_group?: string
  emergency_contact_name?: string
  emergency_contact_phone?: string
  is_active: boolean
  profile: Profile
  class?: Class
}

export interface Parent {
  id: string
  profile_id: string
  occupation?: string
  profile: Profile
}

export interface Exam {
  id: string
  name: string
  exam_type: 'quiz' | 'midterm' | 'final' | 'assignment' | 'project'
  class_id?: string
  subject_id?: string
  teacher_id?: string
  date?: string
  start_time?: string
  end_time?: string
  total_marks: number
  pass_marks: number
  instructions?: string
  academic_year?: string
  is_published: boolean
  class?: Class
  subject?: Subject
}

export interface ExamResult {
  id: string
  exam_id: string
  student_id: string
  marks_obtained?: number
  grade?: string
  remarks?: string
  is_absent: boolean
  exam?: Exam
  student?: Student
}

export interface FeeStructure {
  id: string
  name: string
  class_id?: string
  amount: number
  due_date?: string
  academic_year?: string
  term?: string
  description?: string
  is_active: boolean
  class?: Class
}

export interface FeePayment {
  id: string
  student_id: string
  fee_structure_id?: string
  amount_paid: number
  payment_date: string
  payment_method: string
  reference_number?: string
  status: 'pending' | 'paid' | 'overdue' | 'partial'
  notes?: string
  student?: Student
  fee_structure?: FeeStructure
}

export interface Book {
  id: string
  title: string
  author?: string
  isbn?: string
  category?: string
  publisher?: string
  publish_year?: number
  total_copies: number
  available_copies: number
  location?: string
  description?: string
  status: 'available' | 'borrowed' | 'reserved' | 'lost'
}

export interface BookBorrowing {
  id: string
  book_id: string
  borrower_id: string
  borrow_date: string
  due_date?: string
  return_date?: string
  fine_amount: number
  is_returned: boolean
  book?: Book
  borrower?: Profile
}

export interface Announcement {
  id: string
  title: string
  content: string
  author_id: string
  target_roles: UserRole[]
  target_class_id?: string
  is_published: boolean
  publish_date: string
  expire_date?: string
  author?: Profile
}

export interface Message {
  id: string
  sender_id: string
  recipient_id: string
  subject?: string
  content: string
  status: 'sent' | 'delivered' | 'read'
  is_read: boolean
  parent_message_id?: string
  created_at: string
  sender?: Profile
  recipient?: Profile
}

export interface Notification {
  id: string
  user_id: string
  title: string
  message: string
  type: 'info' | 'warning' | 'success' | 'alert'
  is_read: boolean
  action_url?: string
  created_at: string
}

export interface Event {
  id: string
  title: string
  description?: string
  start_date: string
  end_date?: string
  location?: string
  event_type?: string
  target_roles: UserRole[]
  is_active: boolean
}

export interface Timetable {
  id: string
  class_id: string
  subject_id: string
  teacher_id?: string
  day: string
  start_time: string
  end_time: string
  room_number?: string
  subject?: Subject
  teacher?: Teacher
}

export interface Invitation {
  id: string
  email: string
  role: UserRole
  token: string
  is_used: boolean
  expires_at: string
  created_at: string
}

export interface DashboardStats {
  students: number
  teachers: number
  classes: number
  books: number
  announcements: number
  upcoming_events: Event[]
  monthly_revenue: number
}

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  message?: string
  meta?: { total?: number; page?: number; limit?: number }
}
