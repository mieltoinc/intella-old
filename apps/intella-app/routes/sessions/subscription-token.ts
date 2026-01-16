/**
 * Subscription token endpoint
 * Generates Inngest Realtime subscription tokens for client-side WebSocket subscriptions
 */

import { Hono } from 'hono';
import { authMiddleware, getUserId } from '../../src/lib/auth';
import { SessionsService } from '../../src/services/sessions.service';
import { inngest, sessionChannel } from '../../src/integrations/inngest/client';
import { getSubscriptionToken } from '@inngest/realtime';

const app = new Hono();

// Apply auth middleware to all routes
app.use('*', authMiddleware);

const sessionsService = new SessionsService();

app.get('/:sessionId', async (c) => {
  try {
    // Get user ID from context (injected by authMiddleware)
    const userId = getUserId(c);

    // Get session ID from URL params
    const sessionId = c.req.param('sessionId');
    if (!sessionId) {
      return c.json({ error: 'Session ID is required' }, 400);
    }

    // Verify session exists and belongs to user
    const session = await sessionsService.findOne({
      where: {
        id: { $eq: sessionId },
        userId: { $eq: userId },
      },
    });

    if (!session) {
      return c.json({ error: 'Session not found' }, 404);
    }

    // Generate subscription token
    const channel = `session:${sessionId}`;
    const topics = ['messages'];

    const token = await getSubscriptionToken(inngest, {
      channel,
      topics,
    });

    return c.json({
      token,
      channel,
      topics,
    });
  } catch (error) {
    console.error('Error generating subscription token:', error);

    return c.json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    }, 500);
  }
});

export default app;

