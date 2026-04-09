import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdmin, requireAdminOrTeacher } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

// ============ ANNOUNCEMENTS ============
router.get('/announcements', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('announcements')
    .select(`*, author:profiles(first_name, last_name, avatar_url)`)
    .eq('is_published', true)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

router.post('/announcements', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { title, content, target_roles, target_class_id, expire_date } = req.body;
  const { data, error } = await supabaseAdmin
    .from('announcements')
    .insert({ title, content, author_id: req.user!.id, target_roles, target_class_id, expire_date })
    .select()
    .single();
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.status(201).json({ success: true, data } as ApiResponse);
});

router.delete('/announcements/:id', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  await supabaseAdmin.from('announcements').delete().eq('id', req.params.id);
  res.json({ success: true, message: 'Announcement deleted' } as ApiResponse);
});

// ============ MESSAGES ============
router.get('/messages', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('messages')
    .select(`*, sender:profiles!messages_sender_id_fkey(first_name, last_name, avatar_url), recipient:profiles!messages_recipient_id_fkey(first_name, last_name)`)
    .or(`sender_id.eq.${req.user!.id},recipient_id.eq.${req.user!.id}`)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

router.post('/messages', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { recipient_id, subject, content, parent_message_id } = req.body;
  const { data, error } = await supabaseAdmin
    .from('messages')
    .insert({ sender_id: req.user!.id, recipient_id, subject, content, parent_message_id })
    .select()
    .single();
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.status(201).json({ success: true, data } as ApiResponse);
});

router.patch('/messages/:id/read', authenticate, async (req: Request, res: Response): Promise<void> => {
  await supabaseAdmin.from('messages').update({ is_read: true, status: 'read' }).eq('id', req.params.id).eq('recipient_id', req.user!.id);
  res.json({ success: true, message: 'Marked as read' } as ApiResponse);
});

// ============ NOTIFICATIONS ============
router.get('/notifications', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('notifications')
    .select('*')
    .eq('user_id', req.user!.id)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

router.patch('/notifications/:id/read', authenticate, async (req: Request, res: Response): Promise<void> => {
  await supabaseAdmin.from('notifications').update({ is_read: true }).eq('id', req.params.id).eq('user_id', req.user!.id);
  res.json({ success: true } as ApiResponse);
});

router.patch('/notifications/read-all', authenticate, async (req: Request, res: Response): Promise<void> => {
  await supabaseAdmin.from('notifications').update({ is_read: true }).eq('user_id', req.user!.id);
  res.json({ success: true } as ApiResponse);
});

router.post('/notifications', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { user_id, title, message, type, action_url } = req.body;
  const { data, error } = await supabaseAdmin
    .from('notifications')
    .insert({ user_id, title, message, type, action_url })
    .select()
    .single();
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.status(201).json({ success: true, data } as ApiResponse);
});

// ============ EVENTS ============
router.get('/events', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('events')
    .select(`*, created_by_profile:profiles(first_name, last_name)`)
    .eq('is_active', true)
    .order('start_date');
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

router.post('/events', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { title, description, start_date, end_date, location, event_type, target_roles } = req.body;
  const { data, error } = await supabaseAdmin
    .from('events')
    .insert({ title, description, start_date, end_date, location, event_type, target_roles, created_by: req.user!.id })
    .select()
    .single();
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.status(201).json({ success: true, data } as ApiResponse);
});

export default router;
