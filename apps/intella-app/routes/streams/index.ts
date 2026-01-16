/**
 * Stream endpoint
 * SSE endpoint that subscribes to Redis and streams chunks to clients
 * Route: /streams/{sessionId}
 */

import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { authMiddleware, getUserId } from '../../src/lib/auth';
import { SessionsService } from '../../src/services/sessions.service';
import { createSubscriber, getHistory, isRedisAvailable } from '../../src/integrations/redis/client';

const app = new Hono();

// Apply auth middleware to all routes
app.use('*', authMiddleware);

const sessionsService = new SessionsService();

app.get('/', async (c) => {
  try {
    // Get user ID from context (injected by authMiddleware)
    const userId = getUserId(c);

    // Get session ID from URL params (extracted from route path: /streams/{sessionId})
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

    // Check if Redis is available
    if (!(await isRedisAvailable())) {
      return c.json({
        error: 'Redis not configured',
        message: 'SSE streaming requires Redis to be configured'
      }, 503);
    }

    // Parse history query parameter (default: true for backward compatibility)
    const historyParam = c.req.query('history');
    const readHistory = historyParam === undefined || historyParam === 'true';

    // Parse clientId query parameter for consistent consumer group
    // If provided, same client will get consistent group for reconnections
    const clientId = c.req.query('clientId') || userId;
    const groupName = clientId ? `sse-consumers-${clientId}` : 'sse-consumers';

    // Parse resumption parameters
    const afterChunkId = c.req.query('chunkId') || undefined;
    const afterSegmentId = c.req.query('segmentId') || undefined;

    return streamSSE(c, async (stream) => {
      try {
        // Send initial connection message
        await stream.writeSSE({
          data: JSON.stringify({ type: 'connected', sessionId }),
        });



        if (readHistory) {
          try {
            for await (const chunk of getHistory(sessionId, afterChunkId, afterSegmentId)) {
              await stream.writeSSE({
                data: JSON.stringify({
                  type: 'chunk',
                  chunkId: chunk.chunkId,
                  chunk: chunk.chunk,
                  segmentId: chunk.segmentId,
                  isDone: chunk.isDone,
                  chunkType: chunk.type,
                  senderType: chunk.senderType,
                  data: chunk.data,
                  timestamp: chunk.timestamp,
                }),
              });
            }
          } catch (error) {
            console.error('Error reading history from Redis stream:', error);
            // Continue to new message reading phase even if history read fails
          }
        }


        // Subscribe to Redis channel with history parameter, group name, and resumption parameters
        const subscription = createSubscriber(
          sessionId,
          groupName,
        );

        // Stream messages from Redis to SSE
        try {
          for await (const chunk of subscription) {
            // Send chunk to client via SSE
            await stream.writeSSE({
              data: JSON.stringify({
                type: 'chunk',
                chunkId: chunk.chunkId,
                chunk: chunk.chunk,
                segmentId: chunk.segmentId,
                isDone: chunk.isDone,
                chunkType: chunk.type,
                senderType: chunk.senderType,
                data: chunk.data,
                timestamp: chunk.timestamp,
              }),
            });

            // Send done event for the segment, but don't close the stream
            // The stream should continue to receive more segments
            if (chunk.isDone || chunk.type === 'done') {
              await stream.writeSSE({
                data: JSON.stringify({ type: 'done', segmentId: chunk.segmentId, isDone: chunk.isDone }),
              });
              // Don't break - continue streaming to receive more segments
            }
          }
        } catch (subscriptionError) {
          console.error('Subscription error:', subscriptionError);
          await stream.writeSSE({
            data: JSON.stringify({
              type: 'error',
              error: subscriptionError instanceof Error ? subscriptionError.message : String(subscriptionError),
            }),
          });
          // Send disconnect message before closing
          await stream.writeSSE({
            data: JSON.stringify({
              type: 'disconnect',
              reason: 'Subscription error',
            }),
          });
          await stream.close();
        }
      } catch (error) {
        console.error('Error setting up stream:', error);
        try {
          await stream.writeSSE({
            data: JSON.stringify({
              type: 'error',
              error: error instanceof Error ? error.message : String(error),
            }),
          });
          // Send disconnect message before closing
          await stream.writeSSE({
            data: JSON.stringify({
              type: 'disconnect',
              reason: 'Stream setup error',
            }),
          });
          await stream.close();
        } catch (closeError) {
          // Ignore close errors
        }
      }
    });
  } catch (error) {
    console.error('Error setting up stream:', error);

    return c.json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    }, 500);
  }
});

export default app;

