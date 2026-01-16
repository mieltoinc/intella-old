/**
 * Mielto API Types
 * Types for Mielto API requests and responses
 */

// OpenAI-compatible completions types
export interface MieltoChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface MieltoChatCompletionRequest {
  model: string;
  messages: MieltoChatMessage[];
  max_tokens?: number;
  temperature?: number;
  top_p?: number;
  stream?: boolean;
  // Mielto-specific options
  userId?: string;
  conversationId?: string;
  collectionIds?: string[];
  includeMemories?: boolean;
}

export interface MieltoChatCompletionChoice {
  index: number;
  message: MieltoChatMessage;
  finish_reason: string | null;
}

export interface MieltoChatCompletionResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: MieltoChatCompletionChoice[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

// Conversations endpoint types
export interface MieltoConversationMessage {
  id?: string;
  role: "system" | "user" | "assistant" | "developer";
  content: string;
  timestamp?: string;
  created_at?: string;
  updated_at?: string;
  conversation_id?: string;
  sender_id?: string;
  tool_calls?: Array<Record<string, any>> | null;
  message_type?: string;
  tags?: string[] | null;
  checksum?: string;
  attachments?: Array<Record<string, any>> | null;
  parent_message_id?: string | null;
  meta_data?: Record<string, any>;
  sent_at?: string;
  owner_id?: string;
  workspace_id?: string;
}

export interface MieltoCreateConversationRequest {
  userId: string;
  title?: string;
  messages?: MieltoConversationMessage[];
  metadata?: Record<string, any>;
  collectionIds?: string[];
  enableMemories?: boolean;
}

export interface MieltoConversation {
  id: string;
  user_id: string;
  title?: string;
  messages: MieltoConversationMessage[];
  meta_data?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface MieltoAddMessageRequest {
  role: "system" | "user" | "assistant";
  content: string;
  metadata?: Record<string, any>;
}

export interface MieltoUpdateConversationRequest {
  title?: string;
  metadata?: Record<string, any>;
}

export interface MieltoListConversationsResponse {
  data: MieltoConversation[];
  total_count: number;
  page?: number;
  limit?: number;
}

// Messages endpoint types
export interface MieltoMessage {
  id?: string; // May be present in responses
  conversation_id: string;
  sender_id: string;
  role: "user" | "assistant" | "system" | "developer";
  content: string;
  tool_calls?: Array<Record<string, any>>;
  message_type?: string;
  tags?: string[];
  checksum?: string;
  attachments?: Array<Record<string, any>>;
  parent_message_id?: string;
  meta_data?: Record<string, any>; // Note: backend uses meta_data, not metadata
  sent_at?: string; // ISO datetime string
  owner_id?: string;
  created_at?: string; // May be present in responses
  updated_at?: string; // May be present in responses
}

export interface MieltoPaginatedMessagesResponse {
  data: MieltoMessage[];
  total_count: number;
}

export interface MieltoGetMessagesOptions {
  conversation_id?: string;
  sender_id?: string;
  role?: string;
  message_type?: string;
  search?: string;
  tags?: string[];
  skip?: number;
  limit?: number;
  order_by?: string;
  order_direction?: "asc" | "desc";
}

// Memories endpoint types
export interface MieltoMemoryResponse {
  memory_id: string;
  user_id: string;
  memory: string; // The memory content
  topics?: string[];
  facts?: string[];
  salience?: number;
  created_at?: string;
  updated_at?: string;
  metadata?: Record<string, unknown>;
}

export interface MieltoMemoryProfileResponse {
  user_id: string;
  profile?: MieltoMemoryResponse;
  structured_profile?: Record<string, unknown>;
}

export interface MieltoMemorySearchRequest {
  query?: string;
  user_id?: string;
  limit?: number; // 1-100, default 10
  retrieval_method?: "agentic" | "agentic_vector" | "agentic_hybrid" | "agentic_keyword" | "vector" | "hybrid" | "keyword" | "last_n" | "first_n";
}

export interface MieltoMemorySearchResponse {
  data: MieltoMemoryResponse[];
  total_results: number;
  query?: string;
  retrieval_method: string;
}

// ============================================================================
// INTEGRATION TYPES
// ============================================================================

export type IntegrationStatus = 'active' | 'beta' | 'deprecated' | 'maintenance';
export type IntegrationCategory = 
  | 'communication'
  | 'productivity'
  | 'crm'
  | 'database'
  | 'storage'
  | 'payment'
  | 'analytics'
  | 'marketing'
  | 'development'
  | 'other';

export type AuthMethodType = 'oauth2' | 'apiKey' | 'basic' | 'bearer' | 'jwt' | 'custom';
export type FieldType = 'text' | 'password' | 'email' | 'url' | 'textarea' | 'select' | 'checkbox' | 'file' | 'keyValue';

export interface AuthField {
  key: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  defaultValue?: any;
  required?: boolean;
  options?: Array<{ label: string; value: string }>;
  validation?: {
    pattern?: string;
    minLength?: number;
    maxLength?: number;
    custom?: string;
  };
  helpText?: string;
  helpUrl?: string;
  secure?: boolean;
  conditionalDisplay?: {
    field: string;
    operator: 'equals' | 'notEquals' | 'contains' | 'isEmpty' | 'isNotEmpty' | 'in';
    value?: any;
    logic?: 'AND' | 'OR';
    conditions?: any[];
  };
  conditionalRequired?: {
    field: string;
    operator: string;
    value: any;
  };
  dynamicLookup?: {
    enabled: boolean;
    endpoint: string;
    dependsOn?: string[];
    buttonLabel?: string;
    autoTrigger?: boolean;
    description?: string;
  };
  dynamicValidation?: {
    type: string;
    baseUrlField?: string;
  };
  onChange?: {
    action: string;
    description: string;
  };
  accept?: string[];
  maxSize?: number;
  keyValueConfig?: {
    minPairs?: number;
    maxPairs?: number;
    keyPlaceholder?: string;
    valuePlaceholder?: string;
    valueSecure?: boolean;
  };
}

export interface AuthMethod {
  id: string;
  type: AuthMethodType;
  name: string;
  description?: string;
  recommended?: boolean;
  deprecated?: boolean;
  requiresAdmin?: boolean;
  oauth2?: {
    authorizationUrl: string;
    tokenUrl: string;
    scopes?: Array<{
      name: string;
      description: string;
      required?: boolean;
    }>;
    grantType?: 'authorization_code' | 'client_credentials' | 'password' | 'refresh_token';
    pkce?: boolean;
  };
  apiKey?: {
    headerName?: string;
    paramName?: string;
    location?: 'header' | 'query' | 'cookie';
    prefix?: string;
  };
  basic?: {
    usernameLabel?: string;
    passwordLabel?: string;
  };
  jwt?: {
    algorithm?: string;
    expiresIn?: number;
  };
  fields?: AuthField[];
  testConnection?: {
    endpoint: string;
    method?: 'GET' | 'POST';
    expectedStatusCode?: number;
    timeout?: number;
    useCustomEndpoint?: boolean;
  };
  validation?: {
    rules?: Array<{
      id: string;
      type: 'sync' | 'async';
      description: string;
      endpoint?: string;
      method?: string;
      function?: string;
      triggerOn?: string[];
    }>;
    crossFieldValidation?: Array<{
      id: string;
      description: string;
      condition: any;
      rule: any;
      errorMessage: string;
    }>;
  };
}

export interface BaseIntegration {
  id: string;
  name: string;
  description?: string;
  version: string;
  status: IntegrationStatus;
  category: IntegrationCategory;
  tags?: string[];
  branding?: {
    logo?: {
      url?: string;
      svg?: string;
      base64?: string;
    };
    icon?: {
      url?: string;
      svg?: string;
    };
    primaryColor?: string;
    secondaryColor?: string;
  };
  provider?: {
    name: string;
    website?: string;
    documentation?: string;
    support?: string;
  };
  authentication?: {
    methods: AuthMethod[];
    defaultMethod?: string;
  };
  configuration?: {
    baseUrl?: string;
    timeout?: number;
    rateLimit?: {
      requests: number;
      period: 'second' | 'minute' | 'hour' | 'day';
      retryAfter?: boolean;
    };
    retryPolicy?: {
      maxRetries?: number;
      backoffMultiplier?: number;
      initialDelay?: number;
      maxDelay?: number;
      retryableStatusCodes?: number[];
    };
    pagination?: {
      type: 'offset' | 'cursor' | 'page';
      defaultPageSize?: number;
      maxPageSize?: number;
    };
    customFields?: any[];
  };
  capabilities?: {
    actions?: Array<{
      id: string;
      name: string;
      description: string;
      type: 'api' | 'mcp' | 'function';
      endpoint?: string;
      method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
      parameters?: Array<{
        name: string;
        type: 'string' | 'number' | 'boolean' | 'array' | 'object';
        required?: boolean;
        description?: string;
        default?: any;
      }>;
      responseSchema?: any;
    }>;
    triggers?: Array<{
      id: string;
      name: string;
      description: string;
      type: 'webhook' | 'polling' | 'realtime';
      pollingInterval?: number;
    }>;
    webhooks?: {
      supported: boolean;
      events?: string[];
      setupRequired?: boolean;
      verificationMethod?: 'signature' | 'token' | 'none';
    };
  };
  metadata?: {
    createdAt?: string;
    updatedAt?: string;
    createdBy?: string;
    deprecated?: boolean;
    deprecationDate?: string;
    replacedBy?: string;
    popularity?: number;
    installCount?: number;
    custom?: Record<string, any>;
  };
  requirements?: {
    minPlatformVersion?: string;
    dependencies?: string[];
    permissions?: string[];
  };
  ui?: {
    installUrl?: string;
    configurationUrl?: string;
    setupGuideUrl?: string;
    videoUrl?: string;
    featured?: boolean;
    displayOrder?: number;
    category?: string;
  };
}

// ============================================================================
// MODEL PROVIDER TYPES
// ============================================================================

export type ModelStatus = 'active' | 'beta' | 'deprecated' | 'preview' | 'maintenance';
export type ModelType =
  | 'text-generation'
  | 'chat'
  | 'completion'
  | 'embedding'
  | 'image-generation'
  | 'image-to-text'
  | 'text-to-speech'
  | 'speech-to-text'
  | 'translation'
  | 'summarization'
  | 'code-generation'
  | 'classification'
  | 'sentiment-analysis'
  | 'question-answering'
  | 'multimodal';

export type AuthMethodTypeModel = 
  | 'api_key'
  | 'public_secret_key'
  | 'bearer_token'
  | 'oauth2'
  | 'service_account'
  | 'custom';

export interface ModelAuthMethod {
  id: string;
  type: AuthMethodTypeModel;
  name: string;
  description?: string;
  recommended?: boolean;
  requiresApproval?: boolean;
  headerConfig?: {
    headerName: string;
    prefix?: string;
    location?: 'header' | 'query' | 'body';
  };
  fields?: Array<{
    key: string;
    label: string;
    type: 'text' | 'password' | 'textarea' | 'select' | 'url';
    required?: boolean;
    secure?: boolean;
    placeholder?: string;
    helpText?: string;
    helpUrl?: string;
    validation?: {
      pattern?: string;
      minLength?: number;
      maxLength?: number;
      custom?: string;
    };
    options?: Array<{ label: string; value: string }>;
    defaultValue?: any;
    conditionalDisplay?: {
      field: string;
      operator: 'equals' | 'notEquals' | 'contains' | 'in';
      value: any;
    };
    usageContext?: 'request_header' | 'request_body' | 'query_param' | 'url_path' | 'metadata';
    parameterName?: string;
  }>;
  oauth2Config?: {
    authorizationUrl: string;
    tokenUrl: string;
    scopes?: Array<{ name: string; description: string }>;
    grantType?: 'authorization_code' | 'client_credentials';
  };
  testConnection?: {
    endpoint: string;
    method?: 'GET' | 'POST';
    expectedResponse?: any;
  };
}

export interface Model {
  id: string;
  name: string;
  description?: string;
  type: ModelType;
  version?: string;
  status: ModelStatus;
  dimensions?: number;
}

export interface ModelProvider {
  id: string;
  name: string;
  website: string;
  status?: ModelStatus;
  description?: string;
  documentation?: string;
  models?: Model[];
  capabilities?: {
    streaming?: boolean;
    functionCalling?: boolean;
    vision?: boolean;
    json?: boolean;
    fineTuning?: boolean;
    batchProcessing?: boolean;
    systemPrompt?: boolean;
    multiTurn?: boolean;
    codeExecution?: boolean;
    webSearch?: boolean;
    hasEmbedding?: boolean;
  };
  modalities?: {
    input?: Array<'text' | 'image' | 'audio' | 'video' | 'code'>;
    output?: Array<'text' | 'image' | 'audio' | 'video' | 'code' | 'embeddings'>;
  };
  parameters?: {
    contextWindow?: number;
    maxOutputTokens?: number;
    defaultTemperature?: number;
    temperatureRange?: { min: number; max: number };
    topPSupported?: boolean;
    topKSupported?: boolean;
    stopSequences?: boolean;
    presencePenalty?: boolean;
    frequencyPenalty?: boolean;
    seed?: boolean;
  };
  embedding?: {
    dimensions?: number;
    configurableDimensions?: boolean;
    dimensionRange?: { min: number; max: number };
    batchSize?: number;
    maxInputTokens?: number;
    normalization?: 'l2' | 'none';
    similarity?: 'cosine' | 'euclidean' | 'dot-product';
  };
  pricing?: {
    currency?: string;
    inputCostPer1kTokens?: number;
    outputCostPer1kTokens?: number;
    embeddingCostPer1kTokens?: number;
    imageCostPerImage?: number;
    audioCostPerMinute?: number;
    fineTuningTrainingCost?: number;
    fineTuningInputCost?: number;
    fineTuningOutputCost?: number;
    batchDiscount?: number;
  };
  performance?: {
    averageLatency?: number;
    throughput?: number;
    timeToFirstToken?: number;
  };
  limits?: {
    requestsPerMinute?: number;
    tokensPerMinute?: number;
    requestsPerDay?: number;
    concurrentRequests?: number;
    batchQueueLimit?: number;
  };
  training?: {
    trainingDataCutoff?: string;
    languages?: string[];
    specializations?: string[];
  };
  apiEndpoint?: {
    baseUrl: string;
    headers?: {
      name: string;
      value: string;
    };
  };
  authentication?: {
    methods: ModelAuthMethod[];
    defaultMethod?: string;
  };
  compatibility?: {
    openaiCompatible?: boolean;
    anthropicCompatible?: boolean;
    huggingfaceCompatible?: boolean;
    customFormat?: boolean;
  };
  safety?: {
    contentFiltering?: boolean;
    moderationEndpoint?: string;
    safetyCategories?: string[];
  };
  metadata?: {
    releaseDate?: string;
    deprecationDate?: string;
    replacedBy?: string;
    tags?: string[];
    benchmarks?: {
      mmlu?: number;
      humanEval?: number;
      hellaswag?: number;
      gsm8k?: number;
    };
    license?: string;
    openSource?: boolean;
    modelSize?: string;
  };
  ui?: {
    displayName?: string;
    shortDescription?: string;
    icon?: string;
    color?: string;
    category?: 'flagship' | 'standard' | 'fast' | 'economical' | 'specialized';
    recommended?: boolean;
    featured?: boolean;
    displayOrder?: number;
  };
}


// ============================================================================
// API RESPONSE TYPES
// ============================================================================

export interface IntegrationsResponse {
  integrations: BaseIntegration[];
  models: ModelProvider[];
  [x: string]: any;
}

export interface ModelProvidersResponse {
  data: ModelProvider[];
  total?: number;
  page?: number;
  limit?: number;
}

export interface IntegrationWithRelationsResponse {
  data: BaseIntegration[];
  models?: ModelProvider[];
  [x: string]: any;
}

// ============================================================================
// FILTER TYPES
// ============================================================================

export interface IntegrationFilters {
  category?: IntegrationCategory | string;
  status?: IntegrationStatus | string;
  tags?: string | string[];
  type?: string | string[]; // 'models', 'vector_stores', 'all'
  search?: string;
  limit?: number;
  offset?: number;
}

export interface ModelProviderFilters {
  provider?: string;
  type?: ModelType | string;
  status?: ModelStatus | string;
  search?: string;
  limit?: number;
  offset?: number;
}

