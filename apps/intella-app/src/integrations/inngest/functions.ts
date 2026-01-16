/**
 * Unified Inngest function that handles all agent interactions
 * Handles simple responses, tool calls, sandbox operations, and streaming
 */

import { inngest, sessionChannel } from './client';
import { IntellaSDK, type TaskRequest } from '@intella/sdk';
import {
  initializeAgentForSession,
  buildTaskRequestFromSegments,
} from '@/lib/agent-orchestration';
import { SessionsService } from '@/services/sessions.service';
import { SegmentsService } from '@/services/segments.service';
import { mieltoClient } from '@/integrations/mielto/client';
import type { NewSegment, Segment } from '@/db/schema';
import type { Message, Attachment } from '@/types/sessions.types';
import { publishChunk } from '@/integrations/redis/client';
import { IdGenerator } from '@/utils/id.util';
import { StreamChunkData } from '@/integrations/shared/types';

const sessionsService = new SessionsService();
const segmentsService = new SegmentsService();

interface ProcessMessageEvent {
  name: 'session/message.process';
  data: {
    sessionId: string;
    userId: string;
    messages: Message[]; // The full message object to process
    agentId: string;
    modelId: string;
    sessionType?: 'chat' | 'task' | 'multi';
  };
}

// Configuration for context building
const CONTEXT_CONFIG = {
  maxSegments: 10, // Last n segments to include
  maxMemories: 5, // Last n memories from Mielto
};

export const processSessionMessage = inngest.createFunction(
  {
    id: 'process-session-message',
    name: 'Process Session Message',
    concurrency: {
      limit: 50,
      key: 'event.data.sessionId', // Per-session concurrency
    },
    throttle: {
      limit: 100,
      period: '1h',
      key: 'event.data.userId', // Per-user throttling
    },
  },
  { event: 'session/message.process' },
  async ({ event, step, publish }) => {
    const { sessionId, userId, messages, agentId, modelId, sessionType } = event.data as ProcessMessageEvent['data'];

    // Extract text content and attachments from user messages
    const userMessages = messages.filter(m => m.role === 'user');
    const userMessageText = userMessages
      .map(m => m.contents.find(c => c.type === 'text' && c.text)?.text)
      .filter(Boolean)
      .join('\n');

    // Extract attachments from the last user message (new message)
    const lastUserMessage = userMessages[userMessages.length - 1];
    const newMessageAttachments = lastUserMessage?.contents
      .filter(c => c.type === 'attachment' && c.attachments)
      .flatMap(c => c.attachments || []) || [];

    // Step 1: Build context
    const context = await step.run('build-context', async () => {
      // Get session
      const session = await sessionsService.findOne({ where: { id: { $eq: sessionId } } });
      if (!session) {
        throw new Error(`Session ${sessionId} not found`);
      }

      // Get last n segments of message type if it's an existing session
      let messageSegments: Segment[] = [];
      if (session.status !== 'pending') {
        const allSegments = await segmentsService.findBySessionIdOrdered(sessionId, 'desc');
        // Filter for message type segments and take last n
        messageSegments = allSegments
          .filter(seg => seg.type === 'message')
          .slice(0, CONTEXT_CONFIG.maxSegments)
          .reverse(); // Reverse to get chronological order
      }

      // Fetch profile memory and last n memories in parallel
      let mieltoMemories: Array<{ role: string; content: string }> = [];
      try {
        // Fetch both profile memory and last n memories in parallel
        const [profileMemory, lastNMemories] = await Promise.all([
          mieltoClient.getProfileMemory(userId),
          mieltoClient.searchMemories({
            user_id: userId,
            limit: CONTEXT_CONFIG.maxMemories,
            retrieval_method: 'last_n',
          }),
        ]);

        // Combine profile memory and last n memories
        const allMemories: Array<{ role: string; content: string }> = [];

        // Add profile memory if it exists
        if (profileMemory.profile) {
          allMemories.push({
            role: 'system',
            content: `Here is the current user's profile: <user_profile>${profileMemory.profile.memory}</user_profile>`,
          });
        }


        const memoryMessage = [
          "Here are the last 5 memories from the user:",
          "<user_memories>",
          ...lastNMemories.data.map(memory => `${memory.memory}\n`),
          "</user_memories>"
        ];

        allMemories.push({
          role: 'system',
          content: memoryMessage.join('\n'),
        });

        // Remove duplicates based on content and take unique memories
        const uniqueMemories = Array.from(
          new Map(allMemories.map(mem => [mem.content, mem])).values()
        );

        mieltoMemories = uniqueMemories.slice(0, CONTEXT_CONFIG.maxMemories);
      } catch (error) {
        // Log but don't fail if Mielto fetch fails
        console.warn('Failed to fetch Mielto memories:', error);
      }

      // Extract system prompt from session metadata or segments
      let systemPrompt: string | undefined;
      const systemSegments = messageSegments.filter(seg => seg.senderType === 'system');
      if (systemSegments.length > 0) {
        systemPrompt = systemSegments[systemSegments.length - 1].content || undefined;
      }

      // Convert existing messages, user prompts, system prompts to TaskRequest
      const taskRequest = buildTaskRequestFromSegments(
        messageSegments,
        userMessageText,
        systemPrompt,
        newMessageAttachments
      );

      // Optionally merge Mielto memories into the messages array
      if (mieltoMemories.length > 0) {
        const mieltoMessages = mieltoMemories.map(mem => ({
          role: mem.role as 'user' | 'assistant' | 'system',
          content: mem.content,
        }));

        // Insert Mielto memories before the new user message
        if (taskRequest.messages) {
          taskRequest.messages = [...mieltoMessages, ...taskRequest.messages];
        } else {
          taskRequest.messages = mieltoMessages;
        }
      }

      return {
        session,
        taskRequest,
        systemPrompt,
      };
    });


    console.log('context', context.taskRequest.messages);

    // Step 2: Execute agent
    const agentResponse = await step.run('execute-agent', async () => {
      // Initialize Intella SDK and agent
      const sdk = new IntellaSDK();
      await initializeAgentForSession(
        sdk,
        sessionId,
        agentId || context.session.agentId || undefined,
        modelId || context.session.modelId || undefined
      );

      let fullResponse = '';
      let usageMetadata: { promptTokens?: number; completionTokens?: number; totalTokens?: number } | undefined;
      const segmentId = IdGenerator.generatePrefixUlid('seg');

      // Create segment in DB before streaming starts (with status 'streaming')
      // This ensures segmentId exists from the first chunk
      const agentSegment: NewSegment = {
        id: segmentId,
        sessionId,
        parentId: null, // TODO: Track parent segment ID if needed
        mode: sessionType === 'chat' ? 'chat' : 'event',
        type: 'message',
        status: 'streaming', // Status is 'streaming' while chunks are being sent
        senderId: null,
        senderType: 'agent',
        content: '', // Will be updated after streaming completes
        agentId: agentId || context.session.agentId || null,
        modelId: modelId || context.session.modelId || null,
        attachments: {},
        segmentData: {},
        cost: {},
        metadata: {},
        checksum: null,
      };


      // Create the segment in DB
      await segmentsService.create(agentSegment);

      try {
        // Stream the agent response
        // Cast taskRequest since Inngest serializes step return values
        for await (const chunk of sdk.streamTask(context.taskRequest as unknown as TaskRequest)) {
          fullResponse += chunk.text;

          console.log('chunk', chunk);

          const streamChunk: StreamChunkData = {
            chunkId: IdGenerator.generatePrefixUlid('chunk'),
            chunk: chunk.text,
            segmentId: segmentId,
            isDone: chunk.isDone,
            type: 'text-delta',
            senderType: 'assistant',
            timestamp: Date.now(),
            data: null
          };

          await Promise.all([
            publishChunk(sessionId, streamChunk),
            publish(sessionChannel(sessionId).messages(streamChunk)),
          ]);

        }

        // Note: Usage metadata is not directly available from stream chunks
        // We'll need to estimate or get it from the agent's internal state
        // For now, we'll leave it empty and it can be populated later if needed

        return {
          segmentId: segmentId,
          text: fullResponse,
          agentType: sdk.getDefaultAgentType(),
          usage: usageMetadata,
        };
      } catch (error) {
        // Update segment status to failed
        try {
          await segmentsService.update(segmentId, {
            status: 'failed',
            content: fullResponse
          });
        } catch (updateError) {
          console.error('Failed to update segment status:', updateError);
        }

        // Publish error to frontend
        const errorMessage = error instanceof Error ? error.message : String(error);
        const errorStreamChunk: StreamChunkData = {
          chunk: `\n[Error: ${errorMessage}]`,
          segmentId: segmentId,
          isDone: true,
          type: 'error',
          senderType: 'system',
        };

        await Promise.all([
          publish(sessionChannel(sessionId).messages(errorStreamChunk)),
          publishChunk(sessionId, errorStreamChunk),
        ]);
        throw error;
      }
    });

    // Step 3: Record agent response (update existing segment)
    const recordedResponse = await step.run('record-response', async () => {
      try {
        // Update the existing segment with final content and status
        const updatedSegment = await segmentsService.update(agentResponse.segmentId, {
          status: 'completed',
          content: agentResponse.text,
          cost: agentResponse.usage ? {
            promptTokens: (agentResponse.usage as { promptTokens?: number }).promptTokens ?? 0,
            completionTokens: (agentResponse.usage as { completionTokens?: number }).completionTokens ?? 0,
            totalTokens: (agentResponse.usage as { totalTokens?: number }).totalTokens ?? 0,
          } : {},
          metadata: {
            agentType: agentResponse.agentType,
          },
        });

        if (!updatedSegment) {
          throw new Error(`Failed to update segment ${agentResponse.segmentId}`);
        }

        // Update session status if needed
        if (context.session.status === 'pending') {
          await sessionsService.update(sessionId, { status: 'active' });
        }

        // Publish final message with segment ID
        const doneStreamChunk: StreamChunkData = {
          chunk: '',
          segmentId: updatedSegment.id,
          isDone: true,
          type: 'done',
          senderType: 'assistant',
        };

        await Promise.all([
          publish(sessionChannel(sessionId).messages(doneStreamChunk)),
          publishChunk(sessionId, doneStreamChunk),
        ]);

        return {
          segmentId: updatedSegment.id,
          text: agentResponse.text,
          usage: agentResponse.usage,
        };
      } catch (error) {
        // Update session status on error
        await sessionsService.update(sessionId, { status: 'failed' });

        // Update segment status to failed
        try {
          await segmentsService.update(agentResponse.segmentId, {
            status: 'failed',
          });
        } catch (updateError) {
          console.error('Failed to update segment status:', updateError);
        }

        // Publish error
        const errorMessage = error instanceof Error ? error.message : String(error);
        const errorStreamChunk: StreamChunkData = {
          chunk: `\n[Error: ${errorMessage}]`,
          segmentId: agentResponse.segmentId,
          isDone: true,
          type: 'error',
          senderType: 'system',
        };
        await Promise.all([
          publish(sessionChannel(sessionId).messages(errorStreamChunk)),
          publishChunk(sessionId, errorStreamChunk),
        ]);

        throw error;
      }
    });

    return {
      success: true,
      sessionId,
      responseSegmentId: recordedResponse.segmentId,
      text: recordedResponse.text,
      usage: recordedResponse.usage,
    };
  }
);

interface GenerateTitleEvent {
  name: 'session/title.generate';
  data: {
    sessionId: string;
    userId: string;
    firstPrompt: string;
  };
}

/**
 * Generate session title using LLM based on first user prompt
 * Uses intella-lite agent with gpt-4o-mini model for cost efficiency
 */
export const generateSessionTitle = inngest.createFunction(
  {
    id: 'generate-session-title',
    name: 'Generate Session Title',
    concurrency: {
      limit: 20,
      key: 'event.data.sessionId',
    },
  },
  { event: 'session/title.generate' },
  async ({ event, step }) => {
    const { sessionId, userId, firstPrompt } = event.data as GenerateTitleEvent['data'];

    // Step 1: Generate title using LLM
    const generatedTitle = await step.run('generate-title', async () => {
      try {
        // Initialize Intella SDK with intella-lite agent and gpt-4o-mini model
        const sdk = new IntellaSDK();
        await initializeAgentForSession(
          sdk,
          sessionId,
          'intella-lite', // Explicitly use intella-lite agent
          'gpt-4o-mini'   // Explicitly use mini GPT model for cost efficiency
        );

        // Create a prompt for title generation
        const titlePrompt = `Generate a concise, descriptive title (maximum 60 characters) for a conversation that starts with this user prompt: "${firstPrompt}"

The title should:
- Be clear and specific
- Capture the main intent or topic
- Be professional and concise
- Not include quotation marks or special formatting

Respond with only the title, nothing else.`;

        const taskRequest: TaskRequest = {
          prompt: titlePrompt,
          messages: [],
          systemPrompt: 'You are a helpful assistant that generates concise, descriptive titles for conversations.',
        };

        // Execute the agent to generate title
        const response = await sdk.executeTask(taskRequest);
        let title = response.text.trim();

        // Clean up the title - remove quotes if present
        title = title.replace(/^["']|["']$/g, '').trim();

        // Ensure it's not too long (max 60 chars for title, but DB allows 255)
        if (title.length > 60) {
          title = title.substring(0, 57).trim() + '...';
        }

        // Fallback if empty or invalid
        if (!title || title.length === 0) {
          title = 'New Session';
        }

        return title;
      } catch (error) {
        console.error('Error generating title with LLM:', error);
        // Fallback to simple title generation
        const fallbackTitle = firstPrompt
          .trim()
          .substring(0, 60)
          .replace(/[.!?]$/, '')
          .trim() || 'New Session';
        return fallbackTitle;
      }
    });

    // Step 2: Update session with generated title and regenerate slug
    await step.run('update-session-title', async () => {
      const session = await sessionsService.findOne({ where: { id: { $eq: sessionId } } });
      if (!session) {
        throw new Error(`Session ${sessionId} not found`);
      }

      // Generate slug from title with session ID suffix (update method will handle this automatically)
      // But we'll generate it explicitly to ensure consistency
      const slug = sessionsService.generateSlug(generatedTitle, sessionId);

      // Update session with new title and slug
      // The update method will automatically regenerate slug if title changes, but we're setting both explicitly
      await sessionsService.update(sessionId, {
        title: generatedTitle,
        slug,
      });

      return { title: generatedTitle, slug };
    });

    return {
      success: true,
      sessionId,
      title: generatedTitle,
    };
  }
);

// Export all functions
export const functions = [processSessionMessage, generateSessionTitle];

