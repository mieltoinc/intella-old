import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronDown, Loader2 } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import ChatMessage from "@/components/chat/ChatMessage";
import ChatInput from "@/components/chat/ChatInput";
import { useAuth } from "@/contexts/AuthContext";
import { mieltoClient } from "@/integrations/mielto/client";
import { streamChatMessage } from "@/integrations/mielto/helpers";
import type { ModelMessage } from "ai";
import { Loader } from "@/components/ai-elements/loader";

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

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const Chat = () => {
  const { id: paramConversationId } = useParams<{ id?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const prompt = searchParams.get("prompt") || "";
  const modelId = searchParams.get("model") || "gpt-4";
  const navigate = useNavigate();
  const { user } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(paramConversationId || null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingConversation, setIsLoadingConversation] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [model, setModel] = useState(modelId);

  console.log("prompt", prompt);
  console.log("modelId", modelId);
  console.log("conversationId", paramConversationId);
  console.log("user", user);

  // Load conversation if conversationId is provided
  useEffect(() => {
    if (paramConversationId && user?.id) {
      loadConversationAndStream(paramConversationId);
    }
  }, [paramConversationId, user?.id]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingContent]);

  const loadConversationAndStream = async (convId: string) => {
    if (!user?.id) return;

    setIsLoadingConversation(true);
    try {
      // Get conversation details
      // const conversation = await mieltoClient.getConversation(convId);
      setConversationId(convId);

      let userMessages  = []
      let assistantMessages = []

      try {
        const messagesResponse = await mieltoClient.getMessages({
          conversation_id: convId,
          limit: 1000, // Get all messages
          order_direction: "asc",
          order_by: "created_at",
        });
  
        // Convert Mielto messages to our Message format
        const loadedMessages: Message[] = messagesResponse.data.map((msg, index) => ({
          id: msg.id || `${convId}-${index}`, // Use message id or generate one
          role: msg.role as "user" | "assistant",
          content: msg.content,
        }));
        setMessages(loadedMessages);

          // If conversation has only one user message (new conversation from Index page), stream the response
       userMessages = loadedMessages.filter((msg) => msg.role === "user");
       assistantMessages = loadedMessages.filter((msg) => msg.role === "assistant");
      setIsLoadingConversation(false);

      } catch (error) {
        console.error("Failed to get user messages:", error);
      }
      // Get messages for this conversation
     
      
      if ((userMessages.length === 1 && assistantMessages.length === 0) || prompt.trim() !== "") {
        // This is a new conversation, stream the AI response

        let messageToSend = userMessages?.[0]?.content;
        
        if (userMessages.length === 0 && prompt.trim() !== "") {
          messageToSend = prompt;
          userMessages = [{
            id: `user-${Date.now()}`,
            role: "user",
            content: prompt,
          }];
          setMessages((prev) => [...prev, ...userMessages]);
          setSearchParams({ });
          setIsLoadingConversation(false);
        }

        if (messageToSend) {
          await streamResponseForNewConversation(convId, messageToSend);
        }
      }
    } catch (error) {
      console.error("Failed to load conversation:", error);
    } finally {
      setIsLoadingConversation(false);
    }
  };

  const streamResponseForNewConversation = async (convId: string, userMessage: string) => {
    if (!user?.id || !userMessage?.trim()) {
      console.error("Cannot stream response: missing user or message", { userId: user?.id, message: userMessage });
      return;
    }

    setIsLoading(true);
    setStreamingContent("");

    try {
      // Convert current messages to ModelMessage format (last 5 messages)
      const previousMessages: ModelMessage[] = messages
        .slice(-5) // Get last 5 messages
        .map((msg) => ({
          role: msg.role,
          content: msg.content,
        }));

      console.log("Sending message to completions endpoint:", {
        message: userMessage,
        conversationId: convId,
        userId: user.id,
        model: String(model || "gpt-4"),
        previousMessagesCount: previousMessages.length,
      });

      // Stream response with previous messages for context
      const result = await streamChatMessage(userMessage, {
        userId: user.id,
        conversationId: convId,
        enableMemories: true,
        model: String(model || "gpt-4"),
        previousMessages,
      });

      let fullResponse = "";
      for await (const chunk of result.textStream) {
        fullResponse += chunk;
        setStreamingContent(fullResponse);
      }

      const aiMessage: Message = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: fullResponse,
      };
      setMessages((prev) => [...prev, aiMessage]);
      setStreamingContent("");
    } catch (error) {
      console.error("Failed to stream response:", error);
    } finally {
      setIsLoading(false);
      setStreamingContent("");
    }
  };

  const handleSendMessage = async (message: string) => {
    if (!user?.id || !message.trim() || isLoading) return;

    setIsLoading(true);
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content: message,
    };

    setMessages((prev) => [...prev, userMessage]);
    setStreamingContent("");

    try {
      if (!conversationId) {
        // Create new conversation
        const conversation = await mieltoClient.createConversation({
          userId: user.id,
          title: message.substring(0, 50),
          enableMemories: true,
        });

        // Send the first message
        const result = await streamChatMessage(message, {
          userId: user.id,
          conversationId: conversation.id,
          enableMemories: true,
          model: String(model || "gpt-4"),
        });

        let fullResponse = "";
        for await (const chunk of result.textStream) {
          fullResponse += chunk;
          setStreamingContent(fullResponse);
        }

        setConversationId(conversation.id);
        navigate(`/chats/${conversation.id}`, { replace: true });

        const aiMessage: Message = {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: fullResponse,
        };
        setMessages((prev) => [...prev, aiMessage]);
        setStreamingContent("");
      } else {
        // Convert current messages to ModelMessage format (last 5 messages)
        const previousMessages: ModelMessage[] = messages
          .slice(-5) // Get last 5 messages
          .map((msg) => ({
            role: msg.role,
            content: msg.content,
          }));

        // Stream response with previous messages for context
        const result = await streamChatMessage(message, {
          userId: user.id,
          conversationId,
          enableMemories: true,
          model: String(model || "gpt-4"),
          previousMessages,
        });

        let fullResponse = "";
        for await (const chunk of result.textStream) {
          fullResponse += chunk;
          setStreamingContent(fullResponse);
        }

        const aiMessage: Message = {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: fullResponse,
        };
        setMessages((prev) => [...prev, aiMessage]);
        setStreamingContent("");
      }
    } catch (error) {
      console.error("Failed to send message:", error);
      // Remove the user message on error
      setMessages((prev) => prev.filter((msg) => msg.id !== userMessage.id));
    } finally {
      setIsLoading(false);
      setStreamingContent("");
    }
  };

  if (isLoadingConversation) {
    return (
      <div className="flex min-h-screen bg-background">
        <Sidebar isCollapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar isCollapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />

        <main className="flex-1 overflow-y-auto pb-4">
          <div className="max-w-3xl mx-auto px-4 py-8 space-y-8">
            {messages.length === 0 && !isLoading && (
              <div className="text-center py-12">
                <p className="text-muted-foreground">Start a conversation by sending a message below.</p>
                      </div>
                    )}

            {messages.map((message) => (
              <ChatMessage
                key={message.id}
                content={message.content}
                isUser={message.role === "user"}
                avatar={message.role === "assistant" ? <IntellaLogo /> : undefined}
                label={message.role === "assistant" ? "Intella" : undefined}
              />
            ))}

            {streamingContent && (
              <ChatMessage
                content={streamingContent}
                avatar={<IntellaLogo />}
                label="Intella"
              />
            )}

            {isLoading && !streamingContent && (
              <div className="flex items-center gap-3">
                <IntellaLogo />
                <Loader className="w-4 h-4 animate-spin text-muted-foreground" />
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </main>

        <div className="sticky bottom-0 z-10 bg-background">
          <ChatInput 
            onSend={handleSendMessage} 
            model={model}
            onModelChange={(newModel) => {
              setModel(newModel);
              // // Update URL params to reflect model change
              // const newSearchParams = new URLSearchParams(searchParams);
              // newSearchParams.set("model", newModel);
              // setSearchParams(newSearchParams, { replace: true });
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default Chat;
