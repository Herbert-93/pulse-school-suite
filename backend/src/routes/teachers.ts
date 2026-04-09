import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdmin } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

// GET /api/teachers
router.get('/', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { data, error } = await supabaseAdmin
      .from('teachers')
      .select(`*, profile:profiles(*)`)
      .eq('is_active', true);

    if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
    res.json({ success: true, data } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch teachers' } as ApiResponse);
  }
});

// GET /api/teachers/:id
router.get('/:id', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('teachers')
    .select(`*, profile:profiles(*)`)
    .eq('id', req.params.id)
    .single();

  if (error || !data) { res.status(404).json({ success: false, error: 'Teacher not found' } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

// POST /api/teachers
router.post('/', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { profile_id, employee_id, department, qualification, specialization, hire_date, salary } = req.body;

    const { data, error } = await supabaseAdmin
      .from('teachers')
      .insert({ profile_id, employee_id, department, qualification, specialization, hire_date, salary })
      .select(`*, profile:profiles(*)`)
      .single();

    if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
    res.status(201).json({ success: true, data, message: 'Teacher record created' } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to create teacher' } as ApiResponse);
  }
});

// PUT /api/teachers/:id
router.put('/:id', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { department, qualification, specialization, salary } = req.body;
  const { data, error } = await supabaseAdmin
    .from('teachers')
    .update({ department, qualification, specialization, salary })
    .eq('id', req.params.id)
    .select(`*, profile:profiles(*)`)
    .single();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data, message: 'Teacher updated' } as ApiResponse);
});

// GET /api/teachers/:id/classes
router.get('/:id/classes', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('class_subjects')
    .select(`*, class:classes(*), subject:subjects(*)`)
    .eq('teacher_id', req.params.id);

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

export default router;
