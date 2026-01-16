# Intella Architecture & Structure Documentation

## Table of Contents

1. [Overview](#overview)
2. [Core Components](#core-components)
3. [System Architecture](#system-architecture)
4. [Data Flow](#data-flow)
5. [Technical Stack](#technical-stack)
6. [Component Details](#component-details)
7. [Streaming & Durable Agents](#streaming--durable-agents)
8. [Database Schema](#database-schema)
9. [Integration Points](#integration-points)

---

## Overview

Intella is an autonomous agent orchestration platform that enables users to chat, assign, and delegate work to AI agents like Claude Code, Codex, and custom agents. The platform autonomously works with Claude Code, Codex, Cursor, and more to automate various tasks including code review, documentation generation from Slack, Linear, and GitHub.

### Key Capabilities

- **Multi-Agent Orchestration**: Coordinate multiple AI agents working on complex tasks
- **Session Management**: Persistent conversation sessions with full history
- **Sandbox Execution**: Isolated code execution environments (E2B, Daytona, Modal)
- **Filesystem Management**: Virtual filesystem for agent operations
- **Durable Streaming**: Resumable, fault-tolerant streaming of agent responses
- **Tool Integration**: Seamless integration with external tools and services

---

## Core Components

### 1. Sessions

Sessions are the primary unit of work in Intella. Each session represents a conversation or task execution context.

#### Session Structure

- **ID**: Unique identifier (format: `sess_<ULID>`)
- **User ID**: Owner of the session
- **Title & Slug**: Human-readable identifiers
- **Type**: `chat`, `task`, or `multi`
- **Status**: `pending`, `processing`, `completed`, `failed`
- **Agent Configuration**: Selected agent and model
- **Metadata**: Cost tracking, custom metadata

#### Session Lifecycle

1. **Initiation**: Client creates session via `/sessions/initiate`
2. **Processing**: Messages are processed through Inngest functions
3. **Streaming**: Responses streamed via Redis Streams to client
4. **Completion**: Session status updated based on outcome

#### Session Types

- **Chat**: Simple conversational interactions
- **Task**: Single-purpose task execution
- **Multi**: Complex multi-step workflows with multiple agents

### 2. Agents

Agents are AI-powered workers that execute tasks. Intella supports multiple agent types with a unified interface.

#### Supported Agents

- **Intella Lite**: Default lightweight agent (OpenAI-compatible)
- **Claude Agent**: Powered by Claude Code provider (Anthropic)
- **Codex Agent**: Powered by Codex CLI provider (OpenAI)
- **OpenCode Agent**: Powered by OpenCode SDK provider

#### Agent Architecture

```
AgentManager
├── Agent Registry (Map<AgentType, IAgent>)
├── Default Agent Selection
└── Agent Configuration Management
```

#### Agent Interface

All agents implement the `IAgent` interface:

```typescript
interface IAgent {
  type: AgentType;
  execute(request: TaskRequest): Promise<TaskResponse>;
  stream(request: TaskRequest): AsyncIterable<StreamChunk>;
  configure(config: AgentConfig): void;
  getModel(): LanguageModel;
}
```

#### Agent Execution Modes

1. **Direct Execution**: Single agent processes task
2. **Orchestrated Execution**: Multiple agents coordinate via Orchestrator
   - **Sequential**: Agents work in sequence, passing results
   - **Parallel**: Agents work simultaneously, results combined
   - **Conditional**: Route to agents based on task characteristics

### 3. Sandboxes

Sandboxes provide isolated execution environments for code execution, file operations, and tool usage.

#### Sandbox Providers

- **E2B**: Cloud sandbox environment for code execution
- **Daytona**: Development environment sandboxes
- **Modal**: Serverless sandbox execution

#### Sandbox Lifecycle

1. **Initialization**: Sandbox created/connected via SDK
2. **Execution**: Commands and code executed in isolated environment
3. **File Operations**: Read/write operations within sandbox
4. **Termination**: Sandbox closed and resources released

#### Sandbox Features

- Command execution (`executeCommand`)
- Code execution (`runCode`) for Python, JavaScript, etc.
- File operations (read, write, upload, download)
- Environment variable management
- Connection to existing sandboxes

#### Sandbox Manager

The `SandboxManager` handles:
- Provider registration and selection
- Sandbox lifecycle management
- Connection pooling and reuse
- Status tracking and monitoring

### 4. Filesystem

The filesystem abstraction provides a unified interface for file operations across different storage backends.

#### Filesystem Providers

- **AgentFS**: Persistent filesystem backed by database
- **Memory**: In-memory filesystem for temporary operations
- **Sandbox**: Direct filesystem access to sandbox environments

#### Filesystem Operations

- **File Operations**: read, write, append, delete, copy, move
- **Directory Operations**: list, create, remove
- **Key-Value Store**: get, set, delete, list keys
- **Tool Call Tracking**: Record and query tool execution history

#### Filesystem Manager

The `FilesystemManager` provides:
- Provider registration and selection
- Unified API across providers
- Path normalization and validation
- Tool call metadata tracking

### 5. Streaming (Durable Agents)

Intella implements a robust streaming system using Redis Streams for durable, resumable agent responses.

#### Streaming Architecture

```
Agent → SDK.streamTask() → Redis Stream → SSE/WebSocket → Client
```

#### Key Features

- **Durable Streams**: Messages persisted in Redis Streams
- **Resumable**: Clients can reconnect and resume from last received chunk
- **Consumer Groups**: Multiple clients can subscribe to same stream
- **Chunk Tracking**: Each chunk has unique ID for resumption
- **Segment Association**: Chunks linked to segments for context

#### Streaming Flow

1. **Agent Execution**: Agent generates response chunks
2. **Redis Publishing**: Each chunk published to `session:{sessionId}:stream`
3. **Client Subscription**: Client subscribes via `/api/streams`
4. **Chunk Delivery**: Chunks delivered via Server-Sent Events (SSE)
5. **Resumption**: Client can reconnect with `lastChunkId` to resume

#### Stream Chunk Structure

```typescript
interface StreamChunkData {
  chunkId: string;           // Unique chunk identifier
  chunk: string;             // Text content
  segmentId: string | null;  // Associated segment
  isDone: boolean;           // Completion flag
  type: 'text-delta' | 'tool_call' | 'thinking' | 'tool_result' | 'done';
  senderType: 'user' | 'assistant' | 'system';
  timestamp: number;
  data: any;                 // Additional metadata
}
```

---

## System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Client Layer                          │
│  (React App / Web App / CLI / API Clients)                  │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ HTTP/SSE
                     │
┌────────────────────▼────────────────────────────────────────┐
│                    API Gateway Layer                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  Sessions    │  │   Streams    │  │   Agents     │      │
│  │   API        │  │     API      │  │     API      │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ Events / Messages
                     │
┌────────────────────▼────────────────────────────────────────┐
│                 Background Processing                        │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Inngest Functions                        │   │
│  │  ┌────────────────────────────────────────────────┐  │   │
│  │  │  processSessionMessage()                       │  │   │
│  │  │  - Build context from segments                │  │   │
│  │  │  - Initialize agent                           │  │   │
│  │  │  - Execute task                               │  │   │
│  │  │  - Stream chunks to Redis                     │  │   │
│  │  └────────────────────────────────────────────────┘  │   │
│  └──────────────────────────────────────────────────────┘   │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ SDK Calls
                     │
┌────────────────────▼────────────────────────────────────────┐
│                    Intella SDK                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Agent      │  │ Orchestrator │  │  Sandbox     │      │
│  │  Manager     │  │              │  │  Manager    │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│  ┌──────────────┐  ┌──────────────┐                        │
│  │ Filesystem   │  │   Agents     │                        │
│  │  Manager     │  │  (Claude,    │                        │
│  └──────────────┘  │   Codex, etc)│                        │
│                    └──────────────┘                        │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ Provider APIs
                     │
┌────────────────────▼────────────────────────────────────────┐
│                  External Services                           │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │  E2B     │  │ Daytona  │  │  Modal   │  │  Mielto  │   │
│  │ Sandbox  │  │ Sandbox  │  │ Sandbox  │  │  Memory  │   │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### Data Storage Layer

```
┌─────────────────────────────────────────────────────────────┐
│                    PostgreSQL Database                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Sessions   │  │   Segments   │  │  Sandboxes   │      │
│  │              │  │              │  │              │      │
│  │ - id         │  │ - id         │  │ - id         │      │
│  │ - userId     │  │ - sessionId  │  │ - sessionId  │      │
│  │ - title      │  │ - parentId   │  │ - sandboxId  │      │
│  │ - type       │  │ - mode       │  │ - provider   │      │
│  │ - status     │  │ - type       │  │ - status     │      │
│  │ - agentId    │  │ - content    │  │ - config     │      │
│  │ - modelId    │  │ - metadata   │  │ - metadata   │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│  ┌──────────────┐  ┌──────────────┐                        │
│  │   Files      │  │ Agent Configs│                        │
│  │              │  │              │                        │
│  │ - id         │  │ - id         │                        │
│  │ - sessionId  │  │ - userId     │                        │
│  │ - segmentId  │  │ - agentId    │                        │
│  │ - path       │  │ - modelId    │                        │
│  │ - content    │  │ - config     │                        │
│  └──────────────┘  └──────────────┘                        │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                    Redis Streams                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  session:{sessionId}:stream                           │   │
│  │  - Stream chunks for session                          │   │
│  │  - Consumer groups for multiple clients               │   │
│  │  - Resumable from last chunk ID                       │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  sandbox:{sandboxId}:commands                          │   │
│  │  - Commands for CLI daemon                            │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  sandbox:{sandboxId}:results                           │   │
│  │  - Execution results from CLI                         │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

---

## Data Flow

### Session Initiation Flow

```
1. Client → POST /sessions/initiate
   ├─ Create session record in DB
   ├─ Create initial segments from messages
   └─ Publish user messages to Redis stream

2. API → Inngest Event: session/message.process
   └─ Trigger background processing

3. Inngest Function: processSessionMessage
   ├─ Step 1: Build context
   │  ├─ Fetch session from DB
   │  ├─ Load recent segments
   │  └─ Fetch memories from Mielto
   │
   ├─ Step 2: Execute agent
   │  ├─ Initialize IntellaSDK
   │  ├─ Configure agent (Claude/Codex/etc)
   │  ├─ Build TaskRequest from segments
   │  ├─ Stream agent response
   │  └─ Publish chunks to Redis stream
   │
   └─ Step 3: Update session
      ├─ Update segment status
      └─ Update session status
```

### Streaming Flow

```
1. Agent Execution
   └─ SDK.streamTask() generates chunks

2. Chunk Publishing
   └─ Each chunk → publishChunk(sessionId, chunk)
      └─ Redis XADD to session:{sessionId}:stream

3. Client Subscription
   └─ GET /api/streams?sessionId=xxx
      └─ SSE connection established

4. Stream Reading
   └─ Redis XREADGROUP
      ├─ Read from last received chunk ID
      └─ Block and wait for new chunks

5. Chunk Delivery
   └─ Chunk → SSE event → Client
      └─ Client updates UI in real-time

6. Resumption (on reconnect)
   └─ Client sends lastChunkId
      ├─ Read missed chunks from Redis
      └─ Resume live streaming
```

### Agent Orchestration Flow

```
1. Task Request
   └─ OrchestrationRequest
      ├─ task: TaskRequest
      ├─ agents: AgentType[]
      ├─ strategy: 'sequential' | 'parallel' | 'conditional'
      └─ options: OrchestrationOptions

2. Strategy Execution

   Sequential:
   ├─ Agent 1 executes task
   ├─ Result passed to Agent 2
   ├─ Agent 2 processes with context
   └─ Final result returned

   Parallel:
   ├─ All agents execute simultaneously
   ├─ Results collected
   ├─ Combined based on combineStrategy
   └─ Merged result returned

   Conditional:
   ├─ Router function selects agent
   ├─ Selected agent executes
   └─ Result returned

3. Response Aggregation
   └─ OrchestrationResponse
      ├─ result: string
      ├─ agentResponses: AgentResponse[]
      └─ strategy: OrchestrationStrategy
```

### Sandbox Execution Flow

```
1. Sandbox Initialization
   └─ SDK.initializeSandbox(provider, config)
      ├─ Create sandbox via provider API
      ├─ Store sandbox record in DB
      └─ Return sandbox instance

2. Command Execution
   └─ sandbox.executeCommand(command, options)
      ├─ Execute in isolated environment
      ├─ Capture stdout/stderr
      └─ Return CommandResult

3. Code Execution
   └─ sandbox.runCode(code, options)
      ├─ Execute interpreted code
      ├─ Capture results, logs, errors
      └─ Return CodeExecutionResult

4. File Operations
   └─ sandbox.readFile/writeFile/etc
      ├─ Validate path
      ├─ Execute operation
      └─ Return result

5. Sandbox Termination
   └─ sandbox.close()
      ├─ Cleanup resources
      └─ Update DB status
```

---

## Technical Stack

### Frontend
- **React** with TypeScript
- **Vite** for build tooling
- **Tailwind CSS** for styling
- **Hono** for API routes (in intella-app)

### Backend
- **Node.js** / **Bun** runtime
- **Hono** web framework
- **Inngest** for background job processing
- **PostgreSQL** with Drizzle ORM
- **Redis** for streaming and pub/sub

### SDK & Libraries
- **@intella/sdk**: Core SDK package
- **AI SDK v6**: Unified AI provider interface
- **Drizzle ORM**: Type-safe database queries
- **Redis Client**: Official Redis client for streams

### External Integrations
- **E2B**: Cloud sandbox provider
- **Daytona**: Development sandbox provider
- **Modal**: Serverless sandbox provider
- **Mielto**: Memory and profile management
- **Anthropic Claude Code**: Agent provider
- **OpenAI Codex**: Agent provider

---

## Component Details

### Session Manager (CLI)

The CLI includes a `SessionManager` for handling multiple concurrent sessions:

```typescript
class SessionManager {
  - sessions: Map<string, SessionHandler>
  
  + registerSession(sandboxId, sessionId)
  + unregisterSession(sandboxId, sessionId)
  + getActiveSessions()
  + stopAll()
}
```

Each `SessionHandler`:
- Manages a single session lifecycle
- Subscribes to Redis command stream
- Executes commands in sandbox
- Publishes results back to Redis

### Orchestrator

The `Orchestrator` coordinates multiple agents:

```typescript
class Orchestrator {
  - agentManager: AgentManager
  
  + orchestrate(request: OrchestrationRequest)
  + sequentialOrchestration()
  + parallelOrchestration()
  + conditionalOrchestration()
  + addCustomStrategy()
}
```

### Filesystem Providers

#### AgentFS Provider
- Persistent filesystem backed by database
- Supports file operations and key-value store
- Tool call history tracking

#### Memory Provider
- In-memory filesystem for temporary operations
- Fast but non-persistent
- Useful for single-session operations

#### Sandbox Provider
- Direct access to sandbox filesystem
- Real file operations in isolated environment
- Synchronized with sandbox state

### Sandbox Providers

#### E2B Provider
- Cloud-based sandbox environment
- Template-based initialization
- Full Linux environment with tools

#### Daytona Provider
- Development workspace sandboxes
- Git integration
- Multi-container support

#### Modal Provider
- Serverless sandbox execution
- On-demand resource allocation
- Cost-effective for intermittent use

---

## Streaming & Durable Agents

### Durable Streaming Architecture

Intella implements durable streaming to ensure agent responses are never lost, even if clients disconnect.

#### Key Components

1. **Redis Streams**: Persistent message queue
   - Messages stored with unique IDs
   - Consumer groups for multiple subscribers
   - Automatic message acknowledgment

2. **Chunk Tracking**: Each chunk has unique ID
   - Enables resumption from specific point
   - Prevents duplicate delivery
   - Supports out-of-order delivery

3. **Segment Association**: Chunks linked to segments
   - Maintains conversation context
   - Enables segment-level resumption
   - Supports multi-segment conversations

#### Resumption Flow

```
1. Client Disconnects
   └─ Last received chunkId stored locally

2. Client Reconnects
   └─ GET /api/streams?sessionId=xxx&lastChunkId=yyy

3. Server Resumption
   ├─ Read from lastChunkId + 1
   ├─ Deliver missed chunks
   └─ Resume live streaming

4. Client Processing
   ├─ Apply missed chunks
   └─ Continue with live stream
```

#### Consumer Groups

Redis consumer groups enable:
- Multiple clients subscribing to same stream
- Load balancing across consumers
- Automatic failover if consumer dies
- Message acknowledgment tracking

### Stream Types

1. **Text Delta**: Incremental text chunks
2. **Tool Call**: Agent tool invocation
3. **Tool Result**: Tool execution result
4. **Thinking**: Agent reasoning process
5. **Attachments**: File attachments
6. **Done**: Segment completion signal
7. **Error**: Error notification

---

## Database Schema

### Sessions Table

```sql
CREATE TABLE sessions (
    id VARCHAR PRIMARY KEY,
    user_id VARCHAR NOT NULL,
    title VARCHAR NOT NULL,
    slug VARCHAR NOT NULL,
    summary TEXT,
    type VARCHAR NOT NULL,  -- 'chat', 'task', 'multi'
    status VARCHAR NOT NULL, -- 'pending', 'processing', 'completed', 'failed'
    agent_id VARCHAR,
    model_id VARCHAR,
    cost JSONB DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

### Segments Table

```sql
CREATE TABLE segments (
    id VARCHAR PRIMARY KEY,
    session_id VARCHAR NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    parent_id VARCHAR REFERENCES segments(id) ON DELETE SET NULL,
    mode VARCHAR NOT NULL,      -- 'chat', 'event'
    type VARCHAR NOT NULL,      -- 'message', 'tool_call'
    status VARCHAR NOT NULL,
    sender_id VARCHAR,
    sender_type VARCHAR,        -- 'user', 'agent', 'system', 'developer'
    content TEXT,
    checksum VARCHAR,
    agent_id VARCHAR,
    model_id VARCHAR,
    segment_data JSONB DEFAULT '{}',
    attachments JSONB DEFAULT '{}',
    cost JSONB DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

### Sandboxes Table

```sql
CREATE TABLE sandboxes (
    id VARCHAR PRIMARY KEY,
    user_id VARCHAR NOT NULL,
    session_id VARCHAR NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    sandbox_id VARCHAR,
    provider VARCHAR,           -- 'e2b', 'daytona', 'modal'
    status VARCHAR NOT NULL,    -- 'running', 'stopped', 'error'
    template_id VARCHAR,
    config JSONB DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    cost JSONB DEFAULT '{}',
    connection_data JSONB DEFAULT '{}',
    last_activity_at TIMESTAMP,
    terminated_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

### Agent Configs Table

```sql
CREATE TABLE agent_configs (
    id VARCHAR PRIMARY KEY,
    user_id VARCHAR NOT NULL,
    agent_id VARCHAR NOT NULL,
    model_id VARCHAR,
    provider VARCHAR,
    is_default BOOLEAN DEFAULT FALSE,
    config JSONB DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

---

## Integration Points

### Inngest Integration

Inngest functions handle background processing:

- **processSessionMessage**: Main function for processing session messages
  - Concurrency: 50 per session
  - Throttling: 100 per user per hour
  - Steps: Build context → Execute agent → Update session

### Redis Integration

Redis Streams used for:
- **Session Streaming**: `session:{sessionId}:stream`
- **CLI Commands**: `sandbox:{sandboxId}:commands`
- **CLI Results**: `sandbox:{sandboxId}:results`

### Mielto Integration

Mielto provides:
- Profile memory for users
- Searchable memory store
- Context enhancement for agents

### Provider Integrations

#### Claude Code
- CLI-based authentication
- Tool support (Read, Write, Edit)
- Permission modes
- MCP server integration

#### Codex CLI
- CLI-based authentication
- Reasoning effort levels
- Approval modes
- Sandbox mode configuration

#### OpenCode
- CLI-based authentication
- Multi-provider model support
- Standard AI SDK interface

---

## Security Considerations

### Sandbox Isolation
- Each sandbox is fully isolated
- No network access to internal systems
- Resource limits enforced
- Automatic cleanup on termination

### Path Validation
- All file paths validated
- Prevents directory traversal
- Sandbox directory restrictions
- Security layer in CLI sandbox

### Authentication
- User-based session ownership
- API key management for agents
- CLI authentication for providers
- Token-based API access

### Data Privacy
- User data isolated per user_id
- Session data encrypted at rest
- Sandbox data ephemeral
- Cost tracking per user

---

## Scalability & Performance

### Horizontal Scaling
- Stateless API servers
- Redis Streams for load distribution
- Inngest for distributed processing
- Database connection pooling

### Caching Strategy
- Session data cached in memory
- Redis for hot data
- Database for persistence
- Lazy loading of segments

### Performance Optimizations
- Batch segment creation
- Parallel context building
- Streaming responses (no buffering)
- Connection pooling for providers

---

## Future Enhancements

### Planned Features
- Custom agent registration
- Advanced orchestration strategies
- Real-time collaboration
- Webhook integrations
- Analytics and monitoring

### Architecture Improvements
- GraphQL API layer
- WebSocket support
- Edge function deployment
- Multi-region support
- Enhanced error recovery

---

## Conclusion

Intella provides a comprehensive platform for autonomous agent orchestration with:

- **Flexible Agent System**: Multiple agent types with unified interface
- **Robust Session Management**: Persistent, resumable conversations
- **Isolated Execution**: Secure sandbox environments
- **Durable Streaming**: Fault-tolerant, resumable responses
- **Extensible Architecture**: Plugin-based provider system

The architecture is designed for scalability, reliability, and extensibility, enabling complex multi-agent workflows while maintaining simplicity for common use cases.
