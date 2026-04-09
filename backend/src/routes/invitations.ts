import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdmin } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

// GET /api/invitations - List all invitations (admin only)
router.get('/', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { data, error } = await supabaseAdmin
      .from('invitations')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    res.json({ success: true, data } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch invitations' } as ApiResponse);
  }
});

// DELETE /api/invitations/:id - Cancel an invitation
router.delete('/:id', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { error } = await supabaseAdmin
    .from('invitations')
    .delete()
    .eq('id', req.params.id);

  if (error) {
    res.status(400).json({ success: false, error: error.message } as ApiResponse);
    return;
  }

  res.json({ success: true, message: 'Invitation cancelled' } as ApiResponse);
});

export default router;
