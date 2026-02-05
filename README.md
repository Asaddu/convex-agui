# @asaddu/convex-agui

AG-UI protocol integration for Convex Agents. Enables Convex Agents to communicate with AG-UI compatible frontends like [CopilotKit](https://copilotkit.ai).

## What is AG-UI?

[AG-UI](https://github.com/ag-ui-protocol/ag-ui) is an open protocol for connecting AI agents to frontend applications. It defines a standard set of events streamed over SSE (Server-Sent Events), enabling real-time, bidirectional communication between agents and UIs.

## Installation

```sh
npm install @asaddu/convex-agui @ag-ui/core
```

### Convex Component Setup

Create or update your `convex/convex.config.ts` to install the component:

```ts
// convex/convex.config.ts
import { defineApp } from "convex/server";
import agui from "@asaddu/convex-agui/convex.config.js";

const app = defineApp();
app.use(agui);

export default app;
```

## Usage

Register the AG-UI HTTP endpoint in your `convex/http.ts`:

```ts
// convex/http.ts
import { httpRouter } from "convex/server";
import { AGUIHandler } from "@asaddu/convex-agui";

const http = httpRouter();
const agui = new AGUIHandler();

agui.registerRoutes(http, {
  agentExecutor: async (ctx, options) => {
    // Call your Convex Agent and return its Vercel AI SDK fullStream
    const result = await myAgent.streamText(
      ctx,
      { threadId: options.threadId },
      { prompt: options.messages[options.messages.length - 1]?.content }
    );
    return result.fullStream;
  },
});

export default http;
```

The `AGUIHandler` translates Vercel AI SDK stream parts into AG-UI protocol events, handling:

- Text message streaming (`TEXT_MESSAGE_START`, `TEXT_MESSAGE_CONTENT`, `TEXT_MESSAGE_END`)
- Tool calls (`TOOL_CALL_START`, `TOOL_CALL_ARGS`, `TOOL_CALL_END`)
- Tool results (`TOOL_CALL_RESULT`)
- Run lifecycle (`RUN_STARTED`, `RUN_FINISHED`, `RUN_ERROR`)
- Step tracking (`STEP_STARTED`, `STEP_FINISHED`)
- Extended thinking/reasoning (as custom events)

### Configuration

```ts
const agui = new AGUIHandler({
  pathPrefix: "/agui", // default, the SSE endpoint will be at /agui/agent
});
```

### Helper Functions

```ts
import {
  convertAGUIMessagesToPrompt,
  convertAGUIMessagesToCoreMessages,
} from "@asaddu/convex-agui";

// Extract the last user message as a prompt string
const prompt = convertAGUIMessagesToPrompt(options.messages);

// Convert AG-UI messages to Vercel AI SDK CoreMessage format
const coreMessages = convertAGUIMessagesToCoreMessages(options.messages);
```

### AgentExecutorOptions

The `agentExecutor` callback receives these options:

| Field | Type | Description |
|-------|------|-------------|
| `threadId` | `string` | AG-UI thread ID |
| `runId` | `string` | AG-UI run ID |
| `messages` | `AGUIMessage[]` | Messages from the AG-UI client |
| `tools` | `AGUITool[]` | Frontend tools available from the client |
| `state` | `unknown` | Shared state from the client |
| `context` | `unknown[]` | Additional context |
| `forwardedProps` | `Record<string, unknown>` | Forwarded properties (model, temperature, etc.) |

## How It Works

1. An AG-UI client (like CopilotKit) sends a POST request to `/agui/agent` with a `RunAgentInput` payload
2. The `AGUIHandler` parses the input and calls your `agentExecutor`
3. Your executor runs a Convex Agent and returns its `fullStream` (Vercel AI SDK)
4. The handler translates each stream part into AG-UI protocol events
5. Events are streamed back to the client as SSE

## Development

```sh
npm i
npm run dev
```

See [`example/convex/http.ts`](./example/convex/http.ts) for a complete example.

## License

MIT
