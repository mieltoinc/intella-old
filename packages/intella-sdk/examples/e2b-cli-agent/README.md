# E2B CLI Agent Execution Example

This example demonstrates the complete flow of using the Intella CLI within an E2B sandbox to execute agent commands and receive streaming responses.

## Overview

The example shows how to:
1. Create a sandbox using the updated E2B template (with intella-cli pre-installed)
2. Start intella-cli in the sandbox to listen for commands via Redis
3. Publish an agent command to the Redis stream
4. Receive and display streaming agent responses in real-time

## Prerequisites

1. **Build the template**:
   ```bash
   pnpm run template:build:dev
   ```

2. **Environment variables**:
   - `E2B_API_KEY` - Your E2B API key
   - `REDIS_URL` - Redis connection URL (default: `redis://localhost:6379`)
   - `ANTHROPIC_API_KEY` - Your Anthropic API key for Claude agent
   - `E2B_TEMPLATE_ALIAS` - Template alias (default: `intella-sdk-dev`)

3. **Redis server** must be running and accessible

## Architecture

```
Example Script
  ↓
1. Create sandbox (with intella-cli installed)
  ↓
2. Start intella-cli in sandbox (listens to Redis)
  ↓
3. Publish agent command to Redis stream
  ↓
4. CLI receives command, executes agent via SDK
  ↓
5. CLI streams response chunks to Redis
  ↓
6. Example reads and displays chunks
```

## Usage

```bash
# From packages/intella-sdk directory
pnpm run example:e2b-cli-agent
```

Or directly:

```bash
tsx examples/e2b-cli-agent/agent-execution.ts
```

## How It Works

### 1. Sandbox Creation

The sandbox is created with the updated template that includes:
- `@intella/sdk` globally installed
- `@intella/cli` globally installed
- Environment variables passed at runtime (Redis URL, API keys)

### 2. CLI Startup

The intella-cli is started in daemon mode inside the sandbox:
```bash
intella-cli start --daemon
```

The CLI automatically:
- Reads `REDIS_URL` from environment
- Listens to `sandbox:${sandboxId}:commands` stream
- Processes commands and publishes results to `sandbox:${sandboxId}:results`

### 3. Command Publishing

Commands are published to Redis with the following structure:
```typescript
{
  id: 'cmd-123',
  type: 'agent',
  prompt: 'Your prompt here',
  agentType: 'claude',
  timestamp: Date.now()
}
```

### 4. Stream Reading

The example subscribes to the results stream and filters messages by `commandId` to:
- Display streaming chunks as they arrive
- Handle errors
- Receive final completion message

## Multi-Session Support

The CLI supports multiple concurrent sessions. Each session:
- Has its own `SessionHandler` instance
- Listens to commands for its specific `sandboxId`
- Processes commands independently
- Publishes results with `commandId` for correlation

You can extend this example to demonstrate multiple concurrent sessions by:
1. Creating multiple sandboxes
2. Publishing commands to different sandbox IDs
3. Reading results from multiple streams concurrently

## Troubleshooting

### Template Not Found
- Make sure you've built the template: `pnpm run template:build:dev`
- Check that `E2B_API_KEY` is set correctly
- Verify the template alias matches what you're using

### CLI Not Starting
- Check that Redis is accessible from the sandbox
- Verify `REDIS_URL` is passed correctly when creating the sandbox
- Check sandbox logs for CLI startup errors

### No Responses Received
- Verify Redis connection is working
- Check that the CLI is running: `intella-cli status`
- Ensure commands are being published to the correct stream key
- Check that `commandId` matches when reading results

### Agent API Errors
- Verify `ANTHROPIC_API_KEY` is set correctly
- Check that the API key has sufficient credits
- Review agent execution logs in the sandbox

## Next Steps

- Extend to support multiple concurrent sessions
- Add error handling and retry logic
- Implement command queuing
- Add support for other agent types (Codex, OpenCode)
- Integrate with your application's Redis infrastructure
