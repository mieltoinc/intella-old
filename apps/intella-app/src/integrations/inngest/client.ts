/**
 * Inngest client configuration with Realtime middleware for streaming
 */

import { Inngest } from 'inngest';
import { channel, topic } from '@inngest/realtime';
import { realtimeMiddleware } from '@inngest/realtime/middleware';
import { StreamChunkData } from '@/integrations/shared/types';

// Initialize Inngest client with Realtime middleware
export const inngest = new Inngest({
  id: process.env.INNGEST_APP_ID || 'intella-app',
  eventKey: process.env.INNGEST_EVENT_KEY,
  middleware: [realtimeMiddleware()],
  checkpointing: true // Enable checkpointing for reliable event processing
});

// Define session channel for streaming agent responses
export const sessionChannel = channel((sessionId: string) => `session:${sessionId}`)
  .addTopic(
    topic('messages').type<StreamChunkData>()
  );

