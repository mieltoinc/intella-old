/**
 * Session send endpoint
 * Sends a new message to an existing session
 * Route: /sessions/{id}/send
 */

import { Hono } from 'hono';
import { authMiddleware, getUserId } from '../../src/lib/auth';
import { SessionsService } from '../../src/services/sessions.service';
import { SegmentsService } from '../../src/services/segments.service';
import { convertMessageToSegment } from '../../src/lib/sessions';
import { inngest } from '../../src/integrations/inngest/client';
import { publishChunk } from '../../src/integrations/redis/client';
import type { Message } from '../../src/types/sessions.types';
import { z } from 'zod';


const app = new Hono();

// Apply auth middleware to all routes
app.use('*', authMiddleware);

const sessionsService = new SessionsService();
const segmentsService = new SegmentsService();

// Validation schema
const sendMessageSchema = z.object({
  message: z.object({
    id: z.string().optional(),
    role: z.enum(['user', 'assistant']).default('user'),
    contents: z.array(z.object({
      type: z.enum(['text', 'attachment', 'data-annotation']).default('text'),
      text: z.string().optional(),
      attachments: z.array(z.any()).optional(),
      data: z.array(z.any()).optional(),
    })),
  }),
  agent_id: z.string().optional(),
  model_id: z.string().optional(),
});

app.post('/', async (c) => {
  try {
    // Get user ID from context (injected by authMiddleware)
    const userId = getUserId(c);

    // Get session ID from parent route params (extracted from route path: /sessions/{id}/send)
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

    // Parse and validate request body
    const body = await c.req.json();
    const validationResult = sendMessageSchema.safeParse(body);
    
    if (!validationResult.success) {
      return c.json({
        error: 'Invalid request body',
        details: validationResult.error.errors,
      }, 400);
    }

    const { message } = validationResult.data;

    // Convert message to segment and save
    const agentId = body.agent_id || session.agentId!;
    const modelId = body.model_id || session.modelId!;
    const segment = convertMessageToSegment(message as Message, sessionId, agentId, modelId, userId);
    
    // Set senderId from userId

    const createdSegment = await segmentsService.create(segment);

    // Publish user message to stream
    if (message.role === 'user') {
      const textContent = message.contents
        .filter(c => c.type === 'text' && c.text)
        .map(c => c.text)
        .join('\n')
        .trim();
      
      await publishChunk(sessionId, {
        chunk: textContent,
        chunkId: `chunk-${createdSegment.id}`,
        segmentId: createdSegment.id,
        isDone: true,
        type: 'text-delta',
        senderType: 'user',
      });
    }

    // Trigger Inngest function to process the message
    await inngest.send({
      name: 'session/message.process',
      data: {
        sessionId: session.id,
        userId,
        messages: [message], // Send as array to match function interface
        agentId: agentId,
        modelId: modelId,
        sessionType: session.type as 'chat' | 'task' | 'multi',
      },
    });

    // Return created segment
    return c.json({
      segment: {
        id: createdSegment.id,
        status: createdSegment.status,
        createdAt: createdSegment.createdAt,
      },
    }, 201);
  } catch (error) {
    console.error('Error sending message:', error);

    return c.json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    }, 500);
  }
});

export default app;

