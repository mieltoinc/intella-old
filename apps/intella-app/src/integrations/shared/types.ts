export interface StreamChunkData {
    chunkId?: string; // ULID - unique per chunk
    chunk?: string;
    segmentId?: string | null;
    isDone?: boolean;
    type?: 'text-delta' | 'tool_call' | 'thinking' | 'tool_result' | 'attachments' | 'done' | 'error';
    senderType?: 'user' | 'assistant' | 'system'; // Who sent this chunk
    timestamp?: number;
    data?: any; // For tool_call, tool_result, attachments, etc.
  }
  