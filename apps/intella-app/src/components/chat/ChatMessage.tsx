import { MessageContent, MessageActions, MessageAction } from "@/components/ai-elements/message";
import { Message } from "@/components/ai-elements/message";
import { MessageResponse } from "@/components/ai-elements/message";
import { RefreshCcwIcon } from "lucide-react";
import { ThumbsUpIcon } from "lucide-react";
import { ThumbsDownIcon } from "lucide-react";
import { CopyIcon } from "lucide-react";
import type { Segment } from "@/db/schema";
import type { Attachment } from "@/types/sessions.types";
import { Image, File } from "lucide-react";

interface ChatMessageProps {
  content: string;
  isUser?: boolean;
  avatar?: React.ReactNode;
  label?: string;
  children?: React.ReactNode;
  segment?: Segment;
}

const ChatMessage = ({ content, isUser = false, avatar, label, children, segment }: ChatMessageProps) => {
  // Extract attachments from segment
  const attachments: Attachment[] = [];
  if (segment) {
    // Try to get attachments from segmentData.contents first
    if (segment.segmentData && typeof segment.segmentData === 'object') {
      const segmentData = segment.segmentData as any;
      if (segmentData.contents && Array.isArray(segmentData.contents)) {
        segmentData.contents.forEach((contentItem: any) => {
          if (contentItem.type === 'attachment' && contentItem.attachments) {
            attachments.push(...contentItem.attachments);
          }
        });
      }
    }
    // Also check attachments field directly
    if (segment.attachments && typeof segment.attachments === 'object') {
      const segmentAttachments = segment.attachments as any;
      if (Array.isArray(segmentAttachments)) {
        attachments.push(...segmentAttachments);
      } else if (segmentAttachments.attachments && Array.isArray(segmentAttachments.attachments)) {
        attachments.push(...segmentAttachments.attachments);
      }
    }
  }

  const renderAttachment = (attachment: Attachment, index: number) => {
    const isImage = attachment.mime_type?.startsWith('image/');
    const isBase64 = attachment.uri?.startsWith('data:');

    if (isImage && isBase64) {
      return (
        <div key={index} className="mt-2 rounded-lg overflow-hidden">
          <img
            src={attachment.uri}
            alt={attachment.file_name}
            className="max-w-full h-auto rounded-lg"
            style={{ maxHeight: '400px' }}
          />
        </div>
      );
    } else {
      return (
        <div
          key={index}
          className="mt-2 flex items-center gap-2 px-3 py-2 bg-secondary rounded-lg"
        >
          <File className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm text-foreground truncate">{attachment.file_name}</span>
          {attachment.size && (
            <span className="text-xs text-muted-foreground ml-auto">
              {(attachment.size / 1024).toFixed(1)} KB
            </span>
          )}
        </div>
      );
    }
  };

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] px-4 py-3 rounded-2xl bg-secondary text-foreground">
          {content && <p className="text-sm leading-relaxed">{content}</p>}
          {attachments.length > 0 && (
            <div className="mt-2 space-y-2">
              {attachments.map((attachment, index) => renderAttachment(attachment, index))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (

    <div className="space-y-4">
      <div className="flex items-start gap-3">
        {avatar && (
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
            {avatar}
          </div>
        )}
        <div className="flex-1 space-y-4">
          {label && (
            <div className="flex items-center gap-2">
              <span className="text-lg text-foreground">{label}</span>
              <span className="px-2 py-0.5 text-xs rounded-full bg-secondary text-muted-foreground">Lite</span>
            </div>
          )}
          <Message from="assistant">
            <MessageContent>
              {content && (
                <div className="text-foreground/90 leading-relaxed">
                  <MessageResponse shikiTheme={['github-light', 'github-dark-high-contrast']}>
                    {content}
                  </MessageResponse>
                </div>
              )}
              {attachments.length > 0 && (
                <div className="mt-2 space-y-2">
                  {attachments.map((attachment, index) => renderAttachment(attachment, index))}
                </div>
              )}
            </MessageContent>
                <MessageActions>
                 
                  <MessageAction
                    label="Like"
                    onClick={() => {
                      console.log("Like");
                    }}
                    tooltip="Like this response"
                  >
                    <ThumbsUpIcon
                      className="size-4"
                      fill={"none"}
                    />
                  </MessageAction>
                  <MessageAction
                    label="Dislike"
                    onClick={() => {
                      console.log("Dislike");
                    }}
                    tooltip="Dislike this response"
                  >
                    <ThumbsDownIcon
                      className="size-4"
                      fill={"none"}
                    />
                  </MessageAction>
                  <MessageAction
                    label="Copy"
                    onClick={() => {
                      console.log("Copy");
                      navigator.clipboard.writeText(content);
                    }}
                    tooltip="Copy to clipboard"
                  >
                    <CopyIcon className="size-4" />
                  </MessageAction>
                </MessageActions>
          </Message>
          {children}
        </div>
      </div>
    </div>
  );
};

export default ChatMessage;
