import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdmin, requireAdminOrTeacher } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

// ─── helpers ──────────────────────────────────────────────────────────────────

/** Compute letter grade from a percentage (0-100) */
function computeGrade(pct: number): string {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 75) return 'B+';
  if (pct >= 70) return 'B';
  if (pct >= 65) return 'C+';
  if (pct >= 60) return 'C';
  if (pct >= 55) return 'D+';
  if (pct >= 50) return 'D';
  return 'F';
}

/** Return the teacher record whose profile_id matches the calling user, or null */
async function getCallerTeacher(userId: string) {
  const { data } = await supabaseAdmin
    .from('teachers')
    .select('id, profile_id')
    .eq('profile_id', userId)
    .single();
  return data ?? null;
}

// ─── LIST assessments ─────────────────────────────────────────────────────────
// GET /api/assessments?class_id=&term=&academic_year=
// Admin sees all; teacher sees only their own
router.get('/', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { class_id, term, academic_year, assessment_type } = req.query;

    let query = supabaseAdmin
      .from('assessments')
      .select(`
        *,
        class:classes(id, name, section),
        subject:subjects(id, name, code),
        teacher:teachers(id, profile:profiles(first_name, last_name))
      `)
      .order('created_at', { ascending: false });

    // Teachers only see their own
    if (req.user!.role === 'teacher') {
      const teacher = await getCallerTeacher(req.user!.id);
      if (!teacher) { res.status(403).json({ success: false, error: 'Teacher record not found' } as ApiResponse); return; }
      query = query.eq('teacher_id', teacher.id);
    }

    if (class_id)        query = query.eq('class_id', class_id as string);
    if (term)            query = query.eq('term', term as string);
    if (academic_year)   query = query.eq('academic_year', academic_year as string);
    if (assessment_type) query = query.eq('assessment_type', assessment_type as string);

    const { data, error } = await query;
    if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
    res.json({ success: true, data } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch assessments' } as ApiResponse);
  }
});

// ─── GET single assessment ─────────────────────────────────────────────────────
// GET /api/assessments/:id
router.get('/:id', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { data, error } = await supabaseAdmin
      .from('assessments')
      .select(`
        *,
        class:classes(id, name, section),
        subject:subjects(id, name, code),
        teacher:teachers(id, profile:profiles(first_name, last_name))
      `)
      .eq('id', req.params.id)
      .single();

    if (error || !data) { res.status(404).json({ success: false, error: 'Assessment not found' } as ApiResponse); return; }

    // Teacher guard: can only view their own
    if (req.user!.role === 'teacher') {
      const teacher = await getCallerTeacher(req.user!.id);
      if (!teacher || data.teacher_id !== teacher.id) {
        res.status(403).json({ success: false, error: 'Access denied' } as ApiResponse); return;
      }
    }

    res.json({ success: true, data } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch assessment' } as ApiResponse);
  }
});

// ─── CREATE assessment ─────────────────────────────────────────────────────────
// POST /api/assessments
// Body: { class_id, subject_id, assessment_type, term, academic_year, total_marks, pass_marks }
// teacher_id is resolved from the calling user; admin must supply teacher_id explicitly
router.post('/', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { class_id, subject_id, assessment_type, term, academic_year, total_marks, pass_marks } = req.body;

    if (!class_id || !subject_id || !assessment_type || !term) {
      res.status(400).json({ success: false, error: 'class_id, subject_id, assessment_type and term are required' } as ApiResponse);
      return;
    }

    // Resolve teacher_id
    let teacher_id = req.body.teacher_id as string | undefined;
    if (req.user!.role === 'teacher') {
      const teacher = await getCallerTeacher(req.user!.id);
      if (!teacher) { res.status(403).json({ success: false, error: 'Teacher record not found for your account' } as ApiResponse); return; }
      teacher_id = teacher.id;
    }
    if (!teacher_id) { res.status(400).json({ success: false, error: 'teacher_id is required' } as ApiResponse); return; }

    const { data, error } = await supabaseAdmin
      .from('assessments')
      .insert({
        class_id, subject_id, teacher_id, assessment_type,
        term: term as string,
        academic_year: academic_year || '2024/2025',
        total_marks: total_marks ?? 100,
        pass_marks: pass_marks ?? 50,
      })
      .select(`
        *,
        class:classes(id, name, section),
        subject:subjects(id, name, code),
        teacher:teachers(id, profile:profiles(first_name, last_name))
      `)
      .single();

    if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
    res.status(201).json({ success: true, data, message: 'Assessment created' } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to create assessment' } as ApiResponse);
  }
});

// ─── UPDATE assessment (finalize / change marks ceiling) ─────────────────────
// PUT /api/assessments/:id
router.put('/:id', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    // Guard: teacher may only update their own
    if (req.user!.role === 'teacher') {
      const teacher = await getCallerTeacher(req.user!.id);
      const { data: existing } = await supabaseAdmin.from('assessments').select('teacher_id').eq('id', req.params.id).single();
      if (!teacher || !existing || existing.teacher_id !== teacher.id) {
        res.status(403).json({ success: false, error: 'Access denied' } as ApiResponse); return;
      }
    }

    const { total_marks, pass_marks, is_finalized } = req.body;
    const { data, error } = await supabaseAdmin
      .from('assessments')
      .update({ total_marks, pass_marks, is_finalized })
      .eq('id', req.params.id)
      .select(`*, class:classes(name,section), subject:subjects(name,code)`)
      .single();

    if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
    res.json({ success: true, data, message: is_finalized ? 'Assessment finalized' : 'Assessment updated' } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update assessment' } as ApiResponse);
  }
});

// ─── GET results for an assessment ────────────────────────────────────────────
// GET /api/assessments/:id/results
router.get('/:id/results', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    // Guard: teacher must own the assessment
    if (req.user!.role === 'teacher') {
      const teacher = await getCallerTeacher(req.user!.id);
      const { data: existing } = await supabaseAdmin.from('assessments').select('teacher_id').eq('id', req.params.id).single();
      if (!teacher || !existing || existing.teacher_id !== teacher.id) {
        res.status(403).json({ success: false, error: 'Access denied' } as ApiResponse); return;
      }
    }

    const { data, error } = await supabaseAdmin
      .from('assessment_results')
      .select(`
        *,
        student:students(
          id, student_id, admission_number,
          profile:profiles(first_name, last_name, avatar_url)
        ),
        entered_by_profile:profiles!assessment_results_entered_by_fkey(first_name, last_name)
      `)
      .eq('assessment_id', req.params.id)
      .order('marks_obtained', { ascending: false, nullsFirst: false });

    if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
    res.json({ success: true, data } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch results' } as ApiResponse);
  }
});

// ─── SAVE / UPDATE results (bulk upsert) ─────────────────────────────────────
// POST /api/assessments/:id/results
// Body: { results: [ { student_id, marks_obtained, remarks, is_absent } ] }
router.post('/:id/results', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    // Verify assessment exists and caller owns it (if teacher)
    const { data: assessment, error: aErr } = await supabaseAdmin
      .from('assessments')
      .select('id, teacher_id, total_marks, is_finalized')
      .eq('id', req.params.id)
      .single();

    if (aErr || !assessment) { res.status(404).json({ success: false, error: 'Assessment not found' } as ApiResponse); return; }
    if (assessment.is_finalized && req.user!.role !== 'admin') {
      res.status(400).json({ success: false, error: 'Assessment is finalized. Contact admin to reopen.' } as ApiResponse); return;
    }

    if (req.user!.role === 'teacher') {
      const teacher = await getCallerTeacher(req.user!.id);
      if (!teacher || assessment.teacher_id !== teacher.id) {
        res.status(403).json({ success: false, error: 'You can only enter results for your own assessments' } as ApiResponse); return;
      }
    }

    const { results } = req.body as {
      results: Array<{ student_id: string; marks_obtained: number | null; remarks?: string; is_absent?: boolean }>
    };

    if (!Array.isArray(results) || results.length === 0) {
      res.status(400).json({ success: false, error: 'results array is required' } as ApiResponse); return;
    }

    // Auto-compute grade from marks
    const records = results.map((r) => {
      const marks = r.is_absent ? null : (r.marks_obtained ?? null);
      const grade = marks !== null ? computeGrade((marks / assessment.total_marks) * 100) : null;
      return {
        assessment_id: req.params.id,
        student_id: r.student_id,
        marks_obtained: marks,
        grade,
        remarks: r.remarks ?? null,
        is_absent: r.is_absent ?? false,
        entered_by: req.user!.id,
      };
    });

    const { data, error } = await supabaseAdmin
      .from('assessment_results')
      .upsert(records, { onConflict: 'assessment_id,student_id' })
      .select();

    if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
    res.json({ success: true, data, message: `${records.length} result(s) saved` } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to save results' } as ApiResponse);
  }
});

// ─── TERM REPORT for a single student ─────────────────────────────────────────
// GET /api/assessments/report/student/:student_id?term=Term+1&academic_year=2024/2025
// Returns: per-subject midterm + endterm marks, totals, overall grade, position
router.get('/report/student/:student_id', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { student_id } = req.params;
    const { term, academic_year } = req.query;

    if (!term || !academic_year) {
      res.status(400).json({ success: false, error: 'term and academic_year query params are required' } as ApiResponse); return;
    }

    // Get student info
    const { data: student, error: sErr } = await supabaseAdmin
      .from('students')
      .select(`id, student_id, admission_number, class_id, profile:profiles(first_name, last_name, email), class:classes(name, section)`)
      .eq('id', student_id)
      .single();

    if (sErr || !student) { res.status(404).json({ success: false, error: 'Student not found' } as ApiResponse); return; }

    // Get all assessments for this student's class in this term
    const { data: assessments, error: aErr } = await supabaseAdmin
      .from('assessments')
      .select(`id, assessment_type, total_marks, subject:subjects(id, name, code)`)
      .eq('class_id', student.class_id as string)
      .eq('term', term as string)
      .eq('academic_year', academic_year as string);

    if (aErr) { res.status(400).json({ success: false, error: aErr.message } as ApiResponse); return; }
    if (!assessments || assessments.length === 0) {
      res.json({ success: true, data: { student, term, academic_year, subjects: [], summary: null } } as ApiResponse);
      return;
    }

    // Get all results for this student across those assessments
    const assessmentIds = assessments.map((a) => a.id);
    const { data: results, error: rErr } = await supabaseAdmin
      .from('assessment_results')
      .select(`assessment_id, marks_obtained, grade, is_absent`)
      .eq('student_id', student_id)
      .in('assessment_id', assessmentIds);

    if (rErr) { res.status(400).json({ success: false, error: rErr.message } as ApiResponse); return; }

    // Build a map: assessmentId → result
    const resultMap = new Map((results ?? []).map((r) => [r.assessment_id, r]));

    // Group by subject
    const subjectMap = new Map<string, {
      subject: { id: string; name: string; code: string };
      midterm: { marks: number | null; total: number; grade: string | null; absent: boolean } | null;
      endterm: { marks: number | null; total: number; grade: string | null; absent: boolean } | null;
    }>();

    for (const assessment of assessments) {
      const sub = assessment.subject as unknown as { id: string; name: string; code: string };
      if (!subjectMap.has(sub.id)) {
        subjectMap.set(sub.id, { subject: sub, midterm: null, endterm: null });
      }
      const entry = subjectMap.get(sub.id)!;
      const res_row = resultMap.get(assessment.id);
      const slot = {
        marks: res_row ? (res_row.is_absent ? null : (res_row.marks_obtained ?? null)) : null,
        total: assessment.total_marks,
        grade: res_row?.grade ?? null,
        absent: res_row?.is_absent ?? false,
      };
      if (assessment.assessment_type === 'midterm') entry.midterm = slot;
      else entry.endterm = slot;
    }

    // Flatten and compute combined score per subject
    let grandTotal = 0;
    let grandObtained = 0;
    const subjects = Array.from(subjectMap.values()).map((entry) => {
      const midMarks = entry.midterm?.marks ?? 0;
      const endMarks = entry.endterm?.marks ?? 0;
      const midTotal = entry.midterm?.total ?? 0;
      const endTotal = entry.endterm?.total ?? 0;
      const combinedTotal = midTotal + endTotal;
      const combinedObtained = midMarks + endMarks;
      const combinedPct = combinedTotal > 0 ? (combinedObtained / combinedTotal) * 100 : 0;
      const combinedGrade = combinedTotal > 0 ? computeGrade(combinedPct) : null;
      grandTotal += combinedTotal;
      grandObtained += combinedObtained;
      return {
        subject: entry.subject,
        midterm: entry.midterm,
        endterm: entry.endterm,
        combined: {
          marks: combinedObtained,
          total: combinedTotal,
          percentage: Math.round(combinedPct * 10) / 10,
          grade: combinedGrade,
        },
      };
    });

    const overallPct = grandTotal > 0 ? (grandObtained / grandTotal) * 100 : 0;
    const summary = {
      total_marks: grandTotal,
      marks_obtained: grandObtained,
      percentage: Math.round(overallPct * 10) / 10,
      grade: grandTotal > 0 ? computeGrade(overallPct) : null,
      passed: overallPct >= 50,
    };

    res.json({
      success: true,
      data: { student, term, academic_year, subjects, summary },
    } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to generate report' } as ApiResponse);
  }
});

// ─── CLASS REPORT (all students in a class for a term) ────────────────────────
// GET /api/assessments/report/class/:class_id?term=Term+1&academic_year=2024/2025
router.get('/report/class/:class_id', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { class_id } = req.params;
    const { term, academic_year } = req.query;

    if (!term || !academic_year) {
      res.status(400).json({ success: false, error: 'term and academic_year are required' } as ApiResponse); return;
    }

    // Get all active students in this class
    const { data: students, error: sErr } = await supabaseAdmin
      .from('students')
      .select(`id, student_id, admission_number, profile:profiles(first_name, last_name)`)
      .eq('class_id', class_id)
      .eq('is_active', true);

    if (sErr) { res.status(400).json({ success: false, error: sErr.message } as ApiResponse); return; }
    if (!students || students.length === 0) {
      res.json({ success: true, data: { students: [], class_id, term, academic_year } } as ApiResponse); return;
    }

    // Get assessments for this class+term
    const { data: assessments, error: aErr } = await supabaseAdmin
      .from('assessments')
      .select(`id, assessment_type, total_marks, subject:subjects(id, name, code)`)
      .eq('class_id', class_id)
      .eq('term', term as string)
      .eq('academic_year', academic_year as string);

    if (aErr) { res.status(400).json({ success: false, error: aErr.message } as ApiResponse); return; }

    const assessmentIds = (assessments ?? []).map((a) => a.id);

    // Get all results for those assessments
    const { data: allResults, error: rErr } = await supabaseAdmin
      .from('assessment_results')
      .select(`assessment_id, student_id, marks_obtained, grade, is_absent`)
      .in('assessment_id', assessmentIds.length > 0 ? assessmentIds : ['none']);

    if (rErr) { res.status(400).json({ success: false, error: rErr.message } as ApiResponse); return; }

    const resultsByStudent = new Map<string, typeof allResults>();
    for (const r of allResults ?? []) {
      if (!resultsByStudent.has(r.student_id)) resultsByStudent.set(r.student_id, []);
      resultsByStudent.get(r.student_id)!.push(r);
    }

    // Compute per-student summary
    const combinedTotal = (assessments ?? []).reduce((s, a) => s + a.total_marks, 0);

    const rows = students.map((student) => {
      const studentResults = resultsByStudent.get(student.id) ?? [];
      const resultMap = new Map(studentResults.map((r) => [r.assessment_id, r]));
      let obtained = 0;
      for (const a of assessments ?? []) {
        const r = resultMap.get(a.id);
        if (r && !r.is_absent && r.marks_obtained != null) obtained += r.marks_obtained;
      }
      const pct = combinedTotal > 0 ? (obtained / combinedTotal) * 100 : 0;
      return {
        student,
        marks_obtained: obtained,
        total_marks: combinedTotal,
        percentage: Math.round(pct * 10) / 10,
        grade: combinedTotal > 0 ? computeGrade(pct) : null,
        passed: pct >= 50,
      };
    });

    // Rank by percentage descending
    rows.sort((a, b) => b.percentage - a.percentage);
    const ranked = rows.map((r, i) => ({ ...r, position: i + 1 }));

    res.json({ success: true, data: { class_id, term, academic_year, students: ranked, assessments } } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to generate class report' } as ApiResponse);
  }
});

export default router;
