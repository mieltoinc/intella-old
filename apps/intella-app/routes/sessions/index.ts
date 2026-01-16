/**
 * Session endpoint
 * Gets a session and all its segments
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

    // Get session ID from URL params (extracted from route path: /sessions/{id})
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
      session: {
        id: session.id,
        title: session.title,
        slug: session.slug,
        type: session.type,
        status: session.status,
        agentId: session.agentId,
        modelId: session.modelId,
        cost: session.cost,
        metadata: session.metadata,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
      },
      segments,
    }, 200);
  } catch (error) {
    console.error('Error fetching session:', error);

    return c.json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    }, 500);
  }
});

export default app;

