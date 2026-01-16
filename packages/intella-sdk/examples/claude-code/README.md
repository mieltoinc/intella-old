# Claude Code Agent Examples

This folder contains examples demonstrating how to use the Claude Code agent through the Intella SDK.

## Prerequisites

1. **Install dependencies:**
   ```bash
   npm install @intella/sdk ai ai-sdk-provider-claude-code
   ```

2. **Install Claude Code CLI:**
   ```bash
   npm install -g @anthropic-ai/claude-code
   ```

3. **Authenticate:**
   ```bash
   claude login
   ```
   This will open a browser window for authentication. You need a Claude Pro or Max subscription.

## Examples

### 1. Basic Usage (`basic-usage.ts`)

Demonstrates the simplest way to use the Claude Code agent:

```bash
npx tsx examples/claude-code/basic-usage.ts
```

**Features:**
- Basic agent configuration
- Simple task execution
- Response handling

### 2. Advanced Configuration (`advanced-config.ts`)

Shows how to configure the Claude Code agent with advanced options:

```bash
npx tsx examples/claude-code/advanced-config.ts
```

**Features:**
- Tool permissions (allowedTools, disallowedTools)
- Permission modes
- MCP server configuration
- Custom working directory
- Verbose logging

### 3. Streaming (`streaming.ts`)

Demonstrates streaming responses from the Claude Code agent:

```bash
npx tsx examples/claude-code/streaming.ts
```

**Features:**
- Real-time response streaming
- Chunk-by-chunk output
- Completion detection

### 4. Orchestration (`orchestration.ts`)

Shows how to orchestrate multiple agents including Claude Code:

```bash
npx tsx examples/claude-code/orchestration.ts
```

**Features:**
- Sequential orchestration (agents work in sequence)
- Parallel orchestration (agents work simultaneously)
- Result combination strategies

### 5. Model Comparison (`model-comparison.ts`)

Compares different Claude models (Opus, Sonnet, Haiku) on the same task:

```bash
npx tsx examples/claude-code/model-comparison.ts
```

**Features:**
- Model performance comparison
- Response time analysis
- Token usage tracking

## Claude Code Models

The Claude Code provider supports three model shortcuts:

- **`opus`**: Claude Opus - Most capable model, best for complex reasoning
- **`sonnet`**: Claude Sonnet - Balanced performance and capability (default)
- **`haiku`**: Claude Haiku - Fastest model, good for simple tasks

You can also use full model identifiers:
- `claude-opus-4-5`
- `claude-sonnet-4-5-20250929`
- `claude-haiku-4-5`

## Configuration Options

### Basic Configuration

```typescript
sdk.configureAgent('claude', {
  model: 'sonnet', // Model shortcut or full ID
});
```

### Advanced Configuration

```typescript
sdk.configureAgent('claude', {
  model: 'opus',
  allowedTools: ['Read', 'Write', 'Edit'],
  disallowedTools: ['Bash'],
  permissionMode: 'default',
  maxTurns: 10,
  cwd: process.cwd(),
  verbose: true,
});
```

## Tool Permissions

Claude Code has built-in tools (Bash, Edit, Read, Write, etc.) that execute autonomously. You can control which tools are available:

- **`allowedTools`**: Array of tool names to allow (whitelist)
- **`disallowedTools`**: Array of tool names to disallow (blacklist)
- **`permissionMode`**: How to handle tool permissions
  - `'default'`: Standard permission handling
  - `'acceptEdits'`: Automatically accept file edits
  - `'bypassPermissions'`: Skip permission prompts
  - `'plan'`: Show plan before execution

## MCP Servers

You can configure Model Context Protocol (MCP) servers for extended functionality:

```typescript
sdk.configureAgent('claude', {
  mcpServers: {
    'my-server': {
      command: 'node',
      args: ['server.js'],
    },
  },
});
```

## Authentication

Claude Code uses CLI authentication. After running `claude login`, your Claude Pro or Max subscription is automatically used. No API keys are needed in your code.

## More Information

- [Claude Code Provider Documentation](https://ai-sdk.dev/providers/community-providers/claude-code)
- [Intella SDK Documentation](../../README.md)
- [Claude Code CLI Documentation](https://github.com/anthropics/claude-code)

## Running Examples

Make sure you have TypeScript execution support. You can use:

- `tsx` (recommended): `npm install -g tsx`
- `ts-node`: `npm install -g ts-node`
- Or compile first: `tsc` then `node dist/example.js`

Example:
```bash
npx tsx examples/claude-code/basic-usage.ts
```

