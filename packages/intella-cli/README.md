# Intella CLI

Intella's official CLI tool, packaged by Bun. This CLI serves as a local remote sandbox that can run on a local computer and communicate bidirectionally with the Intella server via Redis Streams.

## Features

- **Local Code Execution**: Execute commands and run code (JavaScript, TypeScript, Python, Shell) locally
- **Secure File Management**: Read, write, list, and delete files within a confined `.intella` directory
- **Redis Stream Communication**: Bidirectional communication with the server using Redis Streams
- **Multi-Session Support**: Handle multiple concurrent sessions simultaneously
- **Daemon Mode**: Run in the background as a daemon or in verbose foreground mode
- **Security**: All file operations are restricted to the `.intella` directory - cannot delete files outside of it

## Installation

```bash
# Install dependencies
bun install

# Build the CLI
bun run build
```

## Configuration

Configuration is stored in `~/.intella/config.json` or `.intella/config.json` (local takes precedence).

### Configuration Options

- `redisUrl`: Redis connection URL (default: `redis://localhost:6379`)
- `serverUrl`: Intella server URL (optional, for authentication)
- `authToken`: JWT token for authentication (optional)
- `sandboxDir`: Path to `.intella` directory (default: `./.intella`)
- `logLevel`: Logging level - `verbose`, `quiet`, or `error` (default: `error`)

### Setting Configuration

```bash
# Set Redis URL
intella-cli config redis-url redis://localhost:6379

# Set auth token
intella-cli config auth-token <your-token>

# Set log level
intella-cli config log-level verbose
```

## Usage

### Start CLI

```bash
# Start in foreground mode
intella-cli start

# Start as daemon
intella-cli start --daemon

# Start with verbose logging
intella-cli start --verbose
```

### Stop Daemon

```bash
intella-cli stop
```

### Check Status

```bash
intella-cli status
```

### Register with Server

```bash
intella-cli register <jwt-token>
```

### View Configuration

```bash
# View all configuration
intella-cli config

# Set a configuration value
intella-cli config <key> <value>
```

## Architecture

The CLI is organized into two main layers:

1. **Sandbox Layer** (`src/sandbox/`): Core sandbox functionality
   - Handles local execution (commands, code)
   - Manages files within `.intella` directory
   - Enforces security boundaries
   - Exported via `Sandbox` class interface

2. **Daemon/Communication Layer** (`src/`): Runtime and communication
   - Redis Stream communication (receive commands, send results)
   - Multi-session management
   - Daemon process management
   - CLI interface
   - Uses Sandbox instances to execute operations

## Communication Protocol

### Stream Keys

- Commands: `sandbox:${sandboxId}:commands` (server → CLI)
- Results: `sandbox:${sandboxId}:results` (CLI → server)
- Heartbeat: `sandbox:${sandboxId}:heartbeat` (optional)

### Command Message Format

```typescript
interface CommandMessage {
  id: string;                    // Unique command ID
  type: 'execute' | 'read' | 'write' | 'list' | 'delete' | 'run_code' | 'file_exists';
  command?: string;              // For execute type
  code?: string;                 // For run_code type
  language?: string;             // For run_code type
  path?: string;                 // For file operations
  content?: string;              // For write operations
  options?: {
    cwd?: string;
    env?: Record<string, string>;
    timeout?: number;
  };
  timestamp: number;
}
```

### Result Message Format

```typescript
interface ResultMessage {
  commandId: string;
  type: 'success' | 'error';
  result?: CommandResult | CodeExecutionResult | FileResult;
  error?: string;
  timestamp: number;
}
```

## Security

- All file operations are strictly validated to stay within the `.intella` directory
- Directory traversal attacks (`../`) are prevented
- Deletion of files outside the sandbox is blocked
- Commands run with restricted environment
- The CLI does not make outbound network calls (except Redis)

## Development

```bash
# Watch mode
bun run dev

# Build
bun run build

# Clean
bun run clean
```

## License

ISC
