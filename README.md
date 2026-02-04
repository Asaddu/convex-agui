# @asaddu/convex-agui

AG-UI protocol integration for Convex Agents.

This package enables Convex Agents to communicate with AG-UI compatible frontends like [CopilotKit](https://copilotkit.ai).

## Status

🚧 **Work in Progress** - This package is under active development.

## Architecture

```
Frontend (CopilotKit/AG-UI client)
    ↓ AG-UI RunAgentInput (POST)
Your app's convex/http.ts (mounts AGUIHandler)
    ↓ agentExecutor callback
Convex Agent (@convex-dev/agent)
    ↓ Vercel AI SDK fullStream
Translate stream parts → AG-UI events
    ↓
SSE Response with AG-UI events
```

## Installation

```bash
npm install @asaddu/convex-agui
```

## Usage

### 1. Create your Convex Agent

```typescript
// convex/agents.ts
import { Agent } from "@convex-dev/agent";
import { openai } from "@ai-sdk/openai";
import { components } from "./_generated/api";

export const myAgent = new Agent(components.agent, {
  name: "MyAgent",
  languageModel: openai("gpt-4o"),
  instructions: "You are a helpful assistant.",
});
```

### 2. Mount the AG-UI endpoint

In your `convex/http.ts`:

```typescript
import { httpRouter } from "convex/server";
import { AGUIHandler, convertAGUIMessagesToPrompt } from "@asaddu/convex-agui";
import { myAgent } from "./agents";

const http = httpRouter();

const agui = new AGUIHandler();

agui.registerRoutes(http, {
  agentExecutor: async (ctx, options) => {
    // Convert AG-UI messages to prompt
    const prompt = convertAGUIMessagesToPrompt(options.messages);

    // Call your Convex Agent
    const result = await myAgent.streamText(
      ctx,
      { threadId: options.threadId },
      { prompt }
    );

    // Return the fullStream for translation to AG-UI events
    return result.fullStream;
  },
});

export default http;
```

### 3. Configure your frontend

Point your AG-UI client (e.g., CopilotKit) to:
```
https://YOUR_CONVEX_DEPLOYMENT.convex.site/agui/agent
```

## Configuration

```typescript
const agui = new AGUIHandler({
  pathPrefix: "/custom-path", // default: "/agui"
});
```

## AG-UI Events Supported

| Vercel AI SDK Stream Part | AG-UI Event |
|---------------------------|-------------|
| `start` | (internal) |
| `text-start` | `TEXT_MESSAGE_START` |
| `text-delta` | `TEXT_MESSAGE_CONTENT` |
| `text-end` | `TEXT_MESSAGE_END` |
| `tool-call` | `TOOL_CALL_START` + `TOOL_CALL_ARGS` + `TOOL_CALL_END` |
| `tool-input-start` | `TOOL_CALL_START` |
| `tool-input-delta` | `TOOL_CALL_ARGS` |
| `tool-input-end` | `TOOL_CALL_END` |
| `tool-result` | `TOOL_CALL_RESULT` |
| `tool-error` | `CUSTOM` (name: "tool-error") |
| `start-step` | `STEP_STARTED` |
| `finish-step` | `STEP_FINISHED` |
| `finish` | (closes open messages) |
| `error` | `RUN_ERROR` |
| `reasoning-*` | `CUSTOM` (name: "reasoning-*") |
| Other | `RAW` |

## Helper Functions

### `convertAGUIMessagesToPrompt(messages)`

Extracts the last user message content as a string prompt:

```typescript
const prompt = convertAGUIMessagesToPrompt(options.messages);
```

### `convertAGUIMessagesToCoreMessages(messages)`

Converts AG-UI messages to Vercel AI SDK CoreMessage format:

```typescript
const coreMessages = convertAGUIMessagesToCoreMessages(options.messages);
```

## Development

```bash
npm install
npm run dev      # Watch mode
npm run build    # Build
npm run typecheck # Type check
```

## License

MIT
