import { useEffect, useRef, useState, useCallback } from 'react';

export interface SegmentChunk {
  type: 'chunk'; // chunk is text-delta stream, done - when segment is done, error - when there is an error, tool_call - when a tool call is made, tool_result - when a tool result is returned, attachments - when attachments are returned, etc.
  chunkId?: string; // Unique chunk ID (ULID)
  text?: string; // text - text-delta stream
  toolCall?: any; // tool_call - tool call
  toolResult?: any; // tool_result - tool result
  attachments?: any; // attachments - attachments
  segmentId: string;
  id: string;
  isDone?: boolean;
  chunkType?: 'text-delta' | 'tool_call' | 'thinking' | 'tool_result' | 'attachments' | 'done' | 'error';
  senderType?: 'user' | 'assistant' | 'system'; // Who sent this chunk
  data?: any;
  timestamp?: number;
}

export interface StreamState {
  currentSegmentId: string | null;
  lastChunkId: string | null;
  lastSegmentId: string | null;
  segmentChunks: Record<string, SegmentChunk[]>;
  completeSegments: Set<string>;
  isConnected: boolean;
  isResuming: boolean;
  error: string | null;
}

const STORAGE_KEY = 'resumable_stream_state';

interface PersistedState {
  currentSegmentId: string | null;
  lastChunkId: string | null;
  lastSegmentId: string | null;
  sessionId?: string;
}

function saveStreamState(state: PersistedState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error('Failed to save stream state:', error);
  }
}

function loadStreamState(sessionId?: string): PersistedState {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return { currentSegmentId: null, lastChunkId: null, lastSegmentId: null, sessionId };
    }
    
    const parsed = JSON.parse(stored);
    
    // Only return persisted state if it matches the current session
    if (sessionId && parsed.sessionId !== sessionId) {
      return { currentSegmentId: null, lastChunkId: null, lastSegmentId: null, sessionId };
    }
    
    return {
      ...parsed,
      sessionId: sessionId || parsed.sessionId,
    };
  } catch (error) {
    console.error('Failed to load stream state:', error);
    return { currentSegmentId: null, lastChunkId: null, lastSegmentId: null, sessionId };
  }
}

export function useResumableStream(
  sessionId: string | null,
  streamUrl: string = '/api/streams'
) {
  const [state, setState] = useState<StreamState>(() => {
    const persisted = loadStreamState(sessionId || undefined);
    return {
      currentSegmentId: persisted.currentSegmentId,
      lastChunkId: persisted.lastChunkId,
      lastSegmentId: persisted.lastSegmentId,
      segmentChunks: {},
      completeSegments: new Set(),
      isConnected: false,
      isResuming: false,
      error: null,
    };
  });

  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Deduplication: check if chunk already exists
  const chunkExists = useCallback(
    (chunk: SegmentChunk): boolean => {
      const chunks = state.segmentChunks[chunk.segmentId] || [];
      return chunks.some(c => c.id === chunk.id || (chunk.chunkId && c.chunkId === chunk.chunkId));
    },
    [state.segmentChunks]
  );

  // Add a new chunk to state
  const addChunk = useCallback((chunk: SegmentChunk) => {
    if (chunkExists(chunk)) {
      return; // Skip duplicates
    }

    setState(prev => {
      const updated = { ...prev };

      // Initialize chunks array if needed
      if (!updated.segmentChunks[chunk.segmentId]) {
        updated.segmentChunks[chunk.segmentId] = [];
      }

      // Add chunk
      updated.segmentChunks[chunk.segmentId].push(chunk);

      // Update tracking
      if (chunk.chunkId) {
        updated.lastChunkId = chunk.chunkId;
      }
      updated.lastSegmentId = chunk.segmentId;
      updated.currentSegmentId = chunk.segmentId;

      // Persist state
      saveStreamState({
        currentSegmentId: updated.currentSegmentId,
        lastSegmentId: updated.lastSegmentId,
        lastChunkId: updated.lastChunkId,
        sessionId: sessionId || undefined,
      });

      return updated;
    });
  }, [chunkExists, sessionId]);

  // Connect to stream
  const connect = useCallback(async () => {
    if (!sessionId) {
      return;
    }

    setState(prev => ({ ...prev, isResuming: true, error: null }));

    // Get auth token for SSE
    const { session } = await import("@/integrations/supabase/helper").then(
      (m) => m.supabaseHelper.getSession()
    );
    if (!session) {
      setState(prev => ({ ...prev, error: 'Not authenticated', isResuming: false }));
      return;
    }

    const BACKEND_API = import.meta.env?.VITE_BACKEND_API || window.location.origin;
    
    // Build URL with resumption parameters
    const url = new URL(`${streamUrl}/${sessionId}`, BACKEND_API);
    url.searchParams.set('token', session.access_token);
    url.searchParams.set('history', 'true');
    
    if (state.lastChunkId) {
      url.searchParams.set('chunkId', state.lastChunkId);
    } else if (state.lastSegmentId) {
      url.searchParams.set('segmentId', state.lastSegmentId);
    }

    const eventSource = new EventSource(url.toString());

    // Handle connection open
    eventSource.onopen = () => {
      setState(prev => ({
        ...prev,
        isConnected: true,
        isResuming: false,
        error: null,
      }));
      reconnectAttemptsRef.current = 0;
    };

    // Handle incoming messages
    eventSource.onmessage = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data);
        
        if (data.type === 'connected') {
          // Connection established
          return;
        } else if (data.type === 'chunk') {
          const chunk: SegmentChunk = {
            type: 'chunk',
            chunkId: data.chunkId,
            id: data.chunkId || `${data.segmentId}-${Date.now()}`,
            segmentId: data.segmentId,
            text: data.chunk,
            isDone: data.isDone,
            chunkType: data.chunkType || 'text-delta',
            senderType: data.senderType,
            data: data.data,
            timestamp: data.timestamp,
          };
          addChunk(chunk);
        } else if (data.type === 'done') {
          // Mark segment as complete, but don't close the connection
          // The stream should stay open to receive more segments
          setState(prev => {
            const updated = { ...prev };
            if (data.segmentId) {
              updated.completeSegments.add(data.segmentId);
            } else if (prev.currentSegmentId) {
              updated.completeSegments.add(prev.currentSegmentId);
            }
            return updated;
          });
          // Don't close - keep connection open for more segments
        } else if (data.type === 'disconnect') {
          // Server explicitly requested disconnect
          setState(prev => ({
            ...prev,
            isConnected: false,
            isResuming: false,
          }));
          eventSource.close();
          reconnectAttemptsRef.current = 0;
        } else if (data.type === 'error') {
          // Log error but don't close - let the connection stay open
          // The server will close if it's a fatal error
          setState(prev => ({
            ...prev,
            error: data.error || 'Stream error',
          }));
          // eventSource.close();
          // Don't close - server controls when to disconnect
        }
      } catch (error) {
        console.error('Failed to parse chunk:', error);
        setState(prev => ({
          ...prev,
          error: 'Failed to parse stream data',
        }));
      }
    };

    // Handle errors
    eventSource.onerror = (event) => {

      // eventSource.close();
      // Check if the connection was closed by the server
      // readyState 2 = CLOSED means server closed the connection
      if (eventSource.readyState === EventSource.CLOSED) {
        setState(prev => ({ ...prev, isConnected: false, isResuming: false }));
        // Server closed the connection - don't try to reconnect automatically
        // The component can manually reconnect if needed
        return;
      }

      // Connection error but not closed - try to reconnect
      setState(prev => ({ ...prev, isConnected: false, isResuming: false }));

      // Exponential backoff for reconnection
      const delay = Math.min(
        1000 * Math.pow(2, reconnectAttemptsRef.current),
        30000
      );
      reconnectAttemptsRef.current += 1;

      reconnectTimeoutRef.current = setTimeout(() => {
        connect();
      }, delay);
    };

    eventSourceRef.current = eventSource;
  }, [
    sessionId,
    state.lastChunkId,
    state.lastSegmentId,
    streamUrl,
    addChunk,
  ]);

  // Auto-connect when sessionId changes
  useEffect(() => {
    if (sessionId) {
      connect();
    }

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [sessionId, connect]);

  // Start a new message stream
  const startNewSegment = useCallback((segmentId: string) => {
    saveStreamState({
      currentSegmentId: segmentId,
      lastChunkId: null,
      lastSegmentId: state.currentSegmentId,
      sessionId: sessionId || undefined,
    });

    setState(prev => ({
      ...prev,
      currentSegmentId: segmentId,
      lastChunkId: null,
      segmentChunks: { ...prev.segmentChunks, [segmentId]: [] },
      completeSegments: new Set(prev.completeSegments),
      error: null,
    }));
  }, [state.currentSegmentId, sessionId]);

  // Clear all state
  const clearState = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }

    setState({
      currentSegmentId: null,
      lastChunkId: null,
      lastSegmentId: null,
      segmentChunks: {},
      completeSegments: new Set(),
      isConnected: false,
      isResuming: false,
      error: null,
    });

    localStorage.removeItem(STORAGE_KEY);
    reconnectAttemptsRef.current = 0;
  }, []);

  // Get chunks for a specific segment
  const getSegmentChunks = useCallback(
    (segmentId: string): SegmentChunk[] => {
      return state.segmentChunks[segmentId] || [];
    },
    [state.segmentChunks]
  );

  // Check if a segment is complete
  const isSegmentComplete = useCallback(
    (segmentId: string): boolean => {
      return state.completeSegments.has(segmentId);
    },
    [state.completeSegments]
  );

  return {
    // State
    currentSegmentId: state.currentSegmentId,
    lastChunkId: state.lastChunkId,
    lastSegmentId: state.lastSegmentId,
    segmentChunks: state.segmentChunks,
    completeSegments: state.completeSegments,
    isConnected: state.isConnected,
    isResuming: state.isResuming,
    error: state.error,

    // Actions
    startNewSegment,
    clearState,
    getSegmentChunks,
    isSegmentComplete,
  };
}
