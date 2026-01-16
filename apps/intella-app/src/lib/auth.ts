/**
 * Authentication middleware for Hono API endpoints
 * Validates Supabase sessions from request headers and injects user ID into context
 */

import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import type { User, Session } from '@supabase/supabase-js';
import type { Context, Next } from 'hono';
import dotenv from 'dotenv';
dotenv.config();
// Server-side Supabase client for API routes
// Uses environment variables available in Vercel serverless functions
function getServerSupabaseClient() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL
  const supabaseAnonKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase environment variables');
  }

  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Extract and validate Supabase session from request headers
 * @param c - Hono context
 * @returns User and session if valid, throws error if invalid
 */
export async function getAuthenticatedUser(c: Context): Promise<{ user: User; session: Session }> {
  const supabase = getServerSupabaseClient();
  
  // Extract Authorization header from Hono context
  // Hono's header() returns string | undefined, so we need to handle both cases
  let token: string | undefined;
  
  const authHeader = c.req.header('Authorization');
  if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    token = authHeader.replace('Bearer ', '');
  } else {
    // Fallback: check query parameter for SSE compatibility (EventSource doesn't support custom headers)
    const tokenParam = c.req.query('token');
    if (tokenParam) {
      token = tokenParam;
    }
  }
  
  if (!token) {
    throw new Error('Missing or invalid Authorization header or token parameter');
  }
  
  // Set the session with the token and get user
  const { data: { session }, error: sessionError } = await supabase.auth.setSession({
    access_token: token,
    refresh_token: '', // Not needed for validation
  });
  
  if (sessionError || !session) {
    // Fallback: try getUser directly with the token
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    
    if (userError || !user) {
      throw new Error('Invalid or expired token');
    }
    
    // Create a minimal session object
    // Note: Session type requires these fields, but we don't have full session data
    const minimalSession = {
      access_token: token,
      token_type: 'bearer' as const,
      user: user,
      expires_at: null as number | null,
      expires_in: null as number | null,
      refresh_token: null as string | null,
    } as Session;
    
    return { user, session: minimalSession };
  }
  
  if (!session.user) {
    throw new Error('Session has no user');
  }
  
  return { user: session.user, session };
}

/**
 * Hono middleware for authentication
 * Validates user and injects userId and user into context
 * Usage: app.use('*', authMiddleware)
 */
export async function authMiddleware(c: Context, next: Next) {
  try {
    const { user } = await getAuthenticatedUser(c);
    
    // Inject user ID and user object into context
    c.set('userId', user.id);
    c.set('user', user);
    
    await next();
  } catch (error) {
    // Return 401 if authentication fails
    if (error instanceof Error && error.message.includes('Authorization')) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    return c.json({ 
      error: 'Authentication failed',
      message: error instanceof Error ? error.message : String(error)
    }, 401);
  }
}

/**
 * Extract user ID from context (after middleware has run)
 * @param c - Hono context
 * @returns User ID
 */
export function getUserId(c: Context): string {
  const userId = c.get('userId');
  if (!userId) {
    throw new Error('User ID not found in context. Make sure authMiddleware is applied.');
  }
  return userId;
}

/**
 * Extract user object from context (after middleware has run)
 * @param c - Hono context
 * @returns User object
 */
export function getUser(c: Context): User {
  const user = c.get('user') as User | undefined;
  if (!user) {
    throw new Error('User not found in context. Make sure authMiddleware is applied.');
  }
  return user;
}

/**
 * Check if request has valid authentication
 * @param c - Hono context
 * @returns true if authenticated, false otherwise
 */
export async function isAuthenticated(c: Context): Promise<boolean> {
  try {
    await getAuthenticatedUser(c);
    return true;
  } catch {
    return false;
  }
}

