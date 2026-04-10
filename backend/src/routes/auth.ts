import { Router, Request, Response } from 'express';
import { supabase, supabaseAdmin } from '../lib/supabase';
import { authenticate, requireAdmin } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

// POST /api/auth/admin-signup - First admin signup
router.post('/admin-signup', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password, first_name, last_name, phone } = req.body;

    if (!email || !password || !first_name || !last_name) {
      res.status(400).json({ success: false, error: 'All fields are required' } as ApiResponse);
      return;
    }

    // Create auth user
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true
    });

    if (authError || !authData.user) {
      res.status(400).json({ success: false, error: authError?.message || 'Failed to create account' } as ApiResponse);
      return;
    }

    // Create profile with admin role
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .insert({
        id: authData.user.id,
        role: 'admin',
        first_name,
        last_name,
        email,
        phone: phone || null,
        is_active: true
      })
      .select()
      .single();

    if (profileError) {
      // Rollback auth user
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
      res.status(400).json({ success: false, error: profileError.message } as ApiResponse);
      return;
    }

    res.status(201).json({
      success: true,
      message: 'Admin account created successfully',
      data: { profile }
    } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Internal server error' } as ApiResponse);
  }
});

// POST /api/auth/signin
router.post('/signin', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ success: false, error: 'Email and password required' } as ApiResponse);
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error || !data.user) {
      res.status(401).json({ success: false, error: 'Invalid email or password' } as ApiResponse);
      return;
    }

    // Get profile
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();

    if (profileError || !profile) {
      res.status(404).json({ success: false, error: 'Profile not found' } as ApiResponse);
      return;
    }

    if (!profile.is_active) {
      res.status(403).json({ success: false, error: 'Account is deactivated. Contact your administrator.' } as ApiResponse);
      return;
    }

    res.json({
      success: true,
      data: {
        session: data.session,
        profile,
        role: profile.role
      }
    } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Sign in failed' } as ApiResponse);
  }
});

// POST /api/auth/signup-with-invitation - For teachers, students, parents
router.post('/signup-with-invitation', async (req: Request, res: Response): Promise<void> => {
  try {
    const { token, password, first_name, last_name, phone } = req.body;

    if (!token || !password || !first_name || !last_name) {
      res.status(400).json({ success: false, error: 'All fields are required' } as ApiResponse);
      return;
    }

    // Verify invitation token
    const { data: invitation, error: inviteError } = await supabaseAdmin
      .from('invitations')
      .select('*')
      .eq('token', token)
      .eq('is_used', false)
      .gt('expires_at', new Date().toISOString())
      .single();

    if (inviteError || !invitation) {
      res.status(400).json({ success: false, error: 'Invalid or expired invitation token' } as ApiResponse);
      return;
    }

    // Create auth user
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: invitation.email,
      password,
      email_confirm: true
    });

    if (authError || !authData.user) {
      res.status(400).json({ success: false, error: authError?.message || 'Failed to create account' } as ApiResponse);
      return;
    }

    // Create profile
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .insert({
        id: authData.user.id,
        role: invitation.role,
        first_name,
        last_name,
        email: invitation.email,
        phone: phone || null,
        created_by: invitation.invited_by,
        is_active: true
      })
      .select()
      .single();

    if (profileError) {
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
      res.status(400).json({ success: false, error: profileError.message } as ApiResponse);
      return;
    }

    // Create role-specific record
    if (invitation.role === 'teacher') {
      await supabaseAdmin.from('teachers').insert({
        profile_id: authData.user.id,
        ...invitation.metadata
      });
    } else if (invitation.role === 'student') {
      await supabaseAdmin.from('students').insert({
        profile_id: authData.user.id,
        ...invitation.metadata
      });
    } else if (invitation.role === 'parent') {
      await supabaseAdmin.from('parents').insert({
        profile_id: authData.user.id
      });
    }

    // Mark invitation as used
    await supabaseAdmin.from('invitations').update({ is_used: true }).eq('id', invitation.id);

    // Sign in the user
    const { data: signInData } = await supabase.auth.signInWithPassword({
      email: invitation.email,
      password
    });

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: {
        session: signInData?.session,
        profile,
        role: invitation.role
      }
    } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Account creation failed' } as ApiResponse);
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', req.user!.id)
      .single();

    res.json({ success: true, data: profile } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to get profile' } as ApiResponse);
  }
});

// POST /api/auth/signout
router.post('/signout', authenticate, async (_req: Request, res: Response): Promise<void> => {
  await supabase.auth.signOut();
  res.json({ success: true, message: 'Signed out successfully' } as ApiResponse);
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req: Request, res: Response): Promise<void> => {
  const { email } = req.body;
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.FRONTEND_URL}/reset-password`
  });
  if (error) {
    res.status(400).json({ success: false, error: error.message } as ApiResponse);
    return;
  }
  res.json({ success: true, message: 'Password reset email sent' } as ApiResponse);
});

// POST /api/auth/invite - Admin invites users
router.post('/invite', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, role, metadata } = req.body;

    if (!email || !role) {
      res.status(400).json({ success: false, error: 'Email and role required' } as ApiResponse);
      return;
    }

    // Check if user already exists
    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('email', email)
      .single();

    if (existingProfile) {
      res.status(400).json({ success: false, error: 'User with this email already exists' } as ApiResponse);
      return;
    }

    // Create invitation
    const { data: invitation, error } = await supabaseAdmin
      .from('invitations')
      .insert({
        email,
        role,
        invited_by: req.user!.id,
        metadata: metadata || {}
      })
      .select()
      .single();

    if (error) {
      res.status(400).json({ success: false, error: error.message } as ApiResponse);
      return;
    }

    const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
    const inviteUrl = `${frontendBase}/accept-invitation?token=${invitation.token}`;

    res.json({
      success: true,
      message: 'Invitation created successfully',
      data: {
        invitation,
        invite_url: inviteUrl
      }
    } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to create invitation' } as ApiResponse);
  }
});

// GET /api/auth/invitation/:token - Verify invitation token
router.get('/invitation/:token', async (req: Request, res: Response): Promise<void> => {
  const { token } = req.params;
  const { data, error } = await supabaseAdmin
    .from('invitations')
    .select('email, role, expires_at, is_used')
    .eq('token', token)
    .single();

  if (error || !data) {
    res.status(404).json({ success: false, error: 'Invitation not found' } as ApiResponse);
    return;
  }

  if (data.is_used) {
    res.status(400).json({ success: false, error: 'Invitation already used' } as ApiResponse);
    return;
  }

  if (new Date(data.expires_at) < new Date()) {
    res.status(400).json({ success: false, error: 'Invitation has expired' } as ApiResponse);
    return;
  }

  res.json({ success: true, data } as ApiResponse);
});

export default router;