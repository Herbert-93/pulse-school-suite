import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdminOrTeacher } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

function uuidOrNull(v: unknown): string | null {
  if (!v || v === 'undefined' || v === 'null' || String(v).trim() === '') return null;
  return String(v);
}
function strOrNull(v: unknown): string | null {
  if (v === undefined || v === null || String(v).trim() === '' || v === 'undefined') return null;
  return String(v);
}

// GET /api/exams
router.get('/', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { class_id, subject_id } = req.query;
  let query = supabaseAdmin
    .from('exams')
    .select(`*, class:classes(name), subject:subjects(name), teacher:teachers(profile:profiles(first_name,last_name))`)
    .order('date', { ascending: false });

  if (class_id)   query = query.eq('class_id',   class_id   as string);
  if (subject_id) query = query.eq('subject_id', subject_id as string);

  const { data, error } = await query;
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

// POST /api/exams
router.post('/', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const {
    name, exam_type, class_id, subject_id, teacher_id,
    date, start_time, end_time, total_marks, pass_marks,
    instructions, academic_year,
  } = req.body;

  if (!name) {
    res.status(400).json({ success: false, error: 'Exam name is required' } as ApiResponse);
    return;
  }

  const { data, error } = await supabaseAdmin
    .from('exams')
    .insert({
      name,
      exam_type:     strOrNull(exam_type) || 'quiz',
      class_id:      uuidOrNull(class_id),
      subject_id:    uuidOrNull(subject_id),
      teacher_id:    uuidOrNull(teacher_id),
      date:          strOrNull(date),
      start_time:    strOrNull(start_time),
      end_time:      strOrNull(end_time),
      total_marks:   total_marks  ? Number(total_marks)  : 100,
      pass_marks:    pass_marks   ? Number(pass_marks)   : 50,
      instructions:  strOrNull(instructions),
      academic_year: strOrNull(academic_year),
    })
    .select()
    .single();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.status(201).json({ success: true, data, message: 'Exam created' } as ApiResponse);
});

// PUT /api/exams/:id
router.put('/:id', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  // Sanitise the body: convert empty strings to null for UUID fields
  const sanitised: Record<string, unknown> = {};
  const uuidFields = ['class_id', 'subject_id', 'teacher_id'];

  for (const [key, value] of Object.entries(req.body)) {
    if (uuidFields.includes(key)) {
      sanitised[key] = uuidOrNull(value);
    } else if (value === '' || value === 'undefined') {
      sanitised[key] = null;
    } else {
      sanitised[key] = value;
    }
  }

  const { data, error } = await supabaseAdmin
    .from('exams')
    .update(sanitised)
    .eq('id', req.params.id)
    .select()
    .single();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

// GET /api/exams/:id/results
router.get('/:id/results', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('exam_results')
    .select(`*, student:students(*, profile:profiles(first_name, last_name, avatar_url))`)
    .eq('exam_id', req.params.id)
    .order('marks_obtained', { ascending: false });

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

// POST /api/exams/:id/results
router.post('/:id/results', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { results } = req.body;

  if (!Array.isArray(results) || results.length === 0) {
    res.status(400).json({ success: false, error: 'results array is required' } as ApiResponse);
    return;
  }

  const recordsToInsert = results.map((r: any) => ({
    exam_id:        req.params.id,
    student_id:     r.student_id,
    marks_obtained: r.marks_obtained != null ? Number(r.marks_obtained) : null,
    grade:          strOrNull(r.grade),
    remarks:        strOrNull(r.remarks),
    is_absent:      r.is_absent || false,
    entered_by:     req.user!.id,
  }));

  const { data, error } = await supabaseAdmin
    .from('exam_results')
    .upsert(recordsToInsert, { onConflict: 'exam_id,student_id' })
    .select();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data, message: 'Results saved' } as ApiResponse);
});

// POST /api/exams/attendance
router.post('/attendance', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { records } = req.body;

  if (!Array.isArray(records) || records.length === 0) {
    res.status(400).json({ success: false, error: 'records array is required' } as ApiResponse);
    return;
  }

  const toInsert = records.map((r: any) => ({
    ...r,
    subject_id: uuidOrNull(r.subject_id),
    class_id:   uuidOrNull(r.class_id),
    marked_by:  req.user!.id,
  }));

  const { data, error } = await supabaseAdmin
    .from('attendance')
    .upsert(toInsert, { onConflict: 'student_id,date,subject_id' })
    .select();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data, message: 'Attendance marked' } as ApiResponse);
});

export default router;