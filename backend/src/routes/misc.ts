import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdmin } from '../middleware/auth';
import { ApiResponse } from '../types';

export const subjectsRouter = Router();
export const institutionRouter = Router();

// ============ SUBJECTS ============
subjectsRouter.get('/', authenticate, async (_req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin.from('subjects').select('*').eq('is_active', true).order('name');
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

subjectsRouter.post('/', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { name, code, description, credit_hours } = req.body;
  const { data, error } = await supabaseAdmin
    .from('subjects')
    .insert({ name, code, description, credit_hours })
    .select()
    .single();
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.status(201).json({ success: true, data } as ApiResponse);
});

subjectsRouter.put('/:id', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('subjects')
    .update(req.body)
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

subjectsRouter.delete('/:id', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  await supabaseAdmin.from('subjects').update({ is_active: false }).eq('id', req.params.id);
  res.json({ success: true, message: 'Subject deactivated' } as ApiResponse);
});

// ============ INSTITUTION ============
institutionRouter.get('/', authenticate, async (_req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin.from('institution').select('*').single();
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

institutionRouter.put('/', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { data: existing } = await supabaseAdmin.from('institution').select('id').single();
  const { data, error } = await supabaseAdmin
    .from('institution')
    .update(req.body)
    .eq('id', existing?.id)
    .select()
    .single();
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data, message: 'Institution profile updated' } as ApiResponse);
});

// Dashboard stats
institutionRouter.get('/dashboard-stats', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const [students, teachers, classes, books, announcements, events] = await Promise.all([
      supabaseAdmin.from('students').select('*', { count: 'exact', head: true }).eq('is_active', true),
      supabaseAdmin.from('teachers').select('*', { count: 'exact', head: true }).eq('is_active', true),
      supabaseAdmin.from('classes').select('*', { count: 'exact', head: true }).eq('is_active', true),
      supabaseAdmin.from('books').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('announcements').select('*', { count: 'exact', head: true }).eq('is_published', true),
      supabaseAdmin.from('events').select('*').eq('is_active', true).gte('start_date', new Date().toISOString()).limit(5).order('start_date')
    ]);

    const { data: recentPayments } = await supabaseAdmin
      .from('fee_payments')
      .select('amount_paid')
      .gte('payment_date', new Date(new Date().setDate(1)).toISOString().split('T')[0]);

    const monthlyRevenue = recentPayments?.reduce((sum, p) => sum + (p.amount_paid || 0), 0) || 0;

    res.json({
      success: true,
      data: {
        students: students.count || 0,
        teachers: teachers.count || 0,
        classes: classes.count || 0,
        books: books.count || 0,
        announcements: announcements.count || 0,
        upcoming_events: events.data || [],
        monthly_revenue: monthlyRevenue
      }
    } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to get stats' } as ApiResponse);
  }
});
