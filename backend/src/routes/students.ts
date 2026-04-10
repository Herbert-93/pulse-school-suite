import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdmin, requireAdminOrTeacher } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

// helper: empty string / "undefined" → null for UUID fields
function uuidOrNull(v: unknown): string | null {
  if (!v || v === 'undefined' || v === 'null' || String(v).trim() === '') return null;
  return String(v);
}

// GET /api/students
router.get('/', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { class_id, search, page = 1, limit = 50 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let query = supabaseAdmin
      .from('students')
      .select(`
        *,
        profile:profiles(*),
        class:classes(id, name, section)
      `, { count: 'exact' })
      .eq('is_active', true)
      .range(offset, offset + Number(limit) - 1);

    if (class_id) query = query.eq('class_id', class_id as string);

    const { data, error, count } = await query;

    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    let students = data;
    if (search) {
      const s = (search as string).toLowerCase();
      students = data?.filter(st =>
        st.profile?.first_name?.toLowerCase().includes(s) ||
        st.profile?.last_name?.toLowerCase().includes(s) ||
        st.student_id?.toLowerCase().includes(s) ||
        st.admission_number?.toLowerCase().includes(s)
      ) || [];
    }

    res.json({ success: true, data: students, meta: { total: count, page: Number(page), limit: Number(limit) } } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch students' } as ApiResponse);
  }
});

// GET /api/students/:id
router.get('/:id', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { data, error } = await supabaseAdmin
      .from('students')
      .select(`*, profile:profiles(*), class:classes(*)`)
      .eq('id', req.params.id)
      .single();

    if (error || !data) {
      res.status(404).json({ success: false, error: 'Student not found' } as ApiResponse);
      return;
    }

    res.json({ success: true, data } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch student' } as ApiResponse);
  }
});

// POST /api/students
router.post('/', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { profile_id, class_id, student_id, admission_number, blood_group, emergency_contact_name, emergency_contact_phone } = req.body;

    if (!profile_id) {
      res.status(400).json({ success: false, error: 'profile_id is required' } as ApiResponse);
      return;
    }

    const { data, error } = await supabaseAdmin
      .from('students')
      .insert({
        profile_id,
        class_id:              uuidOrNull(class_id),
        student_id:            student_id            || null,
        admission_number:      admission_number      || null,
        blood_group:           blood_group           || null,
        emergency_contact_name:  emergency_contact_name  || null,
        emergency_contact_phone: emergency_contact_phone || null,
      })
      .select(`*, profile:profiles(*), class:classes(*)`)
      .single();

    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    res.status(201).json({ success: true, data, message: 'Student created' } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to create student' } as ApiResponse);
  }
});

// PUT /api/students/:id
router.put('/:id', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { class_id, student_id, blood_group, emergency_contact_name, emergency_contact_phone } = req.body;

    const { data, error } = await supabaseAdmin
      .from('students')
      .update({
        class_id:              uuidOrNull(class_id),
        student_id:            student_id            || null,
        blood_group:           blood_group           || null,
        emergency_contact_name:  emergency_contact_name  || null,
        emergency_contact_phone: emergency_contact_phone || null,
      })
      .eq('id', req.params.id)
      .select(`*, profile:profiles(*), class:classes(*)`)
      .single();

    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    res.json({ success: true, data, message: 'Student updated' } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update student' } as ApiResponse);
  }
});

// DELETE /api/students/:id (soft delete)
router.delete('/:id', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { data: student } = await supabaseAdmin
      .from('students')
      .select('profile_id')
      .eq('id', req.params.id)
      .single();

    await supabaseAdmin.from('students').update({ is_active: false }).eq('id', req.params.id);

    if (student?.profile_id) {
      await supabaseAdmin.from('profiles').update({ is_active: false }).eq('id', student.profile_id);
    }

    res.json({ success: true, message: 'Student deactivated' } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete student' } as ApiResponse);
  }
});

// GET /api/students/:id/attendance
router.get('/:id/attendance', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('attendance')
    .select('*, subject:subjects(name)')
    .eq('student_id', req.params.id)
    .order('date', { ascending: false })
    .limit(100);

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

// GET /api/students/:id/results
router.get('/:id/results', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('exam_results')
    .select('*, exam:exams(name, exam_type, total_marks, subject:subjects(name))')
    .eq('student_id', req.params.id)
    .order('created_at', { ascending: false });

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

export default router;