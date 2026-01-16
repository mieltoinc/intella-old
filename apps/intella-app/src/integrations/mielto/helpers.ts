/**
 * Mielto Helper Functions
 * Convenience functions for common Mielto operations using AI SDK
 */

import { generateText, streamText, type ModelMessage } from 'ai';
import { createMieltoModel } from './provider';
import { mieltoClient } from "./client";
import {
  MieltoCreateConversationRequest,
  MieltoAddMessageRequest,
} from "../../types/mielto.types";

/**
 * Send a chat message and get AI response using AI SDK
 * This uses AI SDK's generateText for non-streaming responses
 */
export async function sendChatMessage(
  message: string,
  options?: {
    userId?: string;
    conversationId?: string;
    model?: string;
    systemPrompt?: string;
    collectionIds?: string[];
    enableMemories?: boolean;
    maxTokens?: number;
    temperature?: number;
  }
): Promise<string> {
  const messages: ModelMessage[] = [];

  // Add system prompt if provided
  if (options?.systemPrompt) {
    messages.push({
      role: "system",
      content: options.systemPrompt,
    });
  }

  // Add user message
  messages.push({
    role: "user",
    content: message,
  });

  // Create Mielto model with options
  // Ensure model is always a string
  const model = createMieltoModel({
    userId: options?.userId,
    conversationId: options?.conversationId,
    collectionIds: options?.collectionIds,
    enableMemories: options?.enableMemories,
    model: options?.model ? String(options.model) : undefined,
  });

  // Generate text using AI SDK
  const result = await generateText({
    model: model,
    messages,
    maxOutputTokens: options?.maxTokens,
    temperature: options?.temperature,
  });

  return result.text;
}

/**
 * Stream a chat message response using AI SDK
 * Returns a ReadableStream for streaming responses
 */
export async function streamChatMessage(
  message: string,
  options?: {
    userId?: string;
    conversationId?: string;
    model?: string;
    systemPrompt?: string;
    collectionIds?: string[];
    enableMemories?: boolean;
    maxTokens?: number;
    temperature?: number;
    previousMessages?: ModelMessage[];
  }
) {
  const messages: ModelMessage[] = [];

  // Add system prompt if provided
  if (options?.systemPrompt) {
    messages.push({
      role: "system",
      content: options.systemPrompt,
    });
  }

  // Add previous messages if provided (last 5 messages)
  if (options?.previousMessages && options.previousMessages.length > 0) {
    const lastMessages = options.previousMessages.slice(-5); // Get last 5 messages
    messages.push(...lastMessages);
  }

  // Add user message
  messages.push({
    role: "user",
    content: message,
  });

  // Create Mielto model with options
  // Ensure model is always a string
  const model = createMieltoModel({
    userId: options?.userId,
    conversationId: options?.conversationId,
    collectionIds: options?.collectionIds,
    enableMemories: options?.enableMemories,
    model: options?.model ? String(options.model) : "gpt-4",
  });

  // Stream text using AI SDK
  return streamText({
    model,
    messages,
    maxOutputTokens: options?.maxTokens,
    temperature: options?.temperature,
  });
}

/**
 * Create a new conversation and send the first message
 */
export async function createConversationWithMessage(
  userId: string,
  message: string,
  options?: {
    title?: string;
    model?: string;
    collectionIds?: string[];
    enableMemories?: boolean;
  }
): Promise<{ conversationId: string; response: string }> {
  // First, create the conversation
  const conversationRequest: MieltoCreateConversationRequest = {
    userId,
    title: options?.title,
    messages: [
      {
        role: "user",
        content: message,
      },
    ],
    collectionIds: options?.collectionIds,
    enableMemories: options?.enableMemories,
  };

  const conversation = await mieltoClient.createConversation(conversationRequest);

  // Then, get AI response using completions endpoint
  const aiResponse = await sendChatMessage(message, {
    userId,
    conversationId: conversation.id,
    model: options?.model,
    collectionIds: options?.collectionIds,
    enableMemories: options?.enableMemories,
  });

  // // Add AI response to conversation
  // await mieltoClient.addMessageToConversation(conversation.id, {
  //   role: "assistant",
  //   content: aiResponse,
  // });

  return {
    conversationId: conversation.id,
    response: aiResponse,
  };
}

/**
 * Continue an existing conversation
 */
export async function continueConversation(
  conversationId: string,
  message: string,
  options?: {
    userId?: string;
    model?: string;
    collectionIds?: string[];
    enableMemories?: boolean;
  }
): Promise<string> {
  // Get the conversation to access userId
  const conversation = await mieltoClient.getConversation(conversationId);

  // Add user message to conversation
  await mieltoClient.addMessageToConversation(conversationId, {
    role: "user",
    content: message,
  });

  // Build message history for context
  const messages: ModelMessage[] = [
    ...conversation.messages.map((msg) => ({
      role: msg.role as "system" | "user" | "assistant",
      content: msg.content,
    })),
    {
      role: "user",
      content: message,
    },
  ];

  // Create Mielto model with options
  // Ensure model is always a string
  const model = createMieltoModel({
    userId: options?.userId || conversation.user_id,
    conversationId,
    collectionIds: options?.collectionIds,
    enableMemories: options?.enableMemories,
    model: options?.model ? String(options.model) : undefined,
  });

  // Get AI response using AI SDK
  const result = await generateText({
    model,
    messages,
  });

  const aiResponse = result.text;

  // Add AI response to conversation
  await mieltoClient.addMessageToConversation(conversationId, {
    role: "assistant",
    content: aiResponse,
  });

  return aiResponse;
}

