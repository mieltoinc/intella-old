/**
 * Redis Stream client for bidirectional communication
 */

import { createClient, type RedisClientType } from 'redis';
import type { CommandMessage, ResultMessage } from './types.js';

let redisClient: RedisClientType | null = null;

/**
 * Get or create Redis client
 */
async function getRedisClient(redisUrl: string): Promise<RedisClientType> {
  if (redisClient && redisClient.isOpen) {
    return redisClient;
  }

  try {
    redisClient = createClient({
      url: redisUrl,
    });

    redisClient.on('error', (err) => {
      console.error('Redis Client Error:', err);
    });

    if (!redisClient.isOpen) {
      await redisClient.connect();
    }

    return redisClient;
  } catch (error) {
    console.error('Failed to initialize Redis client:', error);
    throw error;
  }
}

/**
 * Ensure consumer group exists for a stream
 */
async function ensureConsumerGroup(
  client: RedisClientType,
  streamKey: string,
  groupName: string
): Promise<void> {
  try {
    await client.xGroupCreate(streamKey, groupName, '0', {
      MKSTREAM: true,
    });
  } catch (error: any) {
    // If group already exists (BUSYGROUP), that's fine
    if (error?.message && !error.message.includes('BUSYGROUP')) {
      throw error;
    }
  }
}

/**
 * Create a subscriber for command stream
 */
export async function* createCommandSubscriber(
  redisUrl: string,
  sandboxId: string
): AsyncGenerator<CommandMessage, void, unknown> {
  const client = await getRedisClient(redisUrl);
  const streamKey = `sandbox:${sandboxId}:commands`;
  const groupName = 'cli-consumers';
  const consumerName = `consumer-${Date.now()}-${Math.random().toString(36).substring(7)}`;

  // Ensure consumer group exists
  await ensureConsumerGroup(client, streamKey, groupName);

  const blockTime = 1000; // Block for 1 second
  const maxWaitTime = 10 * 60 * 1000; // 10 minutes max
  const startTime = Date.now();

  // Read new messages
  while (Date.now() - startTime < maxWaitTime) {
    try {
      const messages = await client.xReadGroup(
        groupName,
        consumerName,
        [
          {
            key: streamKey,
            id: '>', // Read new messages only
          },
        ],
        {
          COUNT: 100,
          BLOCK: blockTime,
        }
      );

      if (messages && Array.isArray(messages) && messages.length > 0) {
        const streamData = messages[0];
        if (streamData.messages && streamData.messages.length > 0) {
          for (const message of streamData.messages) {
            try {
              // Parse command message from Redis stream fields
              const msg = message.message;
              const cmd: CommandMessage = {
                id: (msg.id as string) || message.id,
                type: (msg.type as string) as CommandMessage['type'],
                command: msg.command as string | undefined,
                code: msg.code as string | undefined,
                language: msg.language as string | undefined,
                path: msg.path as string | undefined,
                content: msg.content as string | undefined,
                prompt: msg.prompt as string | undefined,
                agentType: msg.agentType as string | undefined,
                options: msg.options
                  ? (typeof msg.options === 'string' 
                      ? JSON.parse(msg.options) 
                      : msg.options)
                  : undefined,
                timestamp: msg.timestamp
                  ? parseInt(String(msg.timestamp), 10)
                  : Date.now(),
              };

              yield cmd;

              // ACK the message
              await client.xAck(streamKey, groupName, message.id);
            } catch (parseError) {
              console.error('Failed to parse command from Redis stream:', parseError);
            }
          }
        }
      }
    } catch (error) {
      console.error('Error reading from Redis stream:', error);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
}

/**
 * Publish result to Redis stream
 */
export async function publishResult(
  redisUrl: string,
  sandboxId: string,
  result: ResultMessage
): Promise<void> {
  const client = await getRedisClient(redisUrl);
  const streamKey = `sandbox:${sandboxId}:results`;

  try {
    await client.xAdd(streamKey, '*', {
      commandId: result.commandId,
      type: result.type,
      result: result.result ? JSON.stringify(result.result) : '',
      error: result.error || '',
      timestamp: String(result.timestamp),
    });
  } catch (error) {
    console.error('Failed to publish result to Redis stream:', error);
    throw error;
  }
}

/**
 * Publish stream chunk to Redis stream
 * Used for streaming agent responses chunk-by-chunk
 */
export async function publishStreamChunk(
  redisUrl: string,
  sandboxId: string,
  commandId: string,
  chunk: string,
  isDone: boolean
): Promise<void> {
  const client = await getRedisClient(redisUrl);
  const streamKey = `sandbox:${sandboxId}:results`;

  try {
    await client.xAdd(streamKey, '*', {
      commandId,
      type: 'stream-chunk',
      chunk,
      isDone: isDone ? 'true' : 'false',
      timestamp: String(Date.now()),
    });
  } catch (error) {
    console.error('Failed to publish stream chunk to Redis stream:', error);
    throw error;
  }
}

/**
 * Publish heartbeat to Redis stream
 */
export async function publishHeartbeat(
  redisUrl: string,
  sandboxId: string
): Promise<void> {
  const client = await getRedisClient(redisUrl);
  const streamKey = `sandbox:${sandboxId}:heartbeat`;

  try {
    await client.xAdd(streamKey, '*', {
      timestamp: String(Date.now()),
      status: 'alive',
    });
  } catch (error) {
    console.error('Failed to publish heartbeat:', error);
  }
}

/**
 * Close Redis client
 */
export async function closeRedisClient(): Promise<void> {
  if (redisClient && redisClient.isOpen) {
    await redisClient.quit();
    redisClient = null;
  }
}
