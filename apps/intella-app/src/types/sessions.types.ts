/**
 * Session-related type definitions
 */

export interface Attachment {
  file_name: string;
  uri: string; // url, base64, s3 url, etc.
  mime_type: string;
  type: string;
  size: number;
}

export interface DataAnnotation {
  type: string; // "context" | "integration" | "tabs" | "notes"
  data: any;
  [key: string]: any;
}

export interface Content {
  type: string; // "text" | "attachment" | "data-annotation"
  text?: string; // Text is the main content of the message
  attachments?: Attachment[]; // Attachments are for files or images to be added to the message
  data?: DataAnnotation[]; // Data annotations are for external data sources as additional context to the message
}

export interface Message {
  id: string;
  role: string; // "user" | "assistant"
  contents: Content[];
}

export interface SessionInitiate {
  id?: string;
  type: string; // "multi" | "task" | "chat"; multi is default
  messages: Message[];
  agent_id?: string;
  model_id?: string;
}

export type SessionStatus = 
  | "pending" 
  | "active" 
  | "processing" 
  | "completed" 
  | "failed";

export type SessionType = "chat" | "task" | "multi";

