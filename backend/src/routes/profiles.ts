import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdmin, requireAdminOrTeacher } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

// GET /api/profiles - List all profiles (admin/teacher)
router.get('/', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { role } = req.query;

    let query = supabaseAdmin
      .from('profiles')
      .select('id, role, first_name, last_name, email, phone, is_active, created_at')
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (role) query = query.eq('role', role as string);

    const { data, error } = await query;

    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    res.json({ success: true, data } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch profiles' } as ApiResponse);
  }
});

// GET /api/profiles/:id
router.get('/:id', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('id, role, first_name, last_name, email, phone, avatar_url, is_active, created_at')
    .eq('id', req.params.id)
    .single();

  if (error || !data) {
    res.status(404).json({ success: false, error: 'Profile not found' } as ApiResponse);
    return;
  }

  res.json({ success: true, data } as ApiResponse);
});

// PATCH /api/profiles/:id - Update name / phone (admin only)
router.patch('/:id', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { first_name, last_name, phone } = req.body;

    const updatePayload: Record<string, unknown> = {};
    if (first_name !== undefined) updatePayload.first_name = first_name || null;
    if (last_name  !== undefined) updatePayload.last_name  = last_name  || null;
    if (phone      !== undefined) updatePayload.phone      = phone      || null;

    if (Object.keys(updatePayload).length === 0) {
      res.status(400).json({ success: false, error: 'No fields to update' } as ApiResponse);
      return;
    }

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update(updatePayload)
      .eq('id', req.params.id)
      .select('id, role, first_name, last_name, email, phone, is_active')
      .single();

    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    res.json({ success: true, data, message: 'Profile updated' } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update profile' } as ApiResponse);
  }
});

// PATCH /api/profiles/:id/deactivate
router.patch('/:id/deactivate', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { error } = await supabaseAdmin
    .from('profiles')
    .update({ is_active: false })
    .eq('id', req.params.id);

  if (error) {
    res.status(400).json({ success: false, error: error.message } as ApiResponse);
    return;
  }

  res.json({ success: true, message: 'User deactivated' } as ApiResponse);
});

// PATCH /api/profiles/:id/activate
router.patch('/:id/activate', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { error } = await supabaseAdmin
    .from('profiles')
    .update({ is_active: true })
    .eq('id', req.params.id);

  if (error) {
    res.status(400).json({ success: false, error: error.message } as ApiResponse);
    return;
  }

  res.json({ success: true, message: 'User activated' } as ApiResponse);
});

export default router;