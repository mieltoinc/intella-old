import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import ChatMessage from "@/components/chat/ChatMessage";
import ChatInput from "@/components/chat/ChatInput";
import { useAuth } from "@/contexts/AuthContext";
import { useChat } from "@/contexts/ChatContext";
import type { Segment } from "@/db/schema";
import { subscribe } from "@inngest/realtime";
import { Loader } from "@/components/ai-elements/loader";
import { Message, MessageContent } from "@/components/ai-elements/message";
import { useResumableStream, SegmentChunk } from "@/hooks/useResumableStream";

// Intella logo component
const IntellaLogo = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="3" />
    <path d="M12 1v6" />
    <path d="M12 17v6" />
    <path d="M4.22 4.22l4.24 4.24" />
    <path d="M15.54 15.54l4.24 4.24" />
    <path d="M1 12h6" />
    <path d="M17 12h6" />
    <path d="M4.22 19.78l4.24-4.24" />
    <path d="M15.54 8.46l4.24-4.24" />
  </svg>
);

const Chat = () => {
  const { id: sessionId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    segments,
    loadingSegments,
    selectedModelId,
    selectedAgentId,
    setSelectedModel,
    setSelectedAgent,
    loadSession,
    loadSegments,
    sendSessionMessage,
    getSessionSubscriptionToken,
    setCurrentSessionId,
    setSegments: setContextSegments,
  } = useChat();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inngestAbortControllerRef = useRef<AbortController | null>(null);

  // Use resumable stream hook
  const {
    segmentChunks,
    currentSegmentId,
    isConnected,
    isResuming,
    error: streamError,
    getSegmentChunks,
    isSegmentComplete,
    startNewSegment,
  } = useResumableStream(sessionId, '/api/streams');

  const [activeStreaming, setActiveStreaming] = useState(false);

  const [streamedSegmentChunks, setStreamedSegmentChunks] = useState<SegmentChunk[]>([]);


  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [segments, segmentChunks]);

  // Load segments and set up streaming on mount
  useEffect(() => {
    if (!sessionId || !user?.id) return;

    const loadData = async () => {
      try {
        // Fetch session and segments
        const sessionData = await loadSession(sessionId);

        // Set up Inngest Realtime subscription
        await setupInngestRealtime(sessionId);

        // Determine default agent and model from session
        // Priority: 1. Last user segment, 2. Session, 3. Context defaults
        const messageSegments = (sessionData.segments || []).filter(
          (seg) => seg.type === "message"
        );

        // Find last user segment
        const userSegments = messageSegments.filter(
          (seg) => seg.senderType === "user"
        );
        const lastUserSegment = userSegments[userSegments.length - 1];

        if (lastUserSegment?.agentId && lastUserSegment?.modelId) {
          // Use last user segment's agent and model
          setSelectedAgent(lastUserSegment.agentId);
          setSelectedModel(lastUserSegment.modelId);
        } else if (sessionData.session?.agentId && sessionData.session?.modelId) {
          // Use session's agent and model
          setSelectedAgent(sessionData.session.agentId);
          setSelectedModel(sessionData.session.modelId);
        }

        setCurrentSessionId(sessionId);
      } catch (error) {
        console.error("Failed to load session data:", error);
      }
    };

    loadData();

    // Cleanup on unmount
    return () => {
      if (inngestAbortControllerRef.current) {
        inngestAbortControllerRef.current.abort();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, user?.id]);

  // Fetch final segment when stream completes
  const fetchFinalSegment = useCallback(async (segmentId: string) => {
    if (!sessionId || !segmentId) return;
    try {
      // Refetch all segments to get the updated one
      const allSegments = await loadSegments(sessionId);
      const messageSegments = allSegments.filter(
        (seg) => seg.type === "message"
      );

      // Find the final segment by segmentId
      const finalSegment = messageSegments.find(seg => seg.id === segmentId);

      // If we found the final segment, update segments
      if (finalSegment) {
        const currentSegments = segments;
        const exists = currentSegments.some(seg => seg.id === finalSegment.id);
        if (exists) {
          // Update existing segment
          setContextSegments(currentSegments.map(seg => seg.id === finalSegment.id ? finalSegment : seg));
        } else {
          // Add new segment
          setContextSegments([...currentSegments, finalSegment]);
        }
      } else {
        // Update segments anyway in case it's there
        setContextSegments(messageSegments);
      }
    } catch (error) {
      console.error("Failed to fetch final segment:", error);
    }
  }, [sessionId, loadSegments, setContextSegments, segments]);

  // Watch for completed segments and fetch final data
  useEffect(() => {
    // Get all segment IDs from chunks
    const segmentIds = Object.keys(segmentChunks);

    // For each segment that is complete, fetch the final segment data
    segmentIds.forEach((segmentId) => {
      if (isSegmentComplete(segmentId)) {
        fetchFinalSegment(segmentId);
      }
    });
  }, [segmentChunks, isSegmentComplete, fetchFinalSegment]);

  // Set up Inngest Realtime subscription
  const setupInngestRealtime = useCallback(async (sessionId: string) => {
    try {
      // Abort any existing subscription
      if (inngestAbortControllerRef.current) {
        inngestAbortControllerRef.current.abort();
      }

      const abortController = new AbortController();
      inngestAbortControllerRef.current = abortController;

      const token = await getSessionSubscriptionToken(sessionId);

      // Subscribe using the correct API
      // Note: Token needs to be passed via headers or environment, not in subscribe call
      const stream = await subscribe(token);

      // Read from the stream and log events
      const reader = stream.getReader();

      // Process stream in background
      (async () => {
        try {
          while (!abortController.signal.aborted) {
            const { done, value } = await reader.read();
            if (done) break;

            if(!activeStreaming){
              setActiveStreaming(true);
            }


            const wsChunkData = value.data
            const chunk: SegmentChunk = {
              type: 'chunk',
              chunkId: wsChunkData.chunkId,
              id: wsChunkData.chunkId || `${wsChunkData.segmentId}-${Date.now()}`,
              segmentId: wsChunkData.segmentId,
              text: wsChunkData.chunk,
              isDone: wsChunkData.isDone,
              chunkType: wsChunkData.chunkType || 'text-delta',
            };

            setStreamedSegmentChunks(prev => {
              // const existingChunk = prev.find(c => c.chunkId === chunk.chunkId);
              // if (existingChunk) {
              //   return prev;
              // }
              return [...prev, chunk];
            });

            // Log all events for now
            console.log("Inngest Realtime event:", chunk);

          }
        } catch (error) {
          if (!abortController.signal.aborted) {
            console.error("Inngest Realtime error:", error);
          }
        } finally {
          reader.releaseLock();
        }
      })();
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        console.error("Failed to set up Inngest Realtime:", error);
      }
    }
  }, [getSessionSubscriptionToken]);

  // Handle sending messages
  const handleSendMessage = useCallback(
    async (
      message: string,
      modelId?: string,
      contents?: Array<{ type: string; text?: string; attachments?: any[] }>
    ) => {
      if (!sessionId || !user?.id || (!message.trim() && !contents)) return;

      try {
        // Send message to API with model and attachments
        await sendSessionMessage(sessionId, message, undefined, modelId, contents);

        // The useResumableStream hook will automatically handle the streaming
        // We don't need to manually set up the stream here
      } catch (error) {
        console.error("Failed to send message:", error);
      }
    },
    [sessionId, user?.id, sendSessionMessage]
  );

  if (loadingSegments) {
    return (
      <div className="flex min-h-screen bg-background">
        <Sidebar
          isCollapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  // Filter segments to only message type
  const messageSegments = segments.filter((seg) => seg.type === "message");

  // Get all streaming segment IDs
  const streamingSegmentIds = Object.keys(segmentChunks);

  // Check if we're currently streaming (have chunks but not complete)
  const isStreaming = streamingSegmentIds.some(
    (segmentId) => !isSegmentComplete(segmentId)
  ) || isResuming;

  // Build content from chunks for each streaming segment
  const getStreamingContent = (segmentId: string): string => {
    const chunks = getSegmentChunks(segmentId);
    return chunks
      .filter((chunk) => chunk.chunkType === 'text-delta' && chunk.text)
      .map((chunk) => chunk.text)
      .join('');
  };

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar
        isCollapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />

        <main className="flex-1 overflow-y-auto pb-4">
          <div className="max-w-3xl mx-auto px-4 py-8 space-y-8">
            {messageSegments.length === 0 &&
              streamingSegmentIds.length === 0 &&
              !isStreaming && (
                <div className="text-center py-12">
                  <p className="text-muted-foreground">
                    Start a conversation by sending a message below.
                  </p>
                </div>
              )}

            {/* Render existing segments */}
            {messageSegments.map((segment) => {
              // Check if this segment has a corresponding streaming segment
              const hasStreaming = streamingSegmentIds.includes(segment.id);

              // // Don't render final segment if it has a corresponding streaming segment
              // if (hasStreaming) {
              //   return null;
              // }

              return (
                <ChatMessage
                  key={segment.id}
                  content={segment.content || ""}
                  isUser={segment.senderType === "user"}
                  avatar={
                    segment.senderType === "agent" ? <IntellaLogo /> : undefined
                  }
                  label={segment.senderType === "agent" ? "Intella" : undefined}
                  segment={segment}
                />
              );
            })}


            {activeStreaming && streamedSegmentChunks.length > 0 && ( 
              <ChatMessage
                key={streamedSegmentChunks[0].segmentId}
                content={streamedSegmentChunks.map(c => c.text).join('')}
                avatar={<IntellaLogo />}
                label="Intella"
              />
            )}

            {/* Render streaming content - only if no corresponding final segment exists
            {streamingSegmentIds.map((segmentId) => {
              // Check if a final segment exists for this streaming segment
              const hasFinalSegment = messageSegments.some(
                (segment) => segment.id === segmentId
              );

              // Don't render streaming segment if final segment exists
              if (hasFinalSegment) {
                return null;
              }

              const streamingContent = getStreamingContent(segmentId);
              
              // Don't render empty streaming segments
              if (!streamingContent && isSegmentComplete(segmentId)) {
                return null;
              }

              return (
                <ChatMessage
                  key={segmentId}
                  content={streamingContent}
                  avatar={<IntellaLogo />}
                  label="Intella"
                />
              );
            })} */}

            {isStreaming && streamingSegmentIds.length === 0 && (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
                    <IntellaLogo />
                  </div>
                  <div className="flex-1 space-y-4">
                    <div className="flex items-center gap-2">
                      <span className="text-lg text-foreground">Intella</span>
                      <span className="px-2 py-0.5 text-xs rounded-full bg-secondary text-muted-foreground">Lite</span>
                    </div>
                    <Message from="assistant">
                      <MessageContent>
                        <div className="flex items-center gap-2 py-2">
                          <Loader className="w-4 h-4 animate-spin text-muted-foreground" />
                          <span className="text-sm text-muted-foreground">Thinking...</span>
                        </div>
                      </MessageContent>
                    </Message>
                  </div>
                </div>
              </div>
            )}

            {streamError && (
              <div className="text-center py-4">
                <p className="text-sm text-destructive">
                  Stream error: {streamError}
                </p>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </main>

        <div className="sticky bottom-0 z-10 bg-background">
          <ChatInput
            onSend={handleSendMessage}
            // disabled={isStreaming}
            model={selectedModelId}
            onModelChange={(modelId) => setSelectedModel(modelId)}
          />
        </div>
      </div>
    </div>
  );
};

export default Chat;

