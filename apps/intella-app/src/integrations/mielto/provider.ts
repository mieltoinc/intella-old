/**
 * Mielto Provider for AI SDK
 * Creates a language model compatible with Vercel AI SDK using Mielto's completions endpoint
 * Mielto is OpenAI-compatible, so we use OpenAI provider structure
 */

import { createOpenAI, openai } from '@ai-sdk/openai';
import { LanguageModel } from 'ai';
import { MIELTO_API_URL, MIELTO_API_KEY } from '../../config';

export interface MieltoModelOptions {
  userId?: string;
  conversationId?: string;
  collectionIds?: string[];
  enableMemories?: boolean;
  model?: string;
}

/**
 * Create a Mielto language model that works with AI SDK's streamText and generateText
 * Since Mielto is OpenAI-compatible, we create a custom OpenAI client pointing to Mielto
 * 
 * Mielto-specific options (userId, conversationId, etc.) are passed via custom headers
 * that Mielto API recognizes for context injection.
 * 
 * Updated for AI SDK v6.
 */
export function createMieltoModel(options: MieltoModelOptions = {}): LanguageModel {
  if (!MIELTO_API_KEY) {
    throw new Error('Mielto API key is not configured. Please set VITE_MIELTO_API_KEY in your environment.');
  }

  // Ensure model is always a string
  const modelId = String(options.model || 'gpt-4');
  // MIELTO_API_URL from config includes /api/v1, but OpenAI provider expects base + /v1
  // So we remove /v1 if present, then OpenAI provider will add it back
  const baseURL = (MIELTO_API_URL || 'https://api.mielto.com/api/v1').replace(/\/v1$/, '');

  // Create OpenAI provider with custom fetch to inject Mielto-specific headers
  // For AI SDK v5, the provider should automatically use v2 specification
  const provider = createOpenAI({
    apiKey: MIELTO_API_KEY,
    baseURL: `${baseURL}/v1`,

    headers: {
      'X-User-Id': options.userId,
      'X-Conversation-Id': options.conversationId,
      'X-Collection-Ids': options.collectionIds?.join(','),
      'X-Memories-Enabled': options.enableMemories?.toString(),
    }
  });

  return provider.chat(modelId);
}

