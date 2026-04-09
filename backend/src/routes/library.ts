import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdmin, requireAdminOrTeacher } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

// GET /api/library/books
router.get('/books', authenticate, async (req: Request, res: Response): Promise<void> => {
  const { search, category } = req.query;
  let query = supabaseAdmin.from('books').select('*').order('title');

  if (category) query = query.eq('category', category as string);

  const { data, error } = await query;
  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }

  let books = data;
  if (search) {
    const s = (search as string).toLowerCase();
    books = data?.filter(b => b.title?.toLowerCase().includes(s) || b.author?.toLowerCase().includes(s) || b.isbn?.includes(s)) || [];
  }

  res.json({ success: true, data: books } as ApiResponse);
});

// POST /api/library/books
router.post('/books', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { title, author, isbn, category, publisher, publish_year, total_copies, location, description } = req.body;
  const { data, error } = await supabaseAdmin
    .from('books')
    .insert({ title, author, isbn, category, publisher, publish_year, total_copies, available_copies: total_copies, location, description })
    .select()
    .single();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.status(201).json({ success: true, data, message: 'Book added' } as ApiResponse);
});

// PUT /api/library/books/:id
router.put('/books/:id', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('books')
    .update(req.body)
    .eq('id', req.params.id)
    .select()
    .single();

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

// POST /api/library/borrow
router.post('/borrow', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { book_id, borrower_id, due_date } = req.body;

    // Check availability
    const { data: book } = await supabaseAdmin.from('books').select('available_copies').eq('id', book_id).single();
    if (!book || book.available_copies <= 0) {
      res.status(400).json({ success: false, error: 'No copies available' } as ApiResponse);
      return;
    }

    const { data, error } = await supabaseAdmin
      .from('book_borrowings')
      .insert({ book_id, borrower_id, due_date, issued_by: req.user!.id })
      .select()
      .single();

    if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }

    // Decrement available copies
    await supabaseAdmin
      .from('books')
      .update({ available_copies: book.available_copies - 1 })
      .eq('id', book_id);

    res.status(201).json({ success: true, data, message: 'Book borrowed successfully' } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to process borrowing' } as ApiResponse);
  }
});

// POST /api/library/return/:id
router.post('/return/:id', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { fine_amount } = req.body;

    const { data: borrowing } = await supabaseAdmin
      .from('book_borrowings')
      .select('book_id')
      .eq('id', req.params.id)
      .single();

    if (!borrowing) { res.status(404).json({ success: false, error: 'Borrowing record not found' } as ApiResponse); return; }

    await supabaseAdmin
      .from('book_borrowings')
      .update({ is_returned: true, return_date: new Date().toISOString().split('T')[0], fine_amount: fine_amount || 0 })
      .eq('id', req.params.id);

    // Increment available copies
    const { data: book } = await supabaseAdmin.from('books').select('available_copies').eq('id', borrowing.book_id).single();
    if (book) {
      await supabaseAdmin.from('books').update({ available_copies: book.available_copies + 1 }).eq('id', borrowing.book_id);
    }

    res.json({ success: true, message: 'Book returned successfully' } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to process return' } as ApiResponse);
  }
});

// GET /api/library/borrowings
router.get('/borrowings', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('book_borrowings')
    .select(`*, book:books(title, author), borrower:profiles(first_name, last_name)`)
    .eq('is_returned', false)
    .order('due_date');

  if (error) { res.status(400).json({ success: false, error: error.message } as ApiResponse); return; }
  res.json({ success: true, data } as ApiResponse);
});

export default router;
