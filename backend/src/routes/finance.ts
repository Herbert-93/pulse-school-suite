import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdmin } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

// Convert empty string / "undefined" / null → null for UUID and optional fields
function uuidOrNull(v: unknown): string | null {
  if (!v || v === 'undefined' || v === 'null' || String(v).trim() === '') return null;
  return String(v);
}
function strOrNull(v: unknown): string | null {
  if (v === undefined || v === null || v === 'undefined' || String(v).trim() === '') return null;
  return String(v);
}

// GET /api/finance/fee-structures
router.get('/fee-structures', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('fee_structures')
    .select(`*, class:classes(name)`)
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

// POST /api/finance/fee-structures
router.post('/fee-structures', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { name, class_id, amount, due_date, academic_year, term, description } = req.body;

  if (!name || !amount) {
    res.status(400).json({ success: false, error: 'Name and amount are required' } as ApiResponse);
    return;
  }

  const { data, error } = await supabaseAdmin
    .from('fee_structures')
    .insert({
      name,
      class_id:      uuidOrNull(class_id),
      amount:        Number(amount),
      due_date:      strOrNull(due_date),
      academic_year: strOrNull(academic_year),
      term:          strOrNull(term),
      description:   strOrNull(description),
    })
    .select()
    .single();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.status(201).json({ success: true, data } as ApiResponse);
});

// GET /api/finance/payments
router.get('/payments', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { student_id, status, page = 1, limit = 50 } = req.query;
  const offset = (Number(page) - 1) * Number(limit);

  let query = supabaseAdmin
    .from('fee_payments')
    .select(`
      *,
      student:students(*, profile:profiles(first_name, last_name)),
      fee_structure:fee_structures(name, amount)
    `, { count: 'exact' })
    .range(offset, offset + Number(limit) - 1)
    .order('payment_date', { ascending: false });

  if (student_id) query = query.eq('student_id', student_id as string);
  if (status)     query = query.eq('status', status as string);

  const { data, error, count } = await query;
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data, meta: { total: count } } as ApiResponse);
});

// POST /api/finance/payments
router.post('/payments', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { student_id, fee_structure_id, amount_paid, payment_method, reference_number, notes } = req.body;

  if (!student_id || !amount_paid) {
    res.status(400).json({ success: false, error: 'student_id and amount_paid are required' } as ApiResponse);
    return;
  }

  const { data, error } = await supabaseAdmin
    .from('fee_payments')
    .insert({
      student_id:       uuidOrNull(student_id),
      fee_structure_id: uuidOrNull(fee_structure_id),
      amount_paid:      Number(amount_paid),
      payment_method:   strOrNull(payment_method) || 'cash',
      reference_number: strOrNull(reference_number),
      notes:            strOrNull(notes),
      received_by:      req.user!.id,
    })
    .select()
    .single();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.status(201).json({ success: true, data, message: 'Payment recorded' } as ApiResponse);
});

// GET /api/finance/summary
router.get('/summary', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const [paymentsResult, feeStructuresResult] = await Promise.all([
      supabaseAdmin.from('fee_payments').select('amount_paid, status'),
      supabaseAdmin.from('fee_structures').select('amount').eq('is_active', true),
    ]);

    const payments       = paymentsResult.data || [];
    const totalCollected = payments.reduce((sum, p) => sum + (p.amount_paid || 0), 0);
    const totalExpected  = feeStructuresResult.data?.reduce((sum, f) => sum + (f.amount || 0), 0) || 0;

    const { count: totalStudents } = await supabaseAdmin
      .from('students').select('*', { count: 'exact', head: true }).eq('is_active', true);
    const { count: paidCount } = await supabaseAdmin
      .from('fee_payments').select('*', { count: 'exact', head: true }).eq('status', 'paid');

    res.json({
      success: true,
      data: {
        total_collected: totalCollected,
        total_expected:  totalExpected,
        outstanding:     Math.max(0, totalExpected - totalCollected),
        total_students:  totalStudents,
        paid_count:      paidCount,
        collection_rate: totalExpected > 0 ? ((totalCollected / totalExpected) * 100).toFixed(1) : 0,
        monthly_revenue: totalCollected,
      },
    } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to get summary' } as ApiResponse);
  }
});

export default router;