import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdmin, requireAdminOrTeacher } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

// ─── helper: letter grade from percentage ────────────────────────────────────
function letterGrade(pct: number): string {
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 50) return 'D';
  if (pct >= 40) return 'E';
  return 'F';
}

// ─────────────────────────────────────────────────────────────────────────────
// ASSESSMENT MARKS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/assessment/marks
 * Query params: class_id, subject_id, term, academic_year
 * Admin: sees everything matching filters.
 * Teacher: sees only rows where teacher_id = their teacher record.
 */
router.get('/marks', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { class_id, subject_id, term, academic_year } = req.query;

    // If teacher, resolve their teacher record id first
    let teacherRecordId: string | null = null;
    if (req.user!.role === 'teacher') {
      const { data: teacherRec, error: tErr } = await supabaseAdmin
        .from('teachers')
        .select('id')
        .eq('profile_id', req.user!.id)
        .single();
      if (tErr || !teacherRec) {
        res.status(403).json({ success: false, error: 'Teacher record not found for this account' } as ApiResponse);
        return;
      }
      teacherRecordId = teacherRec.id;
    }

    let query = supabaseAdmin
      .from('assessment_marks')
      .select(`
        *,
        student:students(
          id,
          student_id,
          admission_number,
          profile:profiles(first_name, last_name)
        ),
        subject:subjects(id, name, code),
        class:classes(id, name, section),
        teacher:teachers(id, profile:profiles(first_name, last_name))
      `)
      .order('created_at', { ascending: false });

    if (class_id)      query = query.eq('class_id', class_id as string);
    if (subject_id)    query = query.eq('subject_id', subject_id as string);
    if (term)          query = query.eq('term', term as string);
    if (academic_year) query = query.eq('academic_year', academic_year as string);

    // Restrict teacher to their own entries
    if (teacherRecordId) {
      query = query.eq('teacher_id', teacherRecordId);
    }

    const { data, error } = await query;
    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    res.json({ success: true, data } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch assessment marks' } as ApiResponse);
  }
});

/**
 * GET /api/assessment/marks/class/:classId
 * Returns all marks for every student in a class for a given term/year,
 * grouped by student for easy table display.
 * Used by teacher when filling in marks for their class.
 */
router.get('/marks/class/:classId', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { classId } = req.params;
    const { term = 'Term 1', academic_year = '2024/2025', subject_id } = req.query;

    // Fetch all students in the class
    const { data: students, error: sErr } = await supabaseAdmin
      .from('students')
      .select('id, student_id, admission_number, profile:profiles(first_name, last_name)')
      .eq('class_id', classId)
      .eq('is_active', true)
      .order('created_at');

    if (sErr) {
      res.status(400).json({ success: false, error: sErr.message } as ApiResponse);
      return;
    }

    // Fetch existing marks for these students
    let marksQuery = supabaseAdmin
      .from('assessment_marks')
      .select(`*, subject:subjects(id, name, code)`)
      .eq('class_id', classId)
      .eq('term', term as string)
      .eq('academic_year', academic_year as string);

    if (subject_id) marksQuery = marksQuery.eq('subject_id', subject_id as string);

    // If teacher, restrict to their entries only
    if (req.user!.role === 'teacher') {
      const { data: teacherRec } = await supabaseAdmin
        .from('teachers')
        .select('id')
        .eq('profile_id', req.user!.id)
        .single();
      if (teacherRec) marksQuery = marksQuery.eq('teacher_id', teacherRec.id);
    }

    const { data: marks, error: mErr } = await marksQuery;
    if (mErr) {
      res.status(400).json({ success: false, error: mErr.message } as ApiResponse);
      return;
    }

    // Build a lookup: student_id + subject_id => mark row
    const markMap: Record<string, any> = {};
    for (const m of (marks || [])) {
      markMap[`${m.student_id}__${m.subject_id}`] = m;
    }

    res.json({
      success: true,
      data: { students, marks, markMap: null },   // send raw arrays; client builds markMap
    } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch class marks' } as ApiResponse);
  }
});

/**
 * POST /api/assessment/marks
 * Save (upsert) marks for one student/subject/term.
 * Teacher can only save if teacher_id matches their record.
 */
router.post('/marks', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      student_id, class_id, subject_id,
      academic_year, term,
      midterm_marks, midterm_total,
      endterm_marks, endterm_total,
      final_total, remarks,
    } = req.body;

    if (!student_id || !class_id || !subject_id || !academic_year || !term) {
      res.status(400).json({ success: false, error: 'student_id, class_id, subject_id, academic_year and term are required' } as ApiResponse);
      return;
    }

    // Resolve teacher_id from the logged-in profile
    let teacher_id: string;
    if (req.user!.role === 'admin') {
      // Admin must supply teacher_id explicitly or we auto-resolve if available
      if (req.body.teacher_id) {
        teacher_id = req.body.teacher_id;
      } else {
        res.status(400).json({ success: false, error: 'Admin must supply teacher_id when entering marks' } as ApiResponse);
        return;
      }
    } else {
      const { data: teacherRec, error: tErr } = await supabaseAdmin
        .from('teachers')
        .select('id')
        .eq('profile_id', req.user!.id)
        .single();
      if (tErr || !teacherRec) {
        res.status(403).json({ success: false, error: 'No teacher record found for your account' } as ApiResponse);
        return;
      }
      teacher_id = teacherRec.id;
    }

    // Compute final marks and grade
    const midterm  = midterm_marks  != null ? Number(midterm_marks)  : null;
    const endterm  = endterm_marks  != null ? Number(endterm_marks)  : null;
    const ftotal   = final_total    != null ? Number(final_total)    : 200;
    const finalM   = (midterm ?? 0) + (endterm ?? 0);
    const pct      = ftotal > 0 ? (finalM / ftotal) * 100 : 0;
    const grade    = letterGrade(pct);

    const payload = {
      student_id,
      class_id,
      subject_id,
      teacher_id,
      academic_year,
      term,
      midterm_marks:  midterm,
      midterm_total:  midterm_total  != null ? Number(midterm_total)  : 100,
      endterm_marks:  endterm,
      endterm_total:  endterm_total  != null ? Number(endterm_total)  : 100,
      final_marks:    finalM,
      final_total:    ftotal,
      grade,
      remarks: remarks || null,
    };

    const { data, error } = await supabaseAdmin
      .from('assessment_marks')
      .upsert(payload, { onConflict: 'student_id,subject_id,term,academic_year' })
      .select(`
        *,
        student:students(id, profile:profiles(first_name, last_name)),
        subject:subjects(name, code)
      `)
      .single();

    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    res.status(201).json({ success: true, data, message: 'Marks saved successfully' } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to save marks' } as ApiResponse);
  }
});

/**
 * POST /api/assessment/marks/bulk
 * Save marks for multiple students at once (same subject/term/year).
 * Body: { class_id, subject_id, teacher_id?, academic_year, term, rows: [...] }
 * rows: [{ student_id, midterm_marks, midterm_total, endterm_marks, endterm_total, final_total, remarks }]
 */
router.post('/marks/bulk', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { class_id, subject_id, academic_year, term, rows } = req.body;

    if (!class_id || !subject_id || !academic_year || !term || !Array.isArray(rows) || rows.length === 0) {
      res.status(400).json({ success: false, error: 'class_id, subject_id, academic_year, term, and rows[] are required' } as ApiResponse);
      return;
    }

    // Resolve teacher_id
    let teacher_id: string;
    if (req.user!.role === 'admin') {
      if (!req.body.teacher_id) {
        res.status(400).json({ success: false, error: 'Admin must supply teacher_id' } as ApiResponse);
        return;
      }
      teacher_id = req.body.teacher_id;
    } else {
      const { data: teacherRec, error: tErr } = await supabaseAdmin
        .from('teachers')
        .select('id')
        .eq('profile_id', req.user!.id)
        .single();
      if (tErr || !teacherRec) {
        res.status(403).json({ success: false, error: 'No teacher record found for your account' } as ApiResponse);
        return;
      }
      teacher_id = teacherRec.id;
    }

    const records = rows.map((r: any) => {
      const midterm  = r.midterm_marks  != null ? Number(r.midterm_marks)  : null;
      const endterm  = r.endterm_marks  != null ? Number(r.endterm_marks)  : null;
      const ftotal   = r.final_total    != null ? Number(r.final_total)    : 200;
      const finalM   = (midterm ?? 0) + (endterm ?? 0);
      const pct      = ftotal > 0 ? (finalM / ftotal) * 100 : 0;
      const grade    = letterGrade(pct);

      return {
        student_id:    r.student_id,
        class_id,
        subject_id,
        teacher_id,
        academic_year,
        term,
        midterm_marks:  midterm,
        midterm_total:  r.midterm_total  != null ? Number(r.midterm_total)  : 100,
        endterm_marks:  endterm,
        endterm_total:  r.endterm_total  != null ? Number(r.endterm_total)  : 100,
        final_marks:    finalM,
        final_total:    ftotal,
        grade,
        remarks:        r.remarks || null,
      };
    });

    const { data, error } = await supabaseAdmin
      .from('assessment_marks')
      .upsert(records, { onConflict: 'student_id,subject_id,term,academic_year' })
      .select();

    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    res.json({ success: true, data, message: `${data?.length || 0} records saved` } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to save bulk marks' } as ApiResponse);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// TERM REPORTS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/assessment/reports
 * Query: class_id, term, academic_year
 * Returns all term reports for a class/term.
 */
router.get('/reports', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { class_id, term, academic_year } = req.query;

    let query = supabaseAdmin
      .from('term_reports')
      .select(`
        *,
        student:students(
          id,
          student_id,
          admission_number,
          profile:profiles(first_name, last_name)
        ),
        class:classes(name, section)
      `)
      .order('position_in_class', { ascending: true, nullsFirst: false });

    if (class_id)      query = query.eq('class_id', class_id as string);
    if (term)          query = query.eq('term', term as string);
    if (academic_year) query = query.eq('academic_year', academic_year as string);

    const { data, error } = await query;
    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    res.json({ success: true, data } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch reports' } as ApiResponse);
  }
});

/**
 * GET /api/assessment/reports/student/:studentId
 * All term reports for a single student across all terms/years.
 */
router.get('/reports/student/:studentId', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { data, error } = await supabaseAdmin
      .from('term_reports')
      .select(`*, class:classes(name, section)`)
      .eq('student_id', req.params.studentId)
      .order('academic_year')
      .order('term');

    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    res.json({ success: true, data } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch student reports' } as ApiResponse);
  }
});

/**
 * GET /api/assessment/reports/:studentId/detail
 * Full report detail: term report + all assessment_marks for that student/term/year.
 */
router.get('/reports/:studentId/detail', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { term, academic_year } = req.query;
    const { studentId } = req.params;

    if (!term || !academic_year) {
      res.status(400).json({ success: false, error: 'term and academic_year are required' } as ApiResponse);
      return;
    }

    const [reportRes, marksRes, studentRes] = await Promise.all([
      supabaseAdmin
        .from('term_reports')
        .select(`*, class:classes(name, section)`)
        .eq('student_id', studentId)
        .eq('term', term as string)
        .eq('academic_year', academic_year as string)
        .maybeSingle(),

      supabaseAdmin
        .from('assessment_marks')
        .select(`
          *,
          subject:subjects(name, code),
          teacher:teachers(profile:profiles(first_name, last_name))
        `)
        .eq('student_id', studentId)
        .eq('term', term as string)
        .eq('academic_year', academic_year as string)
        .order('created_at'),

      supabaseAdmin
        .from('students')
        .select(`
          id, student_id, admission_number,
          profile:profiles(first_name, last_name, email),
          class:classes(name, section, academic_year)
        `)
        .eq('id', studentId)
        .single(),
    ]);

    if (studentRes.error) {
      res.status(404).json({ success: false, error: 'Student not found' } as ApiResponse);
      return;
    }

    res.json({
      success: true,
      data: {
        student:  studentRes.data,
        report:   reportRes.data,
        marks:    marksRes.data || [],
      },
    } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch report detail' } as ApiResponse);
  }
});

/**
 * POST /api/assessment/reports/generate
 * Generate (or re-generate) term reports for all students in a class/term.
 * Reads all assessment_marks for that class/term/year, sums them up,
 * computes percentage + position, upserts into term_reports.
 * Only admin or teacher can trigger this.
 */
router.post('/reports/generate', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { class_id, term, academic_year } = req.body;

    if (!class_id || !term || !academic_year) {
      res.status(400).json({ success: false, error: 'class_id, term, and academic_year are required' } as ApiResponse);
      return;
    }

    // Fetch all students in the class
    const { data: students, error: sErr } = await supabaseAdmin
      .from('students')
      .select('id')
      .eq('class_id', class_id)
      .eq('is_active', true);

    if (sErr || !students || students.length === 0) {
      res.status(400).json({ success: false, error: 'No active students found in this class' } as ApiResponse);
      return;
    }

    // Fetch all assessment marks for this class/term/year
    const { data: marks, error: mErr } = await supabaseAdmin
      .from('assessment_marks')
      .select('student_id, final_marks, final_total')
      .eq('class_id', class_id)
      .eq('term', term)
      .eq('academic_year', academic_year);

    if (mErr) {
      res.status(400).json({ success: false, error: mErr.message } as ApiResponse);
      return;
    }

    // Group marks by student_id
    const byStudent: Record<string, { obtained: number; possible: number }> = {};
    for (const m of (marks || [])) {
      if (!byStudent[m.student_id]) byStudent[m.student_id] = { obtained: 0, possible: 0 };
      byStudent[m.student_id].obtained += Number(m.final_marks) || 0;
      byStudent[m.student_id].possible += Number(m.final_total) || 0;
    }

    // Build report rows with percentage
    const reportRows = students.map(s => {
      const agg     = byStudent[s.id] || { obtained: 0, possible: 0 };
      const pct     = agg.possible > 0 ? (agg.obtained / agg.possible) * 100 : 0;
      return {
        student_id:           s.id,
        class_id,
        academic_year,
        term,
        total_marks_obtained: agg.obtained,
        total_marks_possible: agg.possible,
        percentage:           Math.round(pct * 100) / 100,
        overall_grade:        letterGrade(pct),
        class_size:           students.length,
        generated_by:         req.user!.id,
        generated_at:         new Date().toISOString(),
      };
    });

    // Sort by percentage descending to assign positions
    const sorted = [...reportRows].sort((a, b) => b.percentage - a.percentage);
    const withPosition = reportRows.map(r => ({
      ...r,
      position_in_class: sorted.findIndex(s => s.student_id === r.student_id) + 1,
    }));

    // Upsert all report rows
    const { data, error } = await supabaseAdmin
      .from('term_reports')
      .upsert(withPosition, { onConflict: 'student_id,term,academic_year' })
      .select();

    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    res.json({
      success: true,
      data,
      message: `Term reports generated for ${withPosition.length} students`,
    } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to generate reports' } as ApiResponse);
  }
});

/**
 * PATCH /api/assessment/reports/:reportId/comment
 * Add class teacher / head teacher comment to a report.
 */
router.patch('/reports/:reportId/comment', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { class_teacher_comment, head_teacher_comment, is_published } = req.body;

  const updatePayload: any = {};
  if (class_teacher_comment !== undefined) updatePayload.class_teacher_comment = class_teacher_comment;
  if (head_teacher_comment  !== undefined) updatePayload.head_teacher_comment  = head_teacher_comment;
  if (is_published          !== undefined) updatePayload.is_published           = is_published;

  const { data, error } = await supabaseAdmin
    .from('term_reports')
    .update(updatePayload)
    .eq('id', req.params.reportId)
    .select()
    .single();

  if (error) {
    res.status(400).json({ success: false, error: error.message } as ApiResponse);
    return;
  }

  res.json({ success: true, data, message: 'Report updated' } as ApiResponse);
});

export default router;
