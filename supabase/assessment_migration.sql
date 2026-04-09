-- ============================================================
-- PULSE SCHOOL SUITE - Assessment & Reports Migration
-- Run this in Supabase SQL Editor AFTER the main schema.sql
-- ============================================================

-- ============================================================
-- ASSESSMENT MARKS
-- One row per student per subject per term per year.
-- Teachers fill this in. Admin + the filling teacher can see it.
-- ============================================================
CREATE TABLE IF NOT EXISTS assessment_marks (
  id              UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  student_id      UUID REFERENCES students(id)  ON DELETE CASCADE NOT NULL,
  class_id        UUID REFERENCES classes(id)   ON DELETE CASCADE NOT NULL,
  subject_id      UUID REFERENCES subjects(id)  ON DELETE CASCADE NOT NULL,
  teacher_id      UUID REFERENCES teachers(id)  ON DELETE CASCADE NOT NULL,
  academic_year   VARCHAR(20) NOT NULL DEFAULT '2024/2025',
  term            VARCHAR(20) NOT NULL DEFAULT 'Term 1',
  midterm_marks   DECIMAL(8,2),
  midterm_total   DECIMAL(8,2) DEFAULT 100,
  endterm_marks   DECIMAL(8,2),
  endterm_total   DECIMAL(8,2) DEFAULT 100,
  final_marks     DECIMAL(8,2) DEFAULT 0,
  final_total     DECIMAL(8,2) DEFAULT 200,
  grade           VARCHAR(5),
  remarks         TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (student_id, subject_id, term, academic_year)
);

-- Auto compute final_marks on insert/update
CREATE OR REPLACE FUNCTION compute_final_marks()
RETURNS TRIGGER AS $$
BEGIN
  NEW.final_marks := COALESCE(NEW.midterm_marks, 0) + COALESCE(NEW.endterm_marks, 0);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER assessment_marks_compute
  BEFORE INSERT OR UPDATE ON assessment_marks
  FOR EACH ROW EXECUTE FUNCTION compute_final_marks();

CREATE TRIGGER assessment_marks_updated_at
  BEFORE UPDATE ON assessment_marks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- TERM REPORTS
-- One row per student per term per year.
-- ============================================================
CREATE TABLE IF NOT EXISTS term_reports (
  id                    UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  student_id            UUID REFERENCES students(id)  ON DELETE CASCADE NOT NULL,
  class_id              UUID REFERENCES classes(id)   ON DELETE CASCADE NOT NULL,
  academic_year         VARCHAR(20) NOT NULL DEFAULT '2024/2025',
  term                  VARCHAR(20) NOT NULL DEFAULT 'Term 1',
  total_marks_obtained  DECIMAL(10,2) DEFAULT 0,
  total_marks_possible  DECIMAL(10,2) DEFAULT 0,
  percentage            DECIMAL(5,2)  DEFAULT 0,
  overall_grade         VARCHAR(5),
  position_in_class     INTEGER,
  class_size            INTEGER,
  class_teacher_comment TEXT,
  head_teacher_comment  TEXT,
  generated_by          UUID REFERENCES profiles(id),
  generated_at          TIMESTAMPTZ DEFAULT NOW(),
  is_published          BOOLEAN DEFAULT FALSE,
  created_at            TIMESTAMPTZ DEFAULT NOW(),
  updated_at            TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (student_id, term, academic_year)
);

CREATE TRIGGER term_reports_updated_at
  BEFORE UPDATE ON term_reports
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
ALTER TABLE assessment_marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE term_reports      ENABLE ROW LEVEL SECURITY;

-- assessment_marks: admin sees all; teacher sees only rows they entered
CREATE POLICY "assessment_marks_select"
  ON assessment_marks FOR SELECT TO authenticated
  USING (
    is_admin()
    OR EXISTS (
      SELECT 1 FROM teachers t
      WHERE t.id = assessment_marks.teacher_id
        AND t.profile_id = auth.uid()
    )
  );

CREATE POLICY "assessment_marks_insert"
  ON assessment_marks FOR INSERT TO authenticated
  WITH CHECK (
    is_admin()
    OR EXISTS (
      SELECT 1 FROM teachers t
      WHERE t.id = assessment_marks.teacher_id
        AND t.profile_id = auth.uid()
    )
  );

CREATE POLICY "assessment_marks_update"
  ON assessment_marks FOR UPDATE TO authenticated
  USING (
    is_admin()
    OR EXISTS (
      SELECT 1 FROM teachers t
      WHERE t.id = assessment_marks.teacher_id
        AND t.profile_id = auth.uid()
    )
  );

CREATE POLICY "assessment_marks_delete"
  ON assessment_marks FOR DELETE TO authenticated
  USING (
    is_admin()
    OR EXISTS (
      SELECT 1 FROM teachers t
      WHERE t.id = assessment_marks.teacher_id
        AND t.profile_id = auth.uid()
    )
  );

-- term_reports: admin sees all; teachers see reports for students they assessed
CREATE POLICY "term_reports_select"
  ON term_reports FOR SELECT TO authenticated
  USING (
    is_admin()
    OR (
      get_user_role() = 'teacher'
      AND EXISTS (
        SELECT 1 FROM assessment_marks am
          JOIN teachers t ON t.id = am.teacher_id
        WHERE am.student_id   = term_reports.student_id
          AND am.term         = term_reports.term
          AND am.academic_year = term_reports.academic_year
          AND t.profile_id    = auth.uid()
        LIMIT 1
      )
    )
  );

CREATE POLICY "term_reports_write"
  ON term_reports FOR ALL TO authenticated
  USING (
    is_admin()
    OR get_user_role() = 'teacher'
  );
