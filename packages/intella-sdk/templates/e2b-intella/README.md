# E2B Template for Intella SDK

This E2B sandbox template is pre-configured for running Intella SDK agents with proper environment variables and dependencies. It provides a ready-to-use sandbox environment that can be spawned instantly for users.

## Overview

The template creates a sandbox environment with:
- Pre-configured environment variables for Intella SDK
- Support for running AI agents (Claude, Codex, OpenCode, etc.)
- Python and Node.js runtime environments
- Ready for code execution and agent orchestration

## Prerequisites

- E2B API key ([Get one here](https://e2b.dev/docs/getting-started/api-key))
- Node.js and pnpm installed
- Agent API keys (e.g., `ANTHROPIC_API_KEY` for Claude)

## Setup

1. **Install dependencies** (from `packages/intella-sdk` directory):
   ```bash
   pnpm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   # Edit .env and add your E2B_API_KEY
   ```

3. **Build the template**:
   ```bash
   # Development build
   pnpm run template:build:dev
   
   # Production build
   pnpm run template:build:prod
   ```

## Template Aliases

After building, you can use these template aliases:

- **Development**: `intella-sdk-dev` - Built with `build.dev.ts`
- **Production**: `intella-sdk` - Built with `build.prod.ts`

## Usage with Intella SDK

### Basic Usage

```typescript
import { IntellaSDK } from '@intella/sdk';

const sdk = new IntellaSDK();

// Initialize sandbox using the template
await sdk.initializeSandbox('e2b', {
  templateId: 'intella-sdk-dev', // or 'intella-sdk' for production
  env: {
    // User-specific environment variables
    ANTHROPIC_API_KEY: 'your-api-key',
    USER_ID: 'user-123',
    SESSION_ID: 'session-456',
  },
});

// Configure and run agent
sdk.selectAgent('claude', { model: 'sonnet' });

// Execute task
const response = await sdk.executeTask({
  prompt: 'Write a Python function to calculate factorial',
});

// Cleanup
await sdk.closeSandbox();
```

### Streaming with Chunk Publishing

See the complete example in `examples/e2b-template/use-template.ts`:

```typescript
// Stream agent responses and publish chunks
for await (const chunk of sdk.streamTask({
  prompt: 'Your task here',
})) {
  // Publish chunk to your stream (Redis, WebSocket, etc.)
  await publishChunk(sessionId, {
    text: chunk.text,
    isDone: chunk.isDone,
    agentType: chunk.agentType,
  });
}
```

## Environment Variables

### Template-Level Variables

These are set during template build and available in all spawned sandboxes:

- `INTELLA_SDK_ENABLED=true` - Enables Intella SDK features
- `NODE_ENV=production` - Node.js environment
- `PYTHONUNBUFFERED=1` - Python unbuffered output

### Runtime Variables

Pass these when creating sandboxes (user-specific):

- `ANTHROPIC_API_KEY` - For Claude agent
- `OPENAI_API_KEY` - For OpenAI/Codex agent
- `REDIS_URL` - For stream publishing (optional)
- `USER_ID` - User identifier
- `SESSION_ID` - Session identifier

Example:

```typescript
await sdk.initializeSandbox('e2b', {
  templateId: 'intella-sdk-dev',
  env: {
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    USER_ID: userId,
    SESSION_ID: sessionId,
  },
});
```

## Integration with Stream Publishing

The template is designed to work with stream publishing patterns. Here's how to integrate:

### Using Redis Streams

```typescript
import { publishChunk } from '@/integrations/redis/client';

for await (const chunk of sdk.streamTask(taskRequest)) {
  await publishChunk(sessionId, {
    chunkId: generateId(),
    chunk: chunk.text,
    segmentId: segmentId,
    isDone: chunk.isDone,
    type: 'text-delta',
    senderType: 'assistant',
    timestamp: Date.now(),
  });
}
```

### Using WebSockets

```typescript
for await (const chunk of sdk.streamTask(taskRequest)) {
  websocket.send(JSON.stringify({
    type: 'chunk',
    text: chunk.text,
    isDone: chunk.isDone,
  }));
}
```

## Building Templates

### Development Build

```bash
pnpm run template:build:dev
```

Creates template with alias `intella-sdk-dev`.

### Production Build

```bash
pnpm run template:build:prod
```

Creates template with alias `intella-sdk`.

### Custom Build

You can modify `build.dev.ts` or `build.prod.ts` to customize:
- CPU count
- Memory allocation
- Build logging
- Template alias

## Template Structure

```
templates/e2b-intella/
├── template.ts          # Template definition
├── build.dev.ts         # Development build script
├── build.prod.ts        # Production build script
├── .env.example         # Environment variables template
└── README.md            # This file
```

## Troubleshooting

### Template Not Found

If you get an error about template not found:
1. Make sure you've built the template: `pnpm run template:build:dev`
2. Check that `E2B_API_KEY` is set correctly
3. Verify the template alias matches what you're using

### Environment Variables Not Available

- Template-level vars are set during build
- Runtime vars must be passed via `SandboxConfig.env`
- Check that you're passing env vars when creating sandboxes

### Agent API Keys

- API keys should be passed at runtime (not in template)
- This allows user-specific keys and better security
- Set them in `SandboxConfig.env` when initializing sandbox

## Examples

See `examples/e2b-template/use-template.ts` for a complete working example.

Run the example:

```bash
pnpm run example:e2b-template
```

## Support

For issues or questions:
- E2B Documentation: https://e2b.dev/docs
- Intella SDK: Check the main SDK README
