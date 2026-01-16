/**
 * Redis client for Stream-based streaming
 * Uses Redis Streams (XADD, XREADGROUP, XGROUP) for true streaming semantics
 * Uses official node-redis client for native blocking support
 */

import { createClient, type RedisClientType } from 'redis';
import { IdGenerator } from '@/utils/id.util';
import { StreamChunkData } from '../shared/types';

// Initialize Redis client
let redisClient: RedisClientType | null = null;

async function getRedisClient(): Promise<RedisClientType | null> {
  // Return cached client if available and connected
  if (redisClient && redisClient.isOpen) {
    return redisClient;
  }

  // Check if Redis is configured
  const redisUrl = process.env.REDIS_URL;

  if (!redisUrl) {
    // Redis is optional - graceful degradation
    console.warn('Redis not configured. SSE streaming via Redis will be unavailable.');
    return null;
  }

  try {
    // Create new client
    redisClient = createClient({
      url: redisUrl,
    });

    // Handle connection errors
    redisClient.on('error', (err) => {
      console.error('Redis Client Error:', err);
    });

    // Connect to Redis
    if (!redisClient.isOpen) {
      await redisClient.connect();
    }

    return redisClient;
  } catch (error) {
    console.error('Failed to initialize Redis client:', error);
    return null;
  }
}

/**
 * Ensure consumer group exists for a stream
 * @param streamKey - Stream key
 * @param groupName - Consumer group name
 */
async function ensureConsumerGroup(
  streamKey: string,
  groupName: string
): Promise<void> {
  const client = await getRedisClient();
  if (!client) {
    throw new Error('Redis not configured');
  }

  try {
    // Try to create the consumer group
    // Use '0' as ID to read from the beginning, MKSTREAM to create stream if it doesn't exist
    await client.xGroupCreate(streamKey, groupName, '0', {
      MKSTREAM: true,
    });
  } catch (error: any) {
    // If group already exists (BUSYGROUP), that's fine - ignore the error
    // Otherwise, rethrow the error
    if (error?.message && !error.message.includes('BUSYGROUP')) {
      throw error;
    }
  }
}

/**
 * Publish a chunk to Redis Stream
 * @param sessionId - Session ID
 * @param chunk - Chunk data to publish
 */
export async function publishChunk(
  sessionId: string,
  chunk: StreamChunkData
): Promise<void> {
  const client = await getRedisClient();
  if (!client) {
    // Redis not configured - silently fail (graceful degradation)
    return;
  }

  try {
    const streamKey = `session:${sessionId}:stream`;
    
    // Generate chunkId if not provided
    const chunkId = chunk.chunkId || IdGenerator.generatePrefixUlid('chunk');
    
    // Use XADD to add message to stream
    // Use '*' for auto-generated message ID
    // Store chunk data as stream fields
    await client.xAdd(streamKey, '*', {
      chunkId: chunkId,
      chunk: chunk.chunk || '',
      segmentId: chunk.segmentId || '',
      isDone: chunk.isDone ? 'true' : 'false',
      type: chunk.type || 'text-delta',
      senderType: chunk.senderType || '',
      timestamp: String(chunk.timestamp || Date.now()),
      data: chunk.data ? JSON.stringify(chunk.data) : '',
    });
    
    // Set expiration on the stream (1 hour)
    // await client.expire(streamKey, 3600);
  } catch (error) {
    // Log but don't throw - graceful degradation
    console.error('Failed to publish chunk to Redis stream:', error);
  }
}

/**
 * Publish a complete segment event to Redis Stream
 * @param sessionId - Session ID
 * @param segment - Segment event data to publish
 */
export async function publishSegment(
  sessionId: string,
  segment: StreamChunkData
): Promise<void> {
  // publishSegment is essentially the same as publishChunk
  // but semantically indicates a complete segment event
  await publishChunk(sessionId, segment);
}

/**
 * Helper function to parse Redis stream message into StreamChunkData
 */
function parseStreamMessage(message: Record<string, string>): StreamChunkData {
  return {
    chunkId: message.chunkId || undefined,
    chunk: message.chunk || '',
    segmentId: message.segmentId || null,
    isDone: message.isDone === 'true',
    type: (message.type as 'text-delta' | 'tool_call' | 'thinking' | 'tool_result' | 'attachments' | 'done' | 'error') || 'text-delta',
    senderType: (message.senderType as 'user' | 'assistant' | 'system') || undefined,
    timestamp: message.timestamp ? parseInt(message.timestamp, 10) : Date.now(),
    data: message.data ? (() => {
      try {
        return JSON.parse(message.data);
      } catch {
        return message.data;
      }
    })() : undefined,
  };
}

/**
 * Get historical messages from a Redis stream
 * Uses XRANGE to read all messages, then filters based on resumption parameters
 * @param sessionId - Session ID
 * @param afterChunkId - Optional chunkId to resume from (loads history up to this chunk, then new messages)
 * @param afterSegmentId - Optional segmentId to resume from (loads history up to this segment, then new messages)
 * @returns Async iterator that yields historical chunks
 */
export async function* getHistory(
  sessionId: string,
  afterChunkId?: string,
  afterSegmentId?: string
): AsyncGenerator<StreamChunkData, void, unknown> {
  const client = await getRedisClient();
  if (!client) {
    throw new Error('Redis not configured');
  }

  const streamKey = `session:${sessionId}:stream`;

  try {
    // Read all messages from the stream using XRANGE (bypasses consumer groups)
    // This ensures we can always read full history regardless of ACK state
    const allMessages = await client.xRange(streamKey, '-', '+');


    if (allMessages && allMessages.length > 0) {
      // Convert Redis stream messages to chunk data
      const chunks: StreamChunkData[] = [];
      let foundResumePoint = false;
      let skipSegmentId: string | null = null; // Track segmentId to skip when resuming from segmentId
      
      for (const msg of allMessages) {
        try {
          const chunkId = msg.message.chunkId || null;
          const segmentId = msg.message.segmentId || null;
          
          // // Check if we should resume from this point
          // if (afterChunkId && chunkId === afterChunkId) {
          //   foundResumePoint = true;
          //   // Skip this chunk and all previous ones, start from next
          //   continue;
          // }
          
          // if (afterSegmentId && segmentId === afterSegmentId) {
          //   foundResumePoint = true;
          //   skipSegmentId = segmentId; // Mark this segmentId to skip all its chunks
          //   // Skip this chunk and continue skipping until we find a different segmentId
          //   continue;
          // }
          
          // // If we're skipping a segmentId, continue skipping until we find a different one
          // if (skipSegmentId && segmentId === skipSegmentId) {
          //   continue;
          // } else if (skipSegmentId) {
          //   // We've moved past the skipped segment, clear the flag
          //   skipSegmentId = null;
          // }
          
          // // If we haven't found resume point yet, skip this chunk
          // if ((afterChunkId || afterSegmentId) && !foundResumePoint) {
          //   continue;
          // }
          
          const chunk = parseStreamMessage(msg.message);
          chunks.push(chunk);
        } catch (parseError) {
          console.error('Failed to parse chunk from Redis stream:', parseError);
        }
      }

      console.log('chunks', chunks.length);

      // Yield chunks in chronological order (don't combine - send each chunk individually)
      // This allows clients to track individual chunks with their chunkIds
      // Yield ALL historical chunks - don't stop at done chunks, as there may be more segments
      for (const chunk of chunks) {
        yield chunk;
      }
    }
  } catch (error) {
    console.error('Error reading history from Redis stream:', error);
    // Don't throw - allow caller to handle gracefully
  }
}

/**
 * Create a subscriber for a session using Redis Streams
 * Uses XREADGROUP with blocking reads for true streaming
 * @param sessionId - Session ID
 * @param readHistory - Whether to read all historical messages first (default: true)
 * @param groupName - Optional consumer group name. If provided, uses this for consistent grouping. Defaults to 'sse-consumers'
 * @param afterChunkId - Optional chunkId to resume from (loads history up to this chunk, then new messages)
 * @param afterSegmentId - Optional segmentId to resume from (loads history up to this segment, then new messages)
 * @returns Async iterator that yields chunks
 */
export async function* createSubscriber(
  sessionId: string,
  groupName?: string,
): AsyncGenerator<StreamChunkData, void, unknown> {
  const client = await getRedisClient();
  if (!client) {
    throw new Error('Redis not configured');
  }

  const streamKey = `session:${sessionId}:stream`;
  // Use provided groupName or default to 'sse-consumers'
  // If groupName is provided, same client will get consistent group for reconnections
  const finalGroupName = groupName || 'sse-consumers';
  // Generate unique consumer name for this connection
  const consumerName = `consumer-${Date.now()}-${Math.random().toString(36).substring(7)}`;
  
  // Ensure consumer group exists
  await ensureConsumerGroup(streamKey, finalGroupName);

  const blockTime = 50; // Block for 1 second (can be increased for better efficiency)
  const maxWaitTime = 10 * 60 * 1000; // 10 minutes max
  const startTime = Date.now();

  const newMessageIds: string[] = [];
  while (Date.now() - startTime < maxWaitTime) {
    try {
      // Use XREADGROUP to read new messages
      // Official redis client supports blocking reads
      const messages = await client.xReadGroup(
        finalGroupName,
        consumerName,
        [
          {
            key: streamKey,
            id: '>', // Read new messages only
          },
        ],
        {
          COUNT: 1000, // Read up to 1000 messages at a time for better efficiency
          BLOCK: blockTime, // Block for new messages
        }
      );

      // Process messages
      // xReadGroup returns null when no messages, or an array of stream data
      if (messages && Array.isArray(messages) && messages.length > 0) {
        const streamData = messages[0];
        if (streamData.messages && streamData.messages.length > 0) {
          for (const message of streamData.messages) {
            try {
              // Convert stream fields back to chunk data
              const chunk = parseStreamMessage(message.message);

              // Yield immediately for real-time streaming
              yield chunk;

              // ACK immediately after yielding to ensure Redis knows message was processed
              // This is critical for real-time streaming - unacked messages can block new ones
              try {
                await client.xAck(streamKey, finalGroupName, message.id);
              } catch (ackError) {
                console.error('Failed to ACK message:', ackError);
                // Still collect for batch ACK at end as fallback
                newMessageIds.push(message.id);
              }
            } catch (parseError) {
              console.error('Failed to parse chunk from Redis stream:', parseError);
            }
          }
        }
      }
      // Continue loop - blocking read will wait for new messages
    } catch (error) {
      console.error('Error reading from Redis stream:', error);
      // On error, continue with a small delay
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  // ACK any remaining messages when the stream ends (timeout or connection close)
  // This is a fallback for any messages that failed to ACK individually
  if (newMessageIds.length > 0) {
    try {
      await client.xAck(streamKey, finalGroupName, newMessageIds);
    } catch (ackError) {
      console.error('Failed to ACK messages on stream end:', ackError);
    }
  }
}

/**
 * Check if Redis is available
 */
export async function isRedisAvailable(): Promise<boolean> {
  const client = await getRedisClient();
  if (!client) {
    return false;
  }
  
  try {
    // Test connection with a ping
    await client.ping();
    return true;
  } catch (error) {
    return false;
  }
}
