import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdminOrTeacher } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

/**
 * GET /api/attendance
 * Query params: class_id (required), date (required, YYYY-MM-DD)
 * Returns all attendance records for a class on a specific date.
 * Admin and Teacher can both access this.
 */
router.get('/', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { class_id, date } = req.query;

    if (!class_id || !date) {
      res.status(400).json({ success: false, error: 'class_id and date are required' } as ApiResponse);
      return;
    }

    const { data, error } = await supabaseAdmin
      .from('attendance')
      .select(`
        *,
        student:students(
          id,
          student_id,
          admission_number,
          profile:profiles(first_name, last_name)
        ),
        marked_by_profile:profiles!attendance_marked_by_fkey(first_name, last_name)
      `)
      .eq('class_id', class_id as string)
      .eq('date', date as string)
      .is('subject_id', null)         // roll call attendance has no subject
      .order('created_at');

    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    res.json({ success: true, data } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch attendance' } as ApiResponse);
  }
});

/**
 * GET /api/attendance/summary
 * Query params: class_id, from_date, to_date
 * Returns attendance summary per student (total days present/absent/late).
 * Admin and Teacher can both access this.
 */
router.get('/summary', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { class_id, from_date, to_date } = req.query;

    if (!class_id) {
      res.status(400).json({ success: false, error: 'class_id is required' } as ApiResponse);
      return;
    }

    let query = supabaseAdmin
      .from('attendance')
      .select(`
        student_id,
        status,
        date,
        student:students(
          id,
          student_id,
          admission_number,
          profile:profiles(first_name, last_name)
        )
      `)
      .eq('class_id', class_id as string)
      .is('subject_id', null);

    if (from_date) query = query.gte('date', from_date as string);
    if (to_date)   query = query.lte('date', to_date   as string);

    const { data, error } = await query;

    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    // Aggregate per student
    const map: Record<string, {
      student: any;
      present: number;
      absent: number;
      late: number;
      excused: number;
      total: number;
    }> = {};

    for (const row of (data || [])) {
      if (!map[row.student_id]) {
        map[row.student_id] = {
          student:  row.student,
          present:  0,
          absent:   0,
          late:     0,
          excused:  0,
          total:    0,
        };
      }
      map[row.student_id].total++;
      if (row.status === 'present') map[row.student_id].present++;
      if (row.status === 'absent')  map[row.student_id].absent++;
      if (row.status === 'late')    map[row.student_id].late++;
      if (row.status === 'excused') map[row.student_id].excused++;
    }

    res.json({ success: true, data: Object.values(map) } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch attendance summary' } as ApiResponse);
  }
});

/**
 * POST /api/attendance
 * Body: { class_id, date, records: [{ student_id, status, notes }] }
 * Teacher marks roll call for an entire class on a given date.
 * Admin can also submit on behalf of any class.
 * Uses upsert so re-submitting on the same day updates existing records.
 */
router.post('/', authenticate, requireAdminOrTeacher, async (req: Request, res: Response): Promise<void> => {
  try {
    const { class_id, date, records } = req.body;

    if (!class_id || !date || !Array.isArray(records) || records.length === 0) {
      res.status(400).json({
        success: false,
        error: 'class_id, date, and records[] are required',
      } as ApiResponse);
      return;
    }

    // Validate date format YYYY-MM-DD
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ success: false, error: 'date must be in YYYY-MM-DD format' } as ApiResponse);
      return;
    }

    const toInsert = records.map((r: any) => ({
      student_id: r.student_id,
      class_id,
      subject_id: null,           // roll call has no subject
      date,
      status:     r.status || 'present',
      notes:      r.notes  || null,
      marked_by:  req.user!.id,
    }));

    // Upsert: if a record already exists for (student_id, date, subject_id=null)
    // it will be updated. subject_id is null so we match on student_id + date only
    // via the unique index. Since subject_id is nullable the unique constraint
    // (student_id, date, subject_id) treats two nulls as distinct in some DBs,
    // so we delete existing records first then insert fresh ones.
    await supabaseAdmin
      .from('attendance')
      .delete()
      .eq('class_id', class_id)
      .eq('date', date)
      .is('subject_id', null);

    const { data, error } = await supabaseAdmin
      .from('attendance')
      .insert(toInsert)
      .select();

    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    res.status(201).json({
      success: true,
      data,
      message: `Attendance saved for ${toInsert.length} student${toInsert.length !== 1 ? 's' : ''}`,
    } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to save attendance' } as ApiResponse);
  }
});

export default router;