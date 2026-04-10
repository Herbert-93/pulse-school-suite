import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdmin, requireAdminOrTeacher } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

// ── helper: convert empty string / "undefined" to null for UUID fields ───────
function uuidOrNull(v: unknown): string | null {
  if (!v || v === 'undefined' || v === 'null' || String(v).trim() === '') return null;
  return String(v);
}

// GET /api/classes
router.get('/', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('classes')
    .select(`*, class_teacher:profiles(first_name, last_name)`)
    .eq('is_active', true)
    .order('grade_level', { ascending: true });

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

// GET /api/classes/:id
router.get('/:id', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('classes')
    .select(`*, class_teacher:profiles(first_name, last_name, email)`)
    .eq('id', req.params.id)
    .single();

  if (error || !data) { res.status(404).json({ success: false, error: 'Class not found' } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

// GET /api/classes/:id/students
router.get('/:id/students', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('students')
    .select(`*, profile:profiles(*)`)
    .eq('class_id', req.params.id)
    .eq('is_active', true);

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

// GET /api/classes/:id/subjects
router.get('/:id/subjects', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('class_subjects')
    .select(`*, subject:subjects(*), teacher:teachers(*, profile:profiles(first_name, last_name))`)
    .eq('class_id', req.params.id);

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

// GET /api/classes/:id/timetable
router.get('/:id/timetable', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('timetable')
    .select(`*, subject:subjects(name, code), teacher:teachers(profile:profiles(first_name, last_name))`)
    .eq('class_id', req.params.id)
    .order('day')
    .order('start_time');

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

// POST /api/classes
router.post('/', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { name, section, grade_level, class_teacher_id, room_number, max_students, academic_year } = req.body;

  if (!name) {
    res.status(400).json({ success: false, error: 'Class name is required' } as ApiResponse);
    return;
  }

  const { data, error } = await supabaseAdmin
    .from('classes')
    .insert({
      name,
      section:          section          || null,
      grade_level:      grade_level      ? Number(grade_level) : null,
      class_teacher_id: uuidOrNull(class_teacher_id),
      room_number:      room_number      || null,
      max_students:     max_students     ? Number(max_students) : 40,
      academic_year:    academic_year    || null,
    })
    .select()
    .single();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.status(201).json({ success: true, data, message: 'Class created' } as ApiResponse);
});

// PUT /api/classes/:id
router.put('/:id', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { name, section, grade_level, class_teacher_id, room_number, max_students } = req.body;

  const { data, error } = await supabaseAdmin
    .from('classes')
    .update({
      name,
      section:          section          || null,
      grade_level:      grade_level      ? Number(grade_level) : null,
      class_teacher_id: uuidOrNull(class_teacher_id),
      room_number:      room_number      || null,
      max_students:     max_students     ? Number(max_students) : 40,
    })
    .eq('id', req.params.id)
    .select()
    .single();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data, message: 'Class updated' } as ApiResponse);
});

// DELETE /api/classes/:id
router.delete('/:id', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  await supabaseAdmin.from('classes').update({ is_active: false }).eq('id', req.params.id);
  res.json({ success: true, message: 'Class deactivated' } as ApiResponse);
});

// POST /api/classes/:id/subjects - Assign subject to class
router.post('/:id/subjects', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { subject_id, teacher_id, academic_year } = req.body;
  const { data, error } = await supabaseAdmin
    .from('class_subjects')
    .insert({
      class_id:     req.params.id,
      subject_id:   uuidOrNull(subject_id),
      teacher_id:   uuidOrNull(teacher_id),
      academic_year: academic_year || null,
    })
    .select()
    .single();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.status(201).json({ success: true, data, message: 'Subject assigned to class' } as ApiResponse);
});

// POST /api/classes/:id/timetable
router.post('/:id/timetable', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { subject_id, teacher_id, day, start_time, end_time, room_number, academic_year } = req.body;
  const { data, error } = await supabaseAdmin
    .from('timetable')
    .insert({
      class_id:     req.params.id,
      subject_id:   uuidOrNull(subject_id),
      teacher_id:   uuidOrNull(teacher_id),
      day,
      start_time,
      end_time,
      room_number:  room_number || null,
      academic_year: academic_year || null,
    })
    .select()
    .single();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.status(201).json({ success: true, data } as ApiResponse);
});

export default router;