# AG-UI Protocol Integration Reference

**Research Date:** 2026-02-08
**AG-UI Version:** @ag-ui/core v0.0.44

---

## Table of Contents

1. [AG-UI Protocol](#1-ag-ui-protocol)
2. [AG-UI Event Types](#2-ag-ui-event-types)
3. [AG-UI SDK Packages](#3-ag-ui-sdk-packages)
4. [Existing AG-UI Integrations](#4-existing-ag-ui-integrations)
5. [Vercel AI SDK Stream Formats](#5-vercel-ai-sdk-stream-formats)
6. [Convex Agents](#6-convex-agents)
7. [Mastra Stream Format](#7-mastra-stream-format)
8. [Sources](#8-sources)

---

## 1. AG-UI Protocol

### 1.1 Architecture

AG-UI operates on an event-driven protocol with the interface:

```
run(input) -> Observable<BaseEvent>
```

**Communication Flow:**
```
Frontend (CopilotKit) ── POST RunAgentInput ──> Agent Backend
                      <── SSE AG-UI Events ──
```

**Transport Options:**
- Server-Sent Events (SSE)
- WebSockets
- Webhooks

> "Rather than prescribing specific transport methods, AG-UI supports multiple delivery mechanisms including Server-Sent Events, WebSockets, and webhooks"

**Source:** [AG-UI Architecture](https://docs.ag-ui.com/concepts/architecture)

### 1.2 RunAgentInput Schema

```typescript
interface RunAgentInput {
  thread_id: string;           // Conversation thread ID
  run_id: string;              // Current run ID
  parent_run_id?: string;      // Hierarchical run relationships
  state?: any;                 // Agent's operational state
  messages: Message[];         // Conversation history
  tools: Tool[];               // Frontend-defined tools agent may invoke
  context: Context[];          // Supplementary information
  forwarded_props?: any;       // Custom properties passed to agent
}
```

**Source:** [AG-UI Types](https://docs.ag-ui.com/sdk/python/core/types)

### 1.3 Event Encoding (SSE)

```
data: {json-serialized event}\n\n
```

The `EventEncoder` class encodes `BaseEvent` objects:

```typescript
import { EventEncoder } from "@ag-ui/encoder";

const encoder = new EventEncoder();
const encoded = encoder.encode(event);  // "data: {...}\n\n"
```

**Source:** [AG-UI Encoder](https://docs.ag-ui.com/sdk/python/encoder/overview)

### 1.4 Start-Content-End Pattern

AG-UI uses a streaming pattern for incremental content:

1. **Start event** - Initializes stream with unique ID
2. **Content events** - Deliver incremental chunks
3. **End event** - Signals completion

> "This pattern enables real-time display without waiting for complete data"

**Source:** [AG-UI Events](https://docs.ag-ui.com/concepts/events)

---

## 2. AG-UI Event Types

### 2.1 Complete Event Type Enum (26 types)

```typescript
export enum EventType {
  // Text Message Events
  TEXT_MESSAGE_START = "TEXT_MESSAGE_START",
  TEXT_MESSAGE_CONTENT = "TEXT_MESSAGE_CONTENT",
  TEXT_MESSAGE_END = "TEXT_MESSAGE_END",
  TEXT_MESSAGE_CHUNK = "TEXT_MESSAGE_CHUNK",

  // Thinking Events
  THINKING_START = "THINKING_START",
  THINKING_END = "THINKING_END",
  THINKING_TEXT_MESSAGE_START = "THINKING_TEXT_MESSAGE_START",
  THINKING_TEXT_MESSAGE_CONTENT = "THINKING_TEXT_MESSAGE_CONTENT",
  THINKING_TEXT_MESSAGE_END = "THINKING_TEXT_MESSAGE_END",

  // Tool Call Events
  TOOL_CALL_START = "TOOL_CALL_START",
  TOOL_CALL_ARGS = "TOOL_CALL_ARGS",
  TOOL_CALL_END = "TOOL_CALL_END",
  TOOL_CALL_CHUNK = "TOOL_CALL_CHUNK",
  TOOL_CALL_RESULT = "TOOL_CALL_RESULT",

  // State & Activity Events
  STATE_SNAPSHOT = "STATE_SNAPSHOT",
  STATE_DELTA = "STATE_DELTA",
  MESSAGES_SNAPSHOT = "MESSAGES_SNAPSHOT",
  ACTIVITY_SNAPSHOT = "ACTIVITY_SNAPSHOT",
  ACTIVITY_DELTA = "ACTIVITY_DELTA",

  // Run & Step Events
  RUN_STARTED = "RUN_STARTED",
  RUN_FINISHED = "RUN_FINISHED",
  RUN_ERROR = "RUN_ERROR",
  STEP_STARTED = "STEP_STARTED",
  STEP_FINISHED = "STEP_FINISHED",

  // Utility Events
  RAW = "RAW",
  CUSTOM = "CUSTOM",
}
```

**Source:** [AG-UI events.ts](https://raw.githubusercontent.com/ag-ui-protocol/ag-ui/main/sdks/typescript/packages/core/src/events.ts)

### 2.2 Required Fields by Event Type

| Event Type | Required Fields |
|-----------|-----------------|
| `TEXT_MESSAGE_START` | `messageId`, `role` (default: "assistant") |
| `TEXT_MESSAGE_CONTENT` | `messageId`, `delta` (non-empty) |
| `TEXT_MESSAGE_END` | `messageId` |
| `THINKING_START` | (none, optional `title`) |
| `THINKING_TEXT_MESSAGE_CONTENT` | `delta` |
| `TOOL_CALL_START` | `toolCallId`, `toolCallName` |
| `TOOL_CALL_ARGS` | `toolCallId`, `delta` |
| `TOOL_CALL_END` | `toolCallId` |
| `TOOL_CALL_RESULT` | `messageId`, `toolCallId`, `content` |
| `STATE_SNAPSHOT` | `snapshot` |
| `STATE_DELTA` | `delta` (JSON Patch array, RFC 6902) |
| `RUN_STARTED` | `threadId`, `runId` |
| `RUN_FINISHED` | `threadId`, `runId` |
| `RUN_ERROR` | `message` |
| `STEP_STARTED` | `stepName` |
| `STEP_FINISHED` | `stepName` |
| `RAW` | `event` |
| `CUSTOM` | `name`, `value` |

**Source:** [AG-UI events.ts](https://raw.githubusercontent.com/ag-ui-protocol/ag-ui/main/sdks/typescript/packages/core/src/events.ts)

### 2.3 Event Ordering Rules (from Verifier)

1. First event MUST be `RUN_STARTED` (or `RUN_ERROR`)
2. Run MUST end with `RUN_FINISHED` or `RUN_ERROR`
3. All open messages, tool calls, and steps MUST close before `RUN_FINISHED`
4. `TEXT_MESSAGE_CONTENT` requires prior `TEXT_MESSAGE_START`
5. `THINKING_TEXT_MESSAGE_*` events must be inside `THINKING_START`/`THINKING_END`
6. Cannot nest messages/tool calls with same ID

**Source:** [AG-UI verify.ts](https://raw.githubusercontent.com/ag-ui-protocol/ag-ui/main/sdks/typescript/packages/client/src/verify/verify.ts)

---

## 3. AG-UI SDK Packages

### 3.1 @ag-ui/core

Event types, schemas, validators.

```typescript
import { EventType, RunAgentInput, Message, Tool } from "@ag-ui/core";
```

### 3.2 @ag-ui/client

Agent abstractions and HTTP client.

```typescript
import { AbstractAgent, HttpAgent } from "@ag-ui/client";
import { Observable } from "rxjs";
```

#### AbstractAgent Class

> "The base class that all agents extend. Provides the foundation for state management, message history tracking, event stream processing, and tool usage."

**Properties:**
```typescript
abstract class AbstractAgent {
  agentId: string;
  description?: string;
  threadId?: string;
  messages: Message[];
  state: any;
  isRunning: boolean;
  debug: boolean;
}
```

**Required Method (must implement):**
```typescript
abstract run(input: RunAgentInput): Observable<BaseEvent>;
```

**Provided Methods:**
```typescript
// Execution
runAgent(): Promise<{ result, newMessages }>;  // Execute with middleware
connectAgent(): void;                           // Alternative execution path
detachActiveRun(): void;                        // Stop processing stream
abortRun(): void;                               // Cancellation hook

// State Management
addMessage(message): void;
addMessages(messages): void;
setMessages(messages): void;
setState(state): void;
clone(): AbstractAgent;                         // Shallow copy

// Subscription & Middleware
subscribe(listener): void;                      // Register event listeners
use(middleware): void;                          // Chain middleware

// Lifecycle Hooks
onInitialize(): void;
onFinalize(): void;
onError(error): void;
```

**Source:** [AbstractAgent source](https://github.com/ag-ui-protocol/ag-ui/blob/main/sdks/typescript/packages/client/src/agent/agent.ts)

#### HttpAgent Class

Wraps an HTTP endpoint and returns an Observable of events. Used by frontends to connect to AG-UI backends.

### 3.3 @ag-ui/encoder

SSE and Protobuf encoding.

```typescript
import { EventEncoder } from "@ag-ui/encoder";

const encoder = new EventEncoder({ accept: "text/event-stream" });
encoder.encode(event);        // "data: {...}\n\n"
encoder.getContentType();     // "text/event-stream"
```

**Source:** [AG-UI SDK packages](https://github.com/ag-ui-protocol/ag-ui/tree/main/sdks/typescript/packages)

---

## 3.4 Integration Pattern (from CLAUDE.md)

Three steps for building framework integrations:

1. **Implement AbstractAgent interface** - Extend base class, implement `run()`
2. **Translate framework events** - Convert framework-specific events → AG-UI events
3. **Provide dual implementations** - TypeScript client + Python server with examples

**Source:** [AG-UI CLAUDE.md](https://github.com/ag-ui-protocol/ag-ui/blob/main/CLAUDE.md)

### Server Quickstart Pattern

From the official quickstart guide:

1. **Scaffold** - Clone repo, duplicate server-starter template
2. **Integrate** - Register package in dojo config (`menu.ts`, `agents.ts`)
3. **Launch** - Start Python backend + dojo frontend
4. **Implement** - Connect to AI provider, emit AG-UI events
5. **Test** - Verify via dojo interface

> "The fundamental approach involves creating an endpoint and emitting a sequence of events that signal lifecycle stages (startup/shutdown/errors) and content types (text messages, tool invocations)."

**Source:** [AG-UI Quickstart: Server](https://docs.ag-ui.com/quickstart/server)

---

## 4. Existing AG-UI Integrations

### 4.1 VercelAISDKAgent

**Source:** [integrations/vercel-ai-sdk/typescript/src/index.ts](https://github.com/ag-ui-protocol/ag-ui/blob/main/integrations/vercel-ai-sdk/typescript/src/index.ts)

**Architecture:**
- Extends `AbstractAgent`
- Calls `streamText()` from Vercel AI SDK internally
- Uses `toDataStreamResponse().body` with `processDataStream()`

**Stream Consumption Pattern:**

```typescript
class VercelAISDKAgent extends AbstractAgent {
  run(input: RunAgentInput): Observable<BaseEvent> {
    return new Observable((subscriber) => {
      const response = streamText({
        model: this.model,
        messages: convertMessagesToVercelAISDKMessages(input.messages),
        tools: convertToolToVerlAISDKTools(input.tools),
      });

      processDataStream({
        stream: response.toDataStreamResponse().body!,
        onTextPart: (text) => {
          subscriber.next({
            type: EventType.TEXT_MESSAGE_CHUNK,
            messageId,
            delta: text,
          });
        },
        onToolCallPart: (part) => {
          subscriber.next({ type: EventType.TOOL_CALL_START, ... });
          subscriber.next({ type: EventType.TOOL_CALL_ARGS, delta: JSON.stringify(args) });
          subscriber.next({ type: EventType.TOOL_CALL_END, ... });
        },
      });
    });
  }
}
```

**Events Emitted:** `RUN_STARTED`, `TEXT_MESSAGE_CHUNK`, `TOOL_CALL_START/ARGS/END`, `MESSAGES_SNAPSHOT`, `RUN_FINISHED`

**Events NOT Emitted:** `STEP_*`, `THINKING_*`, `STATE_*`, `TOOL_CALL_RESULT`

---

### 4.2 MastraAgent

**Source:** [integrations/mastra/typescript/src/mastra.ts](https://github.com/ag-ui-protocol/ag-ui/blob/main/integrations/mastra/typescript/src/mastra.ts)

**Architecture:**
- Extends `AbstractAgent`
- Supports both local and remote Mastra agents
- Consumes Mastra's payload-wrapped stream format

**Mastra Stream Format (differs from Vercel AI SDK):**

```typescript
// Mastra wraps with payload
{ type: 'text-delta', payload: { text: '...' }, runId: '...', from: '...' }

// vs Vercel AI SDK direct access
{ type: 'text-delta', textDelta: '...' }
```

**Local Agent Stream Processing:**

```typescript
for await (const chunk of response.fullStream) {
  switch (chunk.type) {
    case "text-delta":
      onTextPart?.(chunk.payload.text);  // Note: payload wrapper
      break;
    case "tool-call":
      onToolCallPart?.({
        toolCallId: chunk.payload.toolCallId,
        toolName: chunk.payload.toolName,
        args: chunk.payload.args,
      });
      break;
  }
}
```

**STATE_SNAPSHOT Emission (local agents only):**

```typescript
const workingMemory = await this.agent.getMemory();
if (typeof workingMemory === "string") {
  const snapshot = JSON.parse(workingMemory);
  if (snapshot && !("$schema" in snapshot)) {
    subscriber.next({
      type: EventType.STATE_SNAPSHOT,
      snapshot,
    });
  }
}
```

**Events Emitted:** `RUN_STARTED`, `TEXT_MESSAGE_CHUNK`, `TOOL_CALL_START/ARGS/END`, `TOOL_CALL_RESULT`, `STATE_SNAPSHOT` (local only), `RUN_FINISHED`

**Events NOT Emitted:** `STEP_*`, `THINKING_*`

---

### 4.3 LangGraphAgent

**Sources:**
- [TypeScript: integrations/langgraph/typescript/src/agent.ts](https://github.com/ag-ui-protocol/ag-ui/blob/main/integrations/langgraph/typescript/src/agent.ts)
- [Python: integrations/langgraph/python/ag_ui_langgraph/agent.py](https://github.com/ag-ui-protocol/ag-ui/blob/main/integrations/langgraph/python/ag_ui_langgraph/agent.py)

**Architecture:**
- Extends `AbstractAgent` (TypeScript) / Standalone class (Python)
- Most complete event coverage
- Uses LangGraph SDK's native event format

**LangGraph Event Types:**

```typescript
export enum LangGraphEventTypes {
  OnChainStart = "on_chain_start",
  OnChainStream = "on_chain_stream",
  OnChainEnd = "on_chain_end",
  OnChatModelStart = "on_chat_model_start",
  OnChatModelStream = "on_chat_model_stream",
  OnChatModelEnd = "on_chat_model_end",
  OnToolStart = "on_tool_start",
  OnToolEnd = "on_tool_end",
  OnCustomEvent = "on_custom_event",
  OnInterrupt = "on_interrupt",
}
```

**THINKING_* Event Implementation:**

```typescript
handleThinkingEvent(reasoningData: LangGraphReasoning) {
  if (!this.thinkingProcess) {
    this.dispatchEvent({ type: EventType.THINKING_START });
    this.thinkingProcess = { index: reasoningData.index };
  }

  if (this.thinkingProcess.type !== reasoningData.type) {
    this.dispatchEvent({ type: EventType.THINKING_TEXT_MESSAGE_START });
    this.thinkingProcess.type = reasoningData.type;
  }

  this.dispatchEvent({
    type: EventType.THINKING_TEXT_MESSAGE_CONTENT,
    delta: reasoningData.text,
  });
}
```

**Python Endpoint Wrapper:**

```python
# ag_ui_langgraph/endpoint.py
def add_langgraph_fastapi_endpoint(app: FastAPI, agent: LangGraphAgent, path: str = "/"):
    @app.post(path)
    async def langgraph_agent_endpoint(input_data: RunAgentInput, request: Request):
        accept_header = request.headers.get("accept")
        encoder = EventEncoder(accept=accept_header)

        async def event_generator():
            async for event in agent.run(input_data):
                yield encoder.encode(event)

        return StreamingResponse(
            event_generator(),
            media_type=encoder.get_content_type()
        )
```

**Events Emitted (most complete):**
- Lifecycle: `RUN_STARTED`, `RUN_FINISHED`, `RUN_ERROR`, `STEP_STARTED`, `STEP_FINISHED`
- Text: `TEXT_MESSAGE_START`, `TEXT_MESSAGE_CONTENT`, `TEXT_MESSAGE_END`
- Tool: `TOOL_CALL_START`, `TOOL_CALL_ARGS`, `TOOL_CALL_END`, `TOOL_CALL_RESULT`
- Thinking: `THINKING_START`, `THINKING_END`, `THINKING_TEXT_MESSAGE_START/CONTENT/END`
- State: `STATE_SNAPSHOT`, `MESSAGES_SNAPSHOT`
- Utility: `RAW`, `CUSTOM`

**Note:** `STATE_DELTA` is declared but not emitted in implementation.

---

### 4.4 Integration Pattern Summary

| Integration | Stream Source | Events Coverage |
|-------------|--------------|-----------------|
| VercelAISDK | `processDataStream()` on `toDataStreamResponse()` | Basic (no THINKING, STATE, STEP) |
| Mastra | Mastra's payload-wrapped `fullStream` | + STATE_SNAPSHOT, TOOL_CALL_RESULT |
| LangGraph | LangGraph SDK events | Most complete (all THINKING_*) |

---

## 5. Vercel AI SDK Stream Formats

### 5.1 streamText() Return Type

```typescript
interface StreamTextResult<TOOLS> {
  textStream: AsyncIterableStream<string>;
  fullStream: AsyncIterable<TextStreamPart<TOOLS>> & ReadableStream<TextStreamPart<TOOLS>>;
  text: Promise<string>;
  usage: Promise<LanguageModelUsage>;
  totalUsage: Promise<LanguageModelUsage>;
  finishReason: Promise<'stop'|'length'|'content-filter'|'tool-calls'|'error'|'other'>;
  toolCalls: Promise<TypedToolCall<TOOLS>[]>;
  toolResults: Promise<TypedToolResult<TOOLS>[]>;
  response: Promise<LanguageModelResponseMetadata>;
  steps: Promise<Array<StepResult>>;
}
```

**Source:** [Vercel AI SDK streamText](https://ai-sdk.dev/docs/reference/ai-sdk-core/stream-text)

### 5.2 TextStreamPart Types (fullStream)

The `fullStream` yields typed parts. Based on v5 migration guide and actual usage:

| Type | Structure |
|------|-----------|
| `text-delta` | `{type: 'text-delta', textDelta: string}` |
| `text-start` | `{type: 'text-start'}` |
| `text-end` | `{type: 'text-end'}` |
| `reasoning-start` | `{type: 'reasoning-start'}` |
| `reasoning-delta` | `{type: 'reasoning-delta', textDelta: string}` |
| `reasoning-end` | `{type: 'reasoning-end'}` |
| `tool-call` | `{type: 'tool-call', toolCallId, toolName, input}` |
| `tool-input-start` | `{type: 'tool-input-start', toolCallId, toolName}` |
| `tool-input-delta` | `{type: 'tool-input-delta', toolCallId, delta}` |
| `tool-input-end` | `{type: 'tool-input-end', toolCallId}` |
| `tool-result` | `{type: 'tool-result', toolCallId, toolName, result}` |
| `tool-error` | `{type: 'tool-error', toolCallId, error}` |
| `source` | `{type: 'source', sourceType, id, url, title?}` |
| `file` | `{type: 'file', file: GeneratedFile}` |
| `start` | `{type: 'start'}` |
| `start-step` | `{type: 'start-step', stepNumber}` |
| `finish-step` | `{type: 'finish-step', stepNumber, finishReason}` |
| `finish` | `{type: 'finish', finishReason, totalUsage}` |
| `error` | `{type: 'error', error}` |

**Source:** [Vercel AI SDK v5 Migration Guide](https://github.com/vercel/ai/blob/main/content/docs/08-migration-guides/26-migration-guide-5-0.mdx)

**Note:** The VercelAISDKAgent uses `processDataStream()` which provides callbacks like `onTextPart`, `onToolCallPart`. Convex Agents return `fullStream` directly which is iterated with the types above.

### 5.3 fullStream vs toDataStreamResponse()

| Aspect | fullStream | toDataStreamResponse() |
|--------|-----------|------------------------|
| Format | Typed objects (same types) | Serialized for HTTP transport |
| Access | Direct async iteration | Callback via `processDataStream()` |
| Use case | Server-side processing | HTTP transport to clients |

**toUIMessageStreamResponse() (replaces deprecated toDataStreamResponse for useChat):**

```typescript
toUIMessageStreamResponse(options?: {
  sendReasoningParts?: boolean;  // default: false
  sendSources?: boolean;         // default: false
  sendFinish?: boolean;          // default: true
  sendStart?: boolean;           // default: true
  onError?: (error: unknown) => string;
}): Response
```

**Source:** [Vercel AI SDK Stream Protocol](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol)

---

## 6. Convex Agents

### 6.1 Relationship to Vercel AI SDK

Convex Agents wrap Vercel AI SDK's `streamText`:

```typescript
// src/client/streamText.ts
import { streamText as streamTextAi } from "ai";

const result = streamTextAi({
  ...args,
  abortSignal: streamer?.abortController.signal ?? args.abortSignal,
  experimental_transform: mergeTransforms(
    options?.saveStreamDeltas,
    streamTextArgs.experimental_transform,
  ),
  onStepFinish: async (step) => {
    steps.push(step);
    await call.save({ step }, createPendingMessage);
    return args.onStepFinish?.(step);
  },
}) as StreamTextResult<TOOLS, PARTIAL_OUTPUT>;
```

**Source:** [Convex Agent streamText.ts](https://github.com/get-convex/agent/blob/main/src/client/streamText.ts)

### 6.2 Return Type

```typescript
Promise<StreamTextResult<TOOLS, PARTIAL_OUTPUT> & GenerationOutputMetadata>
```

Where `GenerationOutputMetadata` adds:
- `promptMessageId` - ID of initial prompt message
- `order` - Sequential order in thread
- `savedMessages` - Messages persisted to database
- `messageId` - Reference to message ID

### 6.3 Stream Behavior (NOT Unchanged Passthrough)

Convex applies modifications to the stream:

1. **Transform merging** - Custom transforms merged via `experimental_transform`
2. **Abort signal override** - Replaced with DeltaStreamer's signal
3. **Conditional wrapping** - Stream wrapped for persistence if `saveStreamDeltas` enabled:

```typescript
const stream = streamer?.consumeStream(
  result.toUIMessageStream<AIUIMessage<TOOLS>>(),
);

if (options?.saveStreamDeltas === true) {
  await stream;
  await result.consumeStream();
}
```

**Source:** [Convex Agent streamText.ts](https://github.com/get-convex/agent/blob/main/src/client/streamText.ts)

### 6.4 HTTP Actions

```typescript
import { httpActionGeneric } from "convex/server";

http.route({
  path: "/agent",
  method: "POST",
  handler: httpActionGeneric(async (ctx, request) => {
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  })
});
```

**Source:** [Convex HTTP Actions](https://docs.convex.dev/functions/http-actions)

---

## 7. Mastra Stream Format

### 7.1 Native Chunk Structure

Mastra wraps stream events with metadata:

```typescript
{
  type: string;                    // Event type
  runId: string;                   // Unique run identifier
  from: string;                    // "AGENT", "WORKFLOW", "NETWORK"
  payload: Record<string, any>;    // Type-specific data
  metadata?: Record<string, any>;  // Optional metadata
}
```

**Source:** [Mastra Streaming Events](https://mastra.ai/docs/streaming/events)

### 7.2 Chunk Type Examples

**Text Delta:**
```typescript
// Mastra format
{ type: "text-delta", payload: { text: "Hello" }, runId: "...", from: "AGENT" }

// Vercel AI SDK format
{ type: "text-delta", textDelta: "Hello" }
```

**Tool Call:**
```typescript
// Mastra format
{ type: "tool-call", payload: { toolName: "search", toolCallId: "...", args: {...} } }

// Vercel AI SDK format (uses 'input', our implementation expects 'args')
{ type: "tool-call", toolName: "search", toolCallId: "...", input: {...} }
```

### 7.3 Format Selection

Mastra supports both native and AI SDK v5 format:

```typescript
// Native Mastra format (default)
const stream = await agent.stream(input);
chunk.payload.text  // Access text

// AI SDK v5 format
const stream = await agent.stream(input, { format: "aisdk" });
chunk.text  // Direct access
```

**Source:** [Mastra AI SDK v5 Integration](https://mastra.ai/examples/agents/ai-sdk-v5-integration)

### 7.4 Mastra vs Vercel AI SDK vs Convex

| Aspect | Vercel AI SDK | Convex Agents | Mastra |
|--------|--------------|---------------|--------|
| Text field | `textDelta` | `textDelta` (same) | `payload.text` |
| Tool args field | `input` | `args` | `payload.args` |
| Wrapper | None | Metadata added to result | Full payload wrapper |
| Stream modification | N/A (source) | Transforms added | Stream transformed |

---

## 8. Sources

### AG-UI Protocol

| Resource | URL |
|----------|-----|
| GitHub | https://github.com/ag-ui-protocol/ag-ui |
| Documentation | https://docs.ag-ui.com |
| Architecture | https://docs.ag-ui.com/concepts/architecture |
| Events | https://docs.ag-ui.com/concepts/events |
| Agents Concept | https://docs.ag-ui.com/concepts/agents |
| Types | https://docs.ag-ui.com/sdk/python/core/types |
| Encoder | https://docs.ag-ui.com/sdk/python/encoder/overview |
| Server Quickstart | https://docs.ag-ui.com/quickstart/server |
| CLAUDE.md (integration guide) | https://github.com/ag-ui-protocol/ag-ui/blob/main/CLAUDE.md |

### AG-UI Source Files

| File | URL |
|------|-----|
| AbstractAgent (agent.ts) | https://github.com/ag-ui-protocol/ag-ui/blob/main/sdks/typescript/packages/client/src/agent/agent.ts |
| events.ts | https://raw.githubusercontent.com/ag-ui-protocol/ag-ui/main/sdks/typescript/packages/core/src/events.ts |
| verify.ts | https://raw.githubusercontent.com/ag-ui-protocol/ag-ui/main/sdks/typescript/packages/client/src/verify/verify.ts |
| VercelAISDKAgent | https://github.com/ag-ui-protocol/ag-ui/blob/main/integrations/vercel-ai-sdk/typescript/src/index.ts |
| MastraAgent | https://github.com/ag-ui-protocol/ag-ui/blob/main/integrations/mastra/typescript/src/mastra.ts |
| LangGraphAgent (TS) | https://github.com/ag-ui-protocol/ag-ui/blob/main/integrations/langgraph/typescript/src/agent.ts |
| LangGraphAgent (Python) | https://github.com/ag-ui-protocol/ag-ui/blob/main/integrations/langgraph/python/ag_ui_langgraph/agent.py |
| Python Endpoint | https://github.com/ag-ui-protocol/ag-ui/blob/main/integrations/langgraph/python/ag_ui_langgraph/endpoint.py |

### Vercel AI SDK

| Resource | URL |
|----------|-----|
| Documentation | https://ai-sdk.dev |
| streamText Reference | https://ai-sdk.dev/docs/reference/ai-sdk-core/stream-text |
| Stream Protocol | https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol |
| v5 Migration Guide | https://github.com/vercel/ai/blob/main/content/docs/08-migration-guides/26-migration-guide-5-0.mdx |

### Convex

| Resource | URL |
|----------|-----|
| Agent GitHub | https://github.com/get-convex/agent |
| streamText.ts | https://github.com/get-convex/agent/blob/main/src/client/streamText.ts |
| HTTP Actions | https://docs.convex.dev/functions/http-actions |

### Mastra

| Resource | URL |
|----------|-----|
| GitHub | https://github.com/mastra-ai/mastra |
| Streaming Events | https://mastra.ai/docs/streaming/events |
| Streaming Overview | https://mastra.ai/docs/streaming/overview |
| AI SDK v5 Integration | https://mastra.ai/examples/agents/ai-sdk-v5-integration |
| ChunkType Reference | https://mastra.ai/reference/streaming/ChunkType |
