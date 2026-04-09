import { Request, Response, NextFunction } from 'express';
import { supabase, supabaseAdmin } from '../lib/supabase';
import { UserRole, ApiResponse } from '../types';

export const authenticate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ success: false, error: 'No authorization token provided' } as ApiResponse);
      return;
    }

    const token = authHeader.split(' ')[1];
    
    // Verify the Supabase JWT token
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      res.status(401).json({ success: false, error: 'Invalid or expired token' } as ApiResponse);
      return;
    }

    // Get profile with role
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, role, email, is_active')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      res.status(401).json({ success: false, error: 'User profile not found' } as ApiResponse);
      return;
    }

    if (!profile.is_active) {
      res.status(403).json({ success: false, error: 'Account is deactivated' } as ApiResponse);
      return;
    }

    req.user = {
      id: profile.id,
      role: profile.role as UserRole,
      email: profile.email
    };

    next();
  } catch (err) {
    res.status(500).json({ success: false, error: 'Authentication failed' } as ApiResponse);
  }
};

export const requireRole = (...roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, error: 'Not authenticated' } as ApiResponse);
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({ 
        success: false, 
        error: `Access denied. Required role: ${roles.join(' or ')}` 
      } as ApiResponse);
      return;
    }

    next();
  };
};

export const requireAdmin = requireRole('admin');
export const requireAdminOrTeacher = requireRole('admin', 'teacher');
