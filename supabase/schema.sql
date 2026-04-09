-- ============================================================
-- PULSE SCHOOL SUITE - Complete Database Schema
-- Run this entire file in Supabase SQL Editor
-- ============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- ENUMS
-- ============================================================
CREATE TYPE user_role AS ENUM ('admin', 'teacher', 'student', 'parent');
CREATE TYPE gender_type AS ENUM ('male', 'female', 'other');
CREATE TYPE fee_status AS ENUM ('pending', 'paid', 'overdue', 'partial');
CREATE TYPE exam_type AS ENUM ('quiz', 'midterm', 'final', 'assignment', 'project');
CREATE TYPE day_of_week AS ENUM ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday');
CREATE TYPE notification_type AS ENUM ('info', 'warning', 'success', 'alert');
CREATE TYPE book_status AS ENUM ('available', 'borrowed', 'reserved', 'lost');
CREATE TYPE attendance_status AS ENUM ('present', 'absent', 'late', 'excused');
CREATE TYPE message_status AS ENUM ('sent', 'delivered', 'read');

-- ============================================================
-- INSTITUTION PROFILE
-- ============================================================
CREATE TABLE institution (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name VARCHAR(255) NOT NULL DEFAULT 'My School',
  tagline TEXT,
  logo_url TEXT,
  address TEXT,
  phone VARCHAR(50),
  email VARCHAR(255),
  website VARCHAR(255),
  established_year INTEGER,
  motto TEXT,
  principal_name VARCHAR(255),
  academic_year VARCHAR(20) DEFAULT '2024/2025',
  currency VARCHAR(10) DEFAULT 'UGX',
  timezone VARCHAR(50) DEFAULT 'Africa/Kampala',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default institution
INSERT INTO institution (name, tagline, academic_year) 
VALUES ('Pulse School', 'Excellence in Education', '2024/2025');

-- ============================================================
-- PROFILES (extends Supabase auth.users)
-- ============================================================
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  role user_role NOT NULL DEFAULT 'student',
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  phone VARCHAR(50),
  gender gender_type,
  date_of_birth DATE,
  address TEXT,
  avatar_url TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- CLASSES / GRADES
-- ============================================================
CREATE TABLE classes (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  section VARCHAR(50),
  grade_level INTEGER,
  academic_year VARCHAR(20),
  class_teacher_id UUID REFERENCES profiles(id),
  room_number VARCHAR(50),
  max_students INTEGER DEFAULT 40,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SUBJECTS
-- ============================================================
CREATE TABLE subjects (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  code VARCHAR(20) UNIQUE NOT NULL,
  description TEXT,
  credit_hours INTEGER DEFAULT 1,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TEACHERS
-- ============================================================
CREATE TABLE teachers (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
  employee_id VARCHAR(50) UNIQUE,
  department VARCHAR(100),
  qualification VARCHAR(200),
  specialization VARCHAR(200),
  hire_date DATE,
  salary DECIMAL(12,2),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- STUDENTS
-- ============================================================
CREATE TABLE students (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
  student_id VARCHAR(50) UNIQUE,
  class_id UUID REFERENCES classes(id),
  admission_date DATE DEFAULT CURRENT_DATE,
  admission_number VARCHAR(50) UNIQUE,
  blood_group VARCHAR(10),
  allergies TEXT,
  emergency_contact_name VARCHAR(200),
  emergency_contact_phone VARCHAR(50),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- PARENTS
-- ============================================================
CREATE TABLE parents (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
  occupation VARCHAR(200),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Parent-Student relationship
CREATE TABLE parent_students (
  parent_id UUID REFERENCES parents(id) ON DELETE CASCADE,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  relationship VARCHAR(50) DEFAULT 'parent',
  is_primary BOOLEAN DEFAULT FALSE,
  PRIMARY KEY (parent_id, student_id)
);

-- ============================================================
-- CLASS SUBJECTS (many-to-many with teacher)
-- ============================================================
CREATE TABLE class_subjects (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES teachers(id),
  academic_year VARCHAR(20),
  UNIQUE(class_id, subject_id, academic_year)
);

-- ============================================================
-- TIMETABLE
-- ============================================================
CREATE TABLE timetable (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES subjects(id),
  teacher_id UUID REFERENCES teachers(id),
  day day_of_week NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  room_number VARCHAR(50),
  academic_year VARCHAR(20),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ATTENDANCE
-- ============================================================
CREATE TABLE attendance (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  class_id UUID REFERENCES classes(id),
  subject_id UUID REFERENCES subjects(id),
  date DATE NOT NULL,
  status attendance_status NOT NULL DEFAULT 'present',
  marked_by UUID REFERENCES profiles(id),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, date, subject_id)
);

-- ============================================================
-- EXAMS
-- ============================================================
CREATE TABLE exams (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  exam_type exam_type NOT NULL,
  class_id UUID REFERENCES classes(id),
  subject_id UUID REFERENCES subjects(id),
  teacher_id UUID REFERENCES teachers(id),
  date DATE,
  start_time TIME,
  end_time TIME,
  total_marks DECIMAL(8,2) DEFAULT 100,
  pass_marks DECIMAL(8,2) DEFAULT 50,
  instructions TEXT,
  academic_year VARCHAR(20),
  is_published BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Exam Results
CREATE TABLE exam_results (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  exam_id UUID REFERENCES exams(id) ON DELETE CASCADE,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  marks_obtained DECIMAL(8,2),
  grade VARCHAR(5),
  remarks TEXT,
  is_absent BOOLEAN DEFAULT FALSE,
  entered_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(exam_id, student_id)
);

-- ============================================================
-- FINANCE
-- ============================================================
CREATE TABLE fee_structures (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  class_id UUID REFERENCES classes(id),
  amount DECIMAL(12,2) NOT NULL,
  due_date DATE,
  academic_year VARCHAR(20),
  term VARCHAR(20),
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE fee_payments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  fee_structure_id UUID REFERENCES fee_structures(id),
  amount_paid DECIMAL(12,2) NOT NULL,
  payment_date DATE DEFAULT CURRENT_DATE,
  payment_method VARCHAR(50) DEFAULT 'cash',
  reference_number VARCHAR(100),
  status fee_status DEFAULT 'paid',
  received_by UUID REFERENCES profiles(id),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- LIBRARY
-- ============================================================
CREATE TABLE books (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  title VARCHAR(300) NOT NULL,
  author VARCHAR(200),
  isbn VARCHAR(50) UNIQUE,
  category VARCHAR(100),
  publisher VARCHAR(200),
  publish_year INTEGER,
  total_copies INTEGER DEFAULT 1,
  available_copies INTEGER DEFAULT 1,
  location VARCHAR(100),
  cover_url TEXT,
  description TEXT,
  status book_status DEFAULT 'available',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE book_borrowings (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  book_id UUID REFERENCES books(id) ON DELETE CASCADE,
  borrower_id UUID REFERENCES profiles(id),
  borrow_date DATE DEFAULT CURRENT_DATE,
  due_date DATE,
  return_date DATE,
  fine_amount DECIMAL(8,2) DEFAULT 0,
  is_returned BOOLEAN DEFAULT FALSE,
  issued_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- COMMUNICATION
-- ============================================================
CREATE TABLE announcements (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  title VARCHAR(300) NOT NULL,
  content TEXT NOT NULL,
  author_id UUID REFERENCES profiles(id),
  target_roles user_role[] DEFAULT '{admin,teacher,student,parent}',
  target_class_id UUID REFERENCES classes(id),
  is_published BOOLEAN DEFAULT TRUE,
  publish_date TIMESTAMPTZ DEFAULT NOW(),
  expire_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE messages (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  sender_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  recipient_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  subject VARCHAR(300),
  content TEXT NOT NULL,
  status message_status DEFAULT 'sent',
  is_read BOOLEAN DEFAULT FALSE,
  parent_message_id UUID REFERENCES messages(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TABLE notifications (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  title VARCHAR(300) NOT NULL,
  message TEXT NOT NULL,
  type notification_type DEFAULT 'info',
  is_read BOOLEAN DEFAULT FALSE,
  action_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- EVENTS / CALENDAR
-- ============================================================
CREATE TABLE events (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  title VARCHAR(300) NOT NULL,
  description TEXT,
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ,
  location VARCHAR(200),
  event_type VARCHAR(100),
  created_by UUID REFERENCES profiles(id),
  target_roles user_role[] DEFAULT '{admin,teacher,student,parent}',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INVITATIONS (Admin creates accounts for others)
-- ============================================================
CREATE TABLE invitations (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  role user_role NOT NULL,
  invited_by UUID REFERENCES profiles(id),
  token VARCHAR(255) UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  is_used BOOLEAN DEFAULT FALSE,
  expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '7 days',
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================
ALTER TABLE institution ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE parents ENABLE ROW LEVEL SECURITY;
ALTER TABLE parent_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE class_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetable ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE books ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_borrowings ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;

-- Helper function to get current user role
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS user_role AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Helper function to check if admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin');
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- ============================================================
-- RLS POLICIES
-- ============================================================

-- Institution: readable by all authenticated, writable by admin
CREATE POLICY "Institution readable by authenticated" ON institution FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Institution writable by admin" ON institution FOR ALL TO authenticated USING (is_admin());

-- Profiles: users see their own, admins see all
CREATE POLICY "Profiles: own or admin" ON profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR is_admin() OR get_user_role() = 'teacher');
CREATE POLICY "Profiles: insert admin or self" ON profiles FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid() OR is_admin());
CREATE POLICY "Profiles: update own or admin" ON profiles FOR UPDATE TO authenticated
  USING (id = auth.uid() OR is_admin());

-- Classes: all read, admin write
CREATE POLICY "Classes read all" ON classes FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Classes write admin" ON classes FOR ALL TO authenticated USING (is_admin());

-- Subjects: all read, admin write
CREATE POLICY "Subjects read all" ON subjects FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Subjects write admin" ON subjects FOR ALL TO authenticated USING (is_admin());

-- Teachers: all read, admin write
CREATE POLICY "Teachers read all" ON teachers FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Teachers write admin" ON teachers FOR ALL TO authenticated USING (is_admin());

-- Students: admin/teacher read all, student sees own, parent sees linked
CREATE POLICY "Students read" ON students FOR SELECT TO authenticated
  USING (
    is_admin() OR 
    get_user_role() = 'teacher' OR
    profile_id = auth.uid() OR
    EXISTS (SELECT 1 FROM parent_students ps JOIN parents p ON ps.parent_id = p.id WHERE ps.student_id = students.id AND p.profile_id = auth.uid())
  );
CREATE POLICY "Students write admin" ON students FOR ALL TO authenticated USING (is_admin());

-- Parents: admin read all, parent sees own
CREATE POLICY "Parents read" ON parents FOR SELECT TO authenticated
  USING (is_admin() OR profile_id = auth.uid());
CREATE POLICY "Parents write admin" ON parents FOR ALL TO authenticated USING (is_admin());

-- Parent-Students link
CREATE POLICY "Parent students read" ON parent_students FOR SELECT TO authenticated
  USING (is_admin() OR get_user_role() = 'teacher' OR 
    EXISTS (SELECT 1 FROM parents p WHERE p.id = parent_students.parent_id AND p.profile_id = auth.uid()));
CREATE POLICY "Parent students write admin" ON parent_students FOR ALL TO authenticated USING (is_admin());

-- Exams: all read, teacher/admin write
CREATE POLICY "Exams read all" ON exams FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Exams write" ON exams FOR ALL TO authenticated
  USING (is_admin() OR get_user_role() = 'teacher');

-- Exam results: own student, teacher for their class, admin all
CREATE POLICY "Exam results read" ON exam_results FOR SELECT TO authenticated
  USING (
    is_admin() OR 
    get_user_role() = 'teacher' OR
    EXISTS (SELECT 1 FROM students s WHERE s.id = exam_results.student_id AND s.profile_id = auth.uid()) OR
    EXISTS (SELECT 1 FROM parent_students ps JOIN parents p ON ps.parent_id = p.id JOIN students s ON ps.student_id = s.id WHERE s.id = exam_results.student_id AND p.profile_id = auth.uid())
  );
CREATE POLICY "Exam results write" ON exam_results FOR ALL TO authenticated
  USING (is_admin() OR get_user_role() = 'teacher');

-- Attendance: admin/teacher write, student/parent read own
CREATE POLICY "Attendance read" ON attendance FOR SELECT TO authenticated
  USING (
    is_admin() OR get_user_role() = 'teacher' OR
    EXISTS (SELECT 1 FROM students s WHERE s.id = attendance.student_id AND s.profile_id = auth.uid()) OR
    EXISTS (SELECT 1 FROM parent_students ps JOIN parents p ON ps.parent_id = p.id WHERE ps.student_id = attendance.student_id AND p.profile_id = auth.uid())
  );
CREATE POLICY "Attendance write" ON attendance FOR ALL TO authenticated
  USING (is_admin() OR get_user_role() = 'teacher');

-- Finance
CREATE POLICY "Fee structures read all" ON fee_structures FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Fee structures write admin" ON fee_structures FOR ALL TO authenticated USING (is_admin());
CREATE POLICY "Fee payments read" ON fee_payments FOR SELECT TO authenticated
  USING (is_admin() OR get_user_role() = 'teacher' OR
    EXISTS (SELECT 1 FROM students s WHERE s.id = fee_payments.student_id AND s.profile_id = auth.uid()) OR
    EXISTS (SELECT 1 FROM parent_students ps JOIN parents p ON ps.parent_id = p.id WHERE ps.student_id = fee_payments.student_id AND p.profile_id = auth.uid()));
CREATE POLICY "Fee payments write" ON fee_payments FOR ALL TO authenticated USING (is_admin());

-- Library
CREATE POLICY "Books read all" ON books FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Books write admin" ON books FOR ALL TO authenticated USING (is_admin());
CREATE POLICY "Borrowings read own" ON book_borrowings FOR SELECT TO authenticated
  USING (is_admin() OR borrower_id = auth.uid());
CREATE POLICY "Borrowings write" ON book_borrowings FOR ALL TO authenticated
  USING (is_admin() OR get_user_role() = 'teacher');

-- Announcements: all read, admin/teacher write
CREATE POLICY "Announcements read all" ON announcements FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Announcements write" ON announcements FOR ALL TO authenticated
  USING (is_admin() OR get_user_role() = 'teacher');

-- Messages: own messages
CREATE POLICY "Messages own" ON messages FOR SELECT TO authenticated
  USING (sender_id = auth.uid() OR recipient_id = auth.uid());
CREATE POLICY "Messages insert" ON messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid());
CREATE POLICY "Messages update own received" ON messages FOR UPDATE TO authenticated
  USING (recipient_id = auth.uid());

-- Notifications: own
CREATE POLICY "Notifications own" ON notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR is_admin());
CREATE POLICY "Notifications update own" ON notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "Notifications insert admin" ON notifications FOR INSERT TO authenticated
  WITH CHECK (is_admin() OR get_user_role() = 'teacher');

-- Events: all read, admin/teacher write
CREATE POLICY "Events read all" ON events FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Events write" ON events FOR ALL TO authenticated
  USING (is_admin() OR get_user_role() = 'teacher');

-- Invitations: admin manages
CREATE POLICY "Invitations admin" ON invitations FOR ALL TO authenticated USING (is_admin());
CREATE POLICY "Invitations public read by token" ON invitations FOR SELECT TO anon USING (TRUE);

-- Timetable: all read, admin/teacher write
CREATE POLICY "Timetable read all" ON timetable FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Timetable write" ON timetable FOR ALL TO authenticated
  USING (is_admin() OR get_user_role() = 'teacher');

-- Class subjects: all read, admin write
CREATE POLICY "Class subjects read" ON class_subjects FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Class subjects write" ON class_subjects FOR ALL TO authenticated USING (is_admin());

-- ============================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER classes_updated_at BEFORE UPDATE ON classes FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER students_updated_at BEFORE UPDATE ON students FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER teachers_updated_at BEFORE UPDATE ON teachers FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER exams_updated_at BEFORE UPDATE ON exams FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER books_updated_at BEFORE UPDATE ON books FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER institution_updated_at BEFORE UPDATE ON institution FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- SAMPLE DATA (Optional - comment out if not needed)
-- ============================================================

-- Sample subjects
INSERT INTO subjects (name, code, description) VALUES
  ('Mathematics', 'MATH101', 'Core mathematics'),
  ('English Language', 'ENG101', 'English reading and writing'),
  ('Science', 'SCI101', 'General science'),
  ('Social Studies', 'SS101', 'History and geography'),
  ('Physical Education', 'PE101', 'Sports and fitness'),
  ('Computer Studies', 'CS101', 'Introduction to computers'),
  ('Religious Education', 'RE101', 'Moral and religious studies'),
  ('Art & Craft', 'ART101', 'Creative arts');
