/**
 * Session segments endpoint
 * Fetches all segments for a session
 * Route: /sessions/{id}/segments
 */

import { Hono } from 'hono';
import { authMiddleware, getUserId } from '../../src/lib/auth';
import { SessionsService } from '../../src/services/sessions.service';
import { SegmentsService } from '../../src/services/segments.service';

const app = new Hono();

// Apply auth middleware to all routes
app.use('*', authMiddleware);

const sessionsService = new SessionsService();
const segmentsService = new SegmentsService();

app.get('/', async (c) => {
  try {
    // Get user ID from context (injected by authMiddleware)
    const userId = getUserId(c);

    // Get session ID from parent route params (extracted from route path: /sessions/{id}/segments)
    const sessionId = c.req.param('id');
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

    // Fetch all segments for the session, ordered by creation time
    const segments = await segmentsService.findBySessionIdOrdered(sessionId, 'asc');

    return c.json({
      data: segments,
    }, 200);
  } catch (error) {
    console.error('Error fetching segments:', error);

    return c.json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    }, 500);
  }
});

export default app;

