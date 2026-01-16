import { createContext, useContext, useState, ReactNode, useEffect, useMemo, useCallback } from 'react';
import {
  createSession,
  getSession,
  fetchSegments,
  sendMessage,
  getSubscriptionToken,
} from '@/handlers/sessions';
import type { Segment } from '@/db/schema';
import type { Message, Content } from '@/types/sessions.types';

interface ChatContextType {
  // Current selection state
  selectedModelId: string;
  selectedAgentId: string;
  setSelectedModel: (modelId: string) => void;
  setSelectedAgent: (agentId: string) => void;

  // Current session state
  currentSessionId: string | null;
  currentSession: any | null;
  segments: Segment[];
  loading: boolean;
  loadingSegments: boolean;

  // Session management methods
  initializeSession: (
    sessionId: string,
    message: string,
    agentId?: string,
    modelId?: string,
    contents?: Content[]
  ) => Promise<{ session: any; segments: Segment[] }>;
  loadSession: (sessionId: string) => Promise<{ session: any; segments: Segment[] }>;
  loadSegments: (sessionId: string) => Promise<Segment[]>;
  sendSessionMessage: (
    sessionId: string,
    message: string,
    agentId?: string,
    modelId?: string,
    contents?: Content[]
  ) => Promise<{ segment: { id: string; status: string; createdAt: Date } }>;
  getSessionSubscriptionToken: (sessionId: string) => Promise<{
    token: string;
    channel: string;
    topics: string[];
  }>;
  
  // Session state management
  setCurrentSessionId: (sessionId: string | null) => void;
  setCurrentSession: (session: any | null) => void;
  setSegments: (segments: Segment[]) => void;
  clearSession: () => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

const DEFAULT_MODEL_ID = 'gpt-4o-mini';
const DEFAULT_AGENT_ID = 'intella-lite';
const STORAGE_KEY_MODEL = 'intella_selected_model';
const STORAGE_KEY_AGENT = 'intella_selected_agent';

export const ChatProvider = ({ children }: { children: ReactNode }) => {
  const [selectedModelId, setSelectedModelId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_KEY_MODEL);
      if (stored) {
        return stored;
      }
    }
    return DEFAULT_MODEL_ID;
  });

  const [selectedAgentId, setSelectedAgentId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_KEY_AGENT);
      if (stored) {
        return stored;
      }
    }
    return DEFAULT_AGENT_ID;
  });

  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [currentSession, setCurrentSession] = useState<any | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingSegments, setLoadingSegments] = useState<boolean>(false);

  // Persist model selection to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_MODEL, selectedModelId);
    }
  }, [selectedModelId]);

  // Persist agent selection to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_AGENT, selectedAgentId);
    }
  }, [selectedAgentId]);

  const setSelectedModel = useCallback((modelId: string) => {
    setSelectedModelId(modelId);
    localStorage.setItem(STORAGE_KEY_MODEL, modelId);
  }, []);

  const setSelectedAgent = useCallback((agentId: string) => {
    setSelectedAgentId(agentId);
    localStorage.setItem(STORAGE_KEY_AGENT, agentId);
  }, []);

  const initializeSession = useCallback(
    async (
      sessionId: string,
      message: string,
      agentId?: string,
      modelId?: string,
      contents?: Content[]
    ) => {
      setLoading(true);
      try {
        const result = await createSession(
          sessionId,
          message,
          agentId || selectedAgentId,
          modelId || selectedModelId,
          contents
        );
        setCurrentSessionId(sessionId);
        setCurrentSession(result.session);
        setSegments(result.segments || []);
        return result;
      } catch (error) {
        console.error('Failed to initialize session:', error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [selectedAgentId, selectedModelId]
  );

  const loadSession = useCallback(async (sessionId: string) => {
    setLoading(true);
    setLoadingSegments(true);
    try {
      const result = await getSession(sessionId);
      setCurrentSessionId(sessionId);
      setCurrentSession(result.session);
      
      // Update selected model/agent from session if available
      if (result.session?.modelId) {
        setSelectedModelId(result.session.modelId);
      }
      if (result.session?.agentId) {
        setSelectedAgentId(result.session.agentId);
      }

      // Filter to only message segments
      const messageSegments = (result.segments || []).filter(
        (seg) => seg.type === 'message'
      );
      setSegments(messageSegments);
      
      return result;
    } catch (error) {
      console.error('Failed to load session:', error);
      throw error;
    } finally {
      setLoading(false);
      setLoadingSegments(false);
    }
  }, []);

  const loadSegments = useCallback(async (sessionId: string) => {
    setLoadingSegments(true);
    try {
      const segmentsData = await fetchSegments(sessionId);
      // Filter to only message segments
      const messageSegments = segmentsData.filter(
        (seg) => seg.type === 'message'
      );
      setSegments(messageSegments);
      return segmentsData;
    } catch (error) {
      console.error('Failed to load segments:', error);
      throw error;
    } finally {
      setLoadingSegments(false);
    }
  }, []);

  const sendSessionMessage = useCallback(
    async (
      sessionId: string,
      message: string,
      agentId?: string,
      modelId?: string,
      contents?: Content[]
    ) => {
      try {
        const result = await sendMessage(
          sessionId,
          message,
          agentId || selectedAgentId,
          modelId || selectedModelId,
          contents
        );
        
        // Reload segments after sending message
        await loadSegments(sessionId);
        
        return result;
      } catch (error) {
        console.error('Failed to send message:', error);
        throw error;
      }
    },
    [selectedAgentId, selectedModelId, loadSegments]
  );

  const getSessionSubscriptionToken = useCallback(async (sessionId: string) => {
    try {
      return await getSubscriptionToken(sessionId);
    } catch (error) {
      console.error('Failed to get subscription token:', error);
      throw error;
    }
  }, []);

  const clearSession = useCallback(() => {
    setCurrentSessionId(null);
    setCurrentSession(null);
    setSegments([]);
  }, []);

  const chatContext = useMemo(
    () => ({
      selectedModelId,
      selectedAgentId,
      setSelectedModel,
      setSelectedAgent,
      currentSessionId,
      currentSession,
      segments,
      loading,
      loadingSegments,
      initializeSession,
      loadSession,
      loadSegments,
      sendSessionMessage,
      getSessionSubscriptionToken,
      setCurrentSessionId,
      setCurrentSession,
      setSegments,
      clearSession,
    }),
    [
      selectedModelId,
      selectedAgentId,
      setSelectedModel,
      setSelectedAgent,
      currentSessionId,
      currentSession,
      segments,
      loading,
      loadingSegments,
      initializeSession,
      loadSession,
      loadSegments,
      sendSessionMessage,
      getSessionSubscriptionToken,
      clearSession,
    ]
  );

  return <ChatContext.Provider value={chatContext}>{children}</ChatContext.Provider>;
};

export const useChat = (): ChatContextType => {
  const context = useContext(ChatContext);
  if (context === undefined) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
};
