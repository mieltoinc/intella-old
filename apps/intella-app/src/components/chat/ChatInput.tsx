import { useState, useMemo, useEffect, useRef } from "react";
import {
  Plus,
  Mic,
  ArrowUp,
  Chrome,
  Mail,
  Calendar,
  FolderOpen,
  Github,
  MessageSquare,
  Settings2,
  ChevronDown,
  Search,
  Filter,
  Paperclip,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { models, capabilityIcons, providerOrder, type AIModel } from "@/lib/models";
import { filesToAttachments } from "@/utils/file.util";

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

const connectors = [
  { icon: Chrome, name: "My Browser", connected: true },
  { icon: Mail, name: "Gmail", connected: false },
  { icon: Calendar, name: "Google Calendar", connected: false },
  { icon: FolderOpen, name: "Google Drive", connected: false },
  { icon: Github, name: "GitHub", connected: false },
  { icon: MessageSquare, name: "Slack", connected: false },
];

interface ChatInputProps {
  placeholder?: string;
  onSend?: (message: string, modelId?: string, attachments?: Array<{ type: string; text?: string; attachments?: any[] }>) => void;
  disabled?: boolean;
  model?: string;
  onModelChange?: (model: string) => void;
}

const ChatInput = ({
  placeholder = "Send message to Intella",
  onSend,
  disabled = false,
  model: externalModel,
  onModelChange,
}: ChatInputProps) => {
  const [message, setMessage] = useState("");
  // Use external model if provided, otherwise use local state
  const getInitialModel = () => {
    if (externalModel) {
      return models.find(m => m.id === externalModel) || models[0];
    }
    return models[0];
  };
  const [selectedModel, setSelectedModel] = useState<AIModel>(getInitialModel());
  const [modelPopoverOpen, setModelPopoverOpen] = useState(false);
  const [modelSearch, setModelSearch] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Sync with external model prop
  useEffect(() => {
    if (externalModel) {
      const foundModel = models.find(m => m.id === externalModel);
      if (foundModel && foundModel.id !== selectedModel.id) {
        setSelectedModel(foundModel);
      }
    }
  }, [externalModel]);


  // Debug: Log when component renders
  console.log("ChatInput render", { message, disabled, hasOnSend: !!onSend });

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

  const handleSend = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    
    const trimmedMessage = message.trim();
    const hasContent = trimmedMessage || attachments.length > 0;
    
    if (!hasContent || !onSend || disabled) return;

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
    if (trimmedMessage) {
      contents.push({
        type: 'text',
        text: trimmedMessage,
      });
    }
    contents.push(...attachmentContents);

    onSend(trimmedMessage, selectedModel.id, contents.length > 0 ? contents : undefined);
    setMessage("");
    setAttachments([]);
  };

  return (
    <div className="p-4 border-t border-border/50 bg-background">
      <div className="max-w-3xl mx-auto">
        <div className="rounded-2xl bg-card border border-border/50 p-3">
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={placeholder}
            disabled={disabled}
            className="w-full bg-transparent text-foreground placeholder:text-muted-foreground resize-none outline-none text-sm leading-relaxed min-h-[44px] disabled:opacity-50"
            rows={1}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !disabled) {
                e.preventDefault();
                handleSend();
              }
            }}
          />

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

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-1">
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
                disabled={disabled}
              >
                <Paperclip className="w-5 h-5" />
              </button>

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
                              onModelChange?.(model.id);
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
                  {connectors.map((connector) => (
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
              <button onClick={()=>alert("test")} type="button" className="p-2 rounded-lg hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground">
                <Mic className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  handleSend(e);
                }}
                disabled={disabled || (!message.trim() && attachments.length === 0)}
                className={cn(
                  "p-2 rounded-full transition-all duration-200 relative z-10",
                  (message.trim() || attachments.length > 0) && !disabled
                    ? "bg-primary text-primary-foreground hover:opacity-90 cursor-pointer"
                    : "bg-secondary text-muted-foreground opacity-50 cursor-not-allowed"
                )}
              >
                <ArrowUp className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatInput;
