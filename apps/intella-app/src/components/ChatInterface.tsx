import { useState, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Mic,
  ArrowUp,
  Settings2,
  X,
  Chrome,
  Mail,
  Calendar,
  FolderOpen,
  Github,
  MessageSquare,
  Presentation,
  Globe2,
  Smartphone,
  Palette,
  MoreHorizontal,
  ChevronDown,
  Search,
  Filter,
  Loader2,
  Paperclip,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { createSession } from "@/handlers/sessions";
import { IdGenerator } from "@/utils/id.util";
import { filesToAttachments } from "@/utils/file.util";
import type { Attachment } from "@/types/sessions.types";

// Custom connector icon component matching the reference
const ConnectorIcon = () => (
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
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { models, capabilityIcons, providerOrder, type AIModel } from "@/lib/models";

const connectorIcons = [
  { icon: Chrome, name: "Browser", connected: true },
  { icon: Mail, name: "Gmail", connected: false },
  { icon: Calendar, name: "Google Calendar", connected: false },
  { icon: FolderOpen, name: "Google Drive", connected: false },
  { icon: Github, name: "GitHub", connected: false },
  { icon: MessageSquare, name: "Slack", connected: false },
];

const actionPills = [
  { icon: Presentation, label: "Create slides" },
  { icon: Globe2, label: "Build website" },
  { icon: Smartphone, label: "Develop apps" },
  { icon: Palette, label: "Design" },
  { icon: MoreHorizontal, label: "More" },
];

const ChatInterface = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [message, setMessage] = useState("");
  const [showConnectors, setShowConnectors] = useState(false);
  const [selectedModel, setSelectedModel] = useState<AIModel>(() => {
    // Default to gpt-4o-mini
    return models.find(m => m.id === "gpt-4o-mini") || models[0];
  });
  const [modelPopoverOpen, setModelPopoverOpen] = useState(false);
  const [modelSearch, setModelSearch] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [attachments, setAttachments] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredModelsByProvider = useMemo(() => {
    const filtered = models.filter((model) =>
      model.name.toLowerCase().includes(modelSearch.toLowerCase()) ||
      model.provider.toLowerCase().includes(modelSearch.toLowerCase())
    );
    
    const grouped: Record<string, AIModel[]> = {};
    providerOrder.forEach((provider) => {
      const providerModels = filtered.filter((m) => m.provider === provider);
      if (providerModels.length > 0) {
        grouped[provider] = providerModels;
      }
    });
    return grouped;
  }, [modelSearch]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const fileArray = Array.from(files);
    setAttachments((prev) => [...prev, ...fileArray]);
    
    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSend = async () => {
    if ((!message.trim() && attachments.length === 0) || !user?.id || isLoading) return;

    setIsLoading(true);
    try {
      // Generate session ID on client
      const sessionId = IdGenerator.generatePrefixUlid('sess');

      // Convert files to attachments
      let attachmentContents: any[] = [];
      if (attachments.length > 0) {
        const attachmentData = await filesToAttachments(attachments);
        attachmentContents.push({
          type: 'attachment',
          attachments: attachmentData,
        });
      }

      // Create message contents
      const contents: any[] = [];
      if (message.trim()) {
        contents.push({
          type: 'text',
          text: message,
        });
      }
      contents.push(...attachmentContents);

      // Create session with initial message and attachments
      const result = await createSession(
        sessionId,
        message,
        "intella-lite", // Default agent
        selectedModel.id,
        contents.length > 0 ? contents : undefined
      );

      // Wait for segments to be created before navigating
      // The API should return segments in the response
      if (result && result.segments && result.segments.length > 0) {
        // Segments are created, navigate immediately
        navigate(`/chats/${sessionId}`);
      } else if (result && result.session) {
        // Session created but segments might not be in response yet
        // Wait a moment for segments to be created, then navigate
        await new Promise(resolve => setTimeout(resolve, 300));
        navigate(`/chats/${sessionId}`);
      } else {
        // Fallback: navigate anyway after a short delay
        setTimeout(() => {
          navigate(`/chats/${sessionId}`);
        }, 500);
      }
    } catch (error) {
      console.error("Failed to create session:", error);
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-60px)] px-4 py-12">
      {/* Main Heading */}
      <h1 className="font-display text-4xl md:text-5xl lg:text-6xl text-foreground mb-12 text-center animate-fade-in">
        What can I do for you?
      </h1>

      {/* Input Card */}
      <div className="w-full max-w-2xl animate-fade-in" style={{ animationDelay: "0.1s" }}>
        <div className="input-glow rounded-2xl bg-card p-4 transition-all duration-300">
          {/* Attachments Preview */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {attachments.map((file, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 px-2 py-1 bg-secondary rounded-lg text-sm"
                >
                  <span className="text-muted-foreground truncate max-w-[200px]">
                    {file.name}
                  </span>
                  <button
                    onClick={() => handleRemoveAttachment(index)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Text Input */}
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Assign a task or ask anything"
            disabled={isLoading}
            className="w-full bg-transparent text-foreground placeholder:text-muted-foreground resize-none outline-none text-base leading-relaxed min-h-[60px] disabled:opacity-50"
            rows={2}
          />

          {/* Input Actions */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-1">
              {/* Model Selector */}
              <Popover open={modelPopoverOpen} onOpenChange={setModelPopoverOpen}>
                <PopoverTrigger asChild>
                  <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-secondary transition-colors text-foreground text-sm">
                    {selectedModel.icon}
                    <span>{selectedModel.name}</span>
                    <ChevronDown className="w-4 h-4 text-muted-foreground" />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="w-80 p-0 bg-popover border-border"
                  onCloseAutoFocus={() => setModelSearch("")}
                >
                  {/* Search and Filter Header */}
                  <div className="flex items-center gap-2 p-2 border-b border-border">
                    <div className="flex-1 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-secondary/50">
                      <Search className="w-4 h-4 text-muted-foreground" />
                      <input
                        type="text"
                        placeholder="Search models..."
                        value={modelSearch}
                        onChange={(e) => setModelSearch(e.target.value)}
                        className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
                      />
                    </div>
                    <button className="p-2 rounded-lg hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground">
                      <Filter className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Models List */}
                  <div className="p-2 max-h-80 overflow-y-auto">
                    {Object.entries(filteredModelsByProvider).map(([provider, providerModels]) => (
                      <div key={provider} className="mb-3 last:mb-0">
                        <div className="text-xs text-muted-foreground px-2 py-1.5 font-medium">
                          {provider}
                        </div>
                        {providerModels.map((model) => (
                          <button
                            key={model.id}
                            onClick={() => {
                              setSelectedModel(model);
                              setModelPopoverOpen(false);
                              setModelSearch("");
                            }}
                            className={cn(
                              "flex items-center justify-between w-full px-2 py-2 rounded-lg hover:bg-secondary transition-colors",
                              selectedModel.id === model.id && "bg-secondary"
                            )}
                          >
                            <div className="flex items-center gap-3">
                              <span className="w-5 h-5 flex items-center justify-center">
                                {model.icon}
                              </span>
                              <span className="text-sm">{model.name}</span>
                              {model.isPro && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-400 font-medium">
                                  PRO
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1">
                              {model.capabilities.map((cap) => (
                                <span
                                  key={cap}
                                  className={cn("p-1 rounded", capabilityIcons[cap].color)}
                                  title={capabilityIcons[cap].label}
                                >
                                  {capabilityIcons[cap].icon}
                                </span>
                              ))}
                            </div>
                          </button>
                        ))}
                      </div>
                    ))}
                    {Object.keys(filteredModelsByProvider).length === 0 && (
                      <div className="text-sm text-muted-foreground text-center py-4">
                        No models found
                      </div>
                    )}
                  </div>
                </PopoverContent>
              </Popover>

              {/* File Upload Button */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                multiple
                className="hidden"
                accept="*/*"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="p-2 rounded-lg hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
                title="Upload files"
              >
                <Paperclip className="w-5 h-5" />
              </button>

              {/* Connector Button */}
              <Popover>
                <PopoverTrigger asChild>
                  <button className="p-2 rounded-lg hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground">
                    <ConnectorIcon />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="w-64 p-2 bg-popover border-border"
                >
                  {connectorIcons.map((connector) => (
                    <button
                      key={connector.name}
                      className="flex items-center justify-between w-full px-2 py-2 rounded-lg hover:bg-secondary transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <connector.icon className="w-5 h-5 text-muted-foreground" />
                        <span className="text-sm">{connector.name}</span>
                      </div>
                      {connector.connected ? (
                        <div className="w-8 h-5 rounded-full bg-muted flex items-center px-0.5">
                          <div className="w-4 h-4 rounded-full bg-foreground/30" />
                        </div>
                      ) : (
                        <span className="text-xs text-primary">Connect</span>
                      )}
                    </button>
                  ))}
                  <div className="border-t border-border mt-2 pt-2">
                    <button className="flex items-center gap-3 w-full px-2 py-2 rounded-lg hover:bg-secondary transition-colors">
                      <Plus className="w-5 h-5 text-muted-foreground" />
                      <span className="text-sm">Add connectors</span>
                      <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
                        <span className="px-1.5 py-0.5 rounded bg-secondary text-xs">
                          +45
                        </span>
                      </span>
                    </button>
                    <button className="flex items-center gap-3 w-full px-2 py-2 rounded-lg hover:bg-secondary transition-colors">
                      <Settings2 className="w-5 h-5 text-muted-foreground" />
                      <span className="text-sm">Manage connectors</span>
                    </button>
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            <div className="flex items-center gap-2">
              <button 
                type="button"
                disabled={isLoading}
                className="p-2 rounded-lg hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground disabled:opacity-50"
              >
                <Mic className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleSend}
                disabled={(!message.trim() && attachments.length === 0) || isLoading}
                className={cn(
                  "p-2 rounded-full transition-all duration-200",
                  (message.trim() || attachments.length > 0) && !isLoading
                    ? "bg-primary text-primary-foreground hover:opacity-90"
                    : "bg-secondary text-muted-foreground opacity-50 cursor-not-allowed",
                )}
              >
                {isLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <ArrowUp className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Connectors Bar */}
        <div className="relative mt-3">
          <div className="flex items-center justify-between px-2">
            <button
              onClick={() => setShowConnectors(!showConnectors)}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <Settings2 className="w-4 h-4" />
              <span>Connect your tools to Intella</span>
            </button>

            <div className="flex items-center gap-1">
              {connectorIcons.slice(0, 6).map((connector, i) => (
                <div
                  key={connector.name}
                  className={cn(
                    "w-6 h-6 rounded-full flex items-center justify-center transition-opacity",
                    connector.connected
                      ? "bg-secondary text-foreground"
                      : "bg-secondary/50 text-muted-foreground opacity-60",
                  )}
                  style={{ animationDelay: `${i * 0.05}s` }}
                >
                  <connector.icon className="w-3.5 h-3.5" />
                </div>
              ))}
              <button className="ml-1 text-muted-foreground hover:text-foreground transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Connectors Dropdown */}
          {showConnectors && (
            <div className="absolute top-full left-0 mt-2 w-72 p-2 rounded-xl bg-popover border border-border shadow-xl animate-fade-in z-50">
              {connectorIcons.map((connector) => (
                <button
                  key={connector.name}
                  className="flex items-center justify-between w-full px-3 py-2.5 rounded-lg hover:bg-secondary transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <connector.icon className="w-5 h-5 text-muted-foreground" />
                    <span className="text-sm text-foreground">{connector.name}</span>
                  </div>
                  {connector.connected ? (
                    <div className="w-8 h-5 rounded-full bg-primary flex items-center justify-end px-0.5">
                      <div className="w-4 h-4 rounded-full bg-primary-foreground" />
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">Connect</span>
                  )}
                </button>
              ))}
              <div className="border-t border-border mt-2 pt-2">
                <button className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg hover:bg-secondary transition-colors">
                  <Plus className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm text-foreground">Add connectors</span>
                  <span className="ml-auto text-xs text-muted-foreground">+45</span>
                </button>
                <button className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg hover:bg-secondary transition-colors">
                  <Settings2 className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm text-foreground">Manage connectors</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action Pills */}
      <div
        className="flex flex-wrap items-center justify-center gap-3 mt-8 animate-fade-in"
        style={{ animationDelay: "0.2s" }}
      >
        {actionPills.map((action) => (
          <button key={action.label} className="action-pill">
            <action.icon className="w-4 h-4" />
            <span className="text-sm">{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default ChatInterface;
