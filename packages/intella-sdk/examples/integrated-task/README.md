# Integrated Task Example

This example demonstrates how to use **Agent**, **FileSystem**, and **Sandbox** together to carry out a complete task.

## Overview

The example shows a complete workflow:

1. **Agent** generates Python code to calculate Fibonacci numbers
2. **FileSystem** stores the generated code and results
3. **Sandbox** executes the code in an isolated environment
4. Results are read back and analyzed by the **Agent**

## Prerequisites

- Node.js 18+ or Bun
- Environment variables:
  - `E2B_API_KEY` - For E2B sandbox (or use Daytona)
  - `ANTHROPIC_API_KEY` - For Claude agent (or use another agent)

## Running the Example

```bash
# Install dependencies (if not already installed)
cd packages/intella-sdk
bun install

# Run the example
bun run examples/integrated-task/integrated-usage.ts
```

Or with Node.js:

```bash
npx tsx examples/integrated-task/integrated-usage.ts
```

## What It Does

1. **Initializes Filesystem** - Sets up a memory-based filesystem for storing code and results
2. **Initializes Sandbox** - Creates an E2B sandbox environment for code execution
3. **Configures Agent** - Sets up Claude Sonnet to generate code
4. **Generates Code** - Agent creates a Python script for Fibonacci calculation
5. **Saves Code** - Code is stored in the filesystem
6. **Executes in Sandbox** - The script runs in the isolated sandbox environment
7. **Reads Results** - Results are retrieved from the sandbox
8. **Persists Data** - Results are saved back to filesystem
9. **Analyzes Results** - Agent analyzes the generated Fibonacci sequence
10. **Tracks Metadata** - Tool calls are recorded for audit/debugging

## Customization

You can modify this example to:

- Use different agents (intella-lite, codex, opencode)
- Use different sandbox providers (daytona instead of e2b)
- Use persistent filesystem (agentfs instead of memory)
- Change the task to generate different types of code
- Add more complex workflows with multiple agent interactions

## Key Concepts

- **Agent**: Generates code, analyzes results, provides AI capabilities
- **FileSystem**: Persistent storage for code, data, and metadata
- **Sandbox**: Isolated execution environment for running code safely

Together, these three components enable powerful AI-driven development workflows.

