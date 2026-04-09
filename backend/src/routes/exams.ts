import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdmin, requireAdminOrTeacher } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

// ============ EXAMS ============

// GET /api/exams
router.get('/', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { class_id, subject_id } = req.query;
  let query = supabaseAdmin
    .from('exams')
    .select(`*, class:classes(name), subject:subjects(name), teacher:teachers(profile:profiles(first_name,last_name))`)
    .order('date', { ascending: false });

  if (class_id) query = query.eq('class_id', class_id as string);
  if (subject_id) query = query.eq('subject_id', subject_id as string);

  const { data, error } = await query;
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

// POST /api/exams
router.post('/', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { name, exam_type, class_id, subject_id, teacher_id, date, start_time, end_time, total_marks, pass_marks, instructions, academic_year } = req.body;
  const { data, error } = await supabaseAdmin
    .from('exams')
    .insert({ name, exam_type, class_id, subject_id, teacher_id, date, start_time, end_time, total_marks, pass_marks, instructions, academic_year })
    .select()
    .single();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.status(201).json({ success: true, data, message: 'Exam created' } as ApiResponse);
});

// PUT /api/exams/:id
router.put('/:id', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('exams')
    .update(req.body)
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

// POST /api/exams/:id/results - Enter results
router.post('/:id/results', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { results } = req.body; // Array of { student_id, marks_obtained, grade, remarks }

  const recordsToInsert = results.map((r: any) => ({
    exam_id: req.params.id,
    ...r,
    entered_by: req.user!.id
  }));

  const { data, error } = await supabaseAdmin
    .from('exam_results')
    .upsert(recordsToInsert, { onConflict: 'exam_id,student_id' })
    .select();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data, message: 'Results saved' } as ApiResponse);
});

// POST /api/exams/attendance - Mark attendance
router.post('/attendance', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { records } = req.body; // Array of { student_id, class_id, subject_id, date, status }
  const toInsert = records.map((r: any) => ({ ...r, marked_by: req.user!.id }));

  const { data, error } = await supabaseAdmin
    .from('attendance')
    .upsert(toInsert, { onConflict: 'student_id,date,subject_id' })
    .select();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data, message: 'Attendance marked' } as ApiResponse);
});

export default router;
