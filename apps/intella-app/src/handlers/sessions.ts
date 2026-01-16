/**
 * Session handlers
 * Handlers for session-related API calls using axios API client
 */

import { API } from '@/lib/api-client';
import { supabaseHelper } from '@/integrations/supabase/helper';
import type { Message, SessionInitiate } from '@/types/sessions.types';
import type { Segment } from '@/db/schema';
import { IdGenerator } from '@/utils/id.util';

/**
 * Get authentication token from Supabase session
 */
async function getAuthToken(): Promise<string> {
  const { session, error } = await supabaseHelper.getSession();
  if (error || !session) {
    throw new Error('Not authenticated');
  }
  return session.access_token;
}

/**
 * Get headers with authentication token
 */
async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = await getAuthToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

/**
 * Create a new session with initial message
 */
export async function createSession(
  sessionId: string,
  message: string,
  agentId?: string,
  modelId?: string,
  contents?: Array<{ type: string; text?: string; attachments?: any[] }>
): Promise<{ session: any; segments: any[] }> {
  const messageData: Message = {
    id: IdGenerator.generatePrefixUlid('sess'),
    role: 'user',
    contents: contents || [
      {
        type: 'text',
        text: message,
      },
    ],
  };

  const body: SessionInitiate = {
    id: sessionId,
    type: 'chat',
    messages: [messageData],
    agent_id: agentId || 'intella-lite',
    model_id: modelId || 'gpt-4o-mini',
  };

  const headers = await getAuthHeaders();

  return API.post('backend', '/api/sessions/initiate', {
    body: body,
    headers: headers,
  });
}

/**
 * Get a session and all its segments
 */
export async function getSession(sessionId: string): Promise<{ session: any; segments: Segment[] }> {
  const headers = await getAuthHeaders();

  return API.get('backend', `/api/sessions/${sessionId}`, {
    headers: headers,
  });
}

/**
 * Fetch all segments for a session
 */
export async function fetchSegments(sessionId: string): Promise<Segment[]> {
  const headers = await getAuthHeaders();

  const data = await API.get('backend', `/api/sessions/${sessionId}/segments`, {
    headers: headers,
  });

  return data.data || [];
}

/**
 * Send a message to an existing session
 */
export async function sendMessage(
  sessionId: string,
  message: string,
  agentId?: string,
  modelId?: string,
  contents?: Array<{ type: string; text?: string; attachments?: any[] }>
): Promise<{ segment: { id: string; status: string; createdAt: Date } }> {
  const messageData: Message = {
    id: crypto.randomUUID(),
    role: 'user',
    contents: contents || [
      {
        type: 'text',
        text: message,
      },
    ],
  };

  const body: {
    message: Message;
    agent_id?: string;
    model_id?: string;
  } = {
    message: messageData,
  };

  if (agentId) {
    body.agent_id = agentId;
  }
  if (modelId) {
    body.model_id = modelId;
  }

  const headers = await getAuthHeaders();

  return API.post('backend', `/api/sessions/${sessionId}/send`, {
    body: body,
    headers: headers,
  });
}

/**
 * Get Inngest Realtime subscription token for a session
 */
export async function getSubscriptionToken(sessionId: string): Promise<{
  token: string;
  channel: string;
  topics: string[];
}> {
  const headers = await getAuthHeaders();

  return API.get('backend', `/api/sessions/subscription-token/${sessionId}`, {
    headers: headers,
  });
}

