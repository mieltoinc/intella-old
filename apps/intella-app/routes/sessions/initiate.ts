/**
 * Session initiate endpoint
 * Creates a new session, saves messages as segments, and triggers agent processing
 */

import { Hono } from 'hono';
import { authMiddleware, getUserId } from '../../src/lib/auth';
import { SessionsService } from '../../src/services/sessions.service';
import { SegmentsService } from '../../src/services/segments.service';
import { convertMessagesToSegments, generateSessionTitle, generateSessionSlug } from '../../src/lib/sessions';
import { inngest } from '../../src/integrations/inngest/client';
import { publishChunk } from '../../src/integrations/redis/client';
import type { SessionInitiate } from '../../src/types/sessions.types';
import { z } from 'zod';
import { IdGenerator } from '../../src/utils/id.util';


const app = new Hono();

// Apply auth middleware to all routes
app.use('*', authMiddleware);

const sessionsService = new SessionsService();
const segmentsService = new SegmentsService();

// Validation schema
const sessionInitiateSchema = z.object({
  id: z.string().min(5).optional(),
  type: z.enum(['chat', 'task', 'multi']).default('multi'),
  messages: z.array(z.object({
    id: z.string().default(crypto.randomUUID()),
    role: z.enum(['user', 'assistant']).default('user'),
    contents: z.array(z.object({
      type: z.enum(['text', 'attachment', 'data-annotation']).default('text'),
      text: z.string().optional(),
      attachments: z.array(z.any()).optional(),
      data: z.array(z.any()).optional(),
    })),
  })).min(1,
    { message: 'At least one message is required' }),
  agent_id: z.string().optional(),
  model_id: z.string().optional(),
});

app.post('/', async (c) => {
  try {
    // Get user ID from context (injected by authMiddleware)
    const userId = getUserId(c);

    // Parse and validate request body
    const body = await c.req.json();
    const validationResult = sessionInitiateSchema.safeParse(body);
    
    if (!validationResult.success) {
      return c.json({
        error: 'Invalid request body',
        details: validationResult.error.errors,
      }, 400);
    }

    const data = validationResult.data as SessionInitiate;

    // Generate initial title and slug from first message (will be improved by LLM)
    const initialTitle = generateSessionTitle(data.messages);

    const id = data?.id || IdGenerator.generatePrefixUlid('sess');
    
    // Create session with initial title
    const session = await sessionsService.create({
      id,
      userId,
      title: initialTitle,
      slug: generateSessionSlug(initialTitle, id), // Will be set after session creation with session ID
      type: data.type,
      status: 'pending',
      agentId: data.agent_id || "intella-lite",
      modelId: data.model_id || "gpt-4o-mini",
      cost: {},
      metadata: {},
    });

    // Convert messages to segments (all with null parentId initially)
    const segmentsToCreate = convertMessagesToSegments(data.messages, session.id, session.agentId!, session.modelId!, userId);
    
    // Create all segments in a single batch operation
    const createdSegments = await segmentsService.createMany(segmentsToCreate);
   
    // Publish user messages to stream
    for (let i = 0; i < data.messages.length; i++) {
      const message = data.messages[i];
      const segment = createdSegments[i];
      
      if (message.role === 'user' && segment) {
        const textContent = message.contents
          .filter(c => c.type === 'text' && c.text)
          .map(c => c.text)
          .join('\n')
          .trim();
        
        await publishChunk(session.id, {
          chunk: textContent,
          chunkId: `chunk-${segment.id}`,
          segmentId: segment.id,
          isDone: true,
          type: 'text-delta',
          senderType: 'user',
        });
      }
    }

    // Trigger Inngest function to process the message (only if we have a user message)
    await inngest.send({
      name: 'session/message.process',
      data: {
        sessionId: session.id,
        userId,
        messages: data.messages,
        agentId: session.agentId!,
        modelId: session.modelId!,
        sessionType: data.type,
      },
    });

     // Extract first user prompt for title generation
     const firstUserMessage = data.messages.find(msg => msg.role === 'user');
     const firstPrompt = firstUserMessage?.contents
       .find(c => c.type === 'text' && c.text)?.text || '';
 
     // Trigger Inngest function to generate title using LLM (async, non-blocking)
     // Uses intella-lite agent with gpt-4o-mini model
     if (firstPrompt) {
       await inngest.send({
         name: 'session/title.generate',
         data: {
           sessionId: session.id,
           userId,
           firstPrompt,
         },
       });
     }

    // Return created session and initial response
    return c.json({
      session: {
        id: session.id,
        title: session.title,
        slug: session.slug,
        type: session.type,
        status: session.status,
        agentId: session.agentId,
        modelId: session.modelId,
        createdAt: session.createdAt,
      },
      segments: createdSegments,
    }, 201);
  } catch (error) {
    console.error('Error initiating session:', error);

    return c.json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    }, 500);
  }
});

export default app;
