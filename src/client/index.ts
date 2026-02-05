import { httpActionGeneric } from "convex/server";
import type { HttpRouter } from "convex/server";
import {
  EventType,
  type RunAgentInput,
  type Message as AGUIMessage,
  type Tool as AGUITool,
} from "@ag-ui/core";

// Re-export types that consumers might need
export type { RunAgentInput } from "@ag-ui/core";

/**
 * Configuration for AGUIHandler
 */
export interface AGUIHandlerConfig {
  /** Path prefix for the AG-UI endpoint (default: "/agui") */
  pathPrefix?: string;
}

/**
 * Options passed to the agent executor function
 */
export interface AgentExecutorOptions {
  /** The AG-UI thread ID */
  threadId: string;
  /** The AG-UI run ID */
  runId: string;
  /** Messages from the AG-UI client */
  messages: AGUIMessage[];
  /** Tools available from the AG-UI client (frontend tools) */
  tools: AGUITool[];
  /** Shared state from the AG-UI client */
  state: unknown;
  /** Additional context */
  context: unknown[];
  /** Forwarded properties (model, temperature, etc.) */
  forwardedProps: Record<string, unknown>;
}

/**
 * Stream part types from Vercel AI SDK that we need to translate
 */
type StreamPart =
  | { type: "text-delta"; textDelta: string }
  | { type: "text-start" }
  | { type: "text-end" }
  | { type: "tool-call"; toolCallId: string; toolName: string; args: unknown }
  | { type: "tool-input-start"; toolCallId: string; toolName: string }
  | { type: "tool-input-delta"; toolCallId: string; argsTextDelta: string }
  | { type: "tool-input-end"; toolCallId: string }
  | { type: "tool-result"; toolCallId: string; toolName: string; result: unknown }
  | { type: "tool-error"; toolCallId: string; error: unknown }
  | { type: "start" }
  | { type: "start-step"; stepNumber: number }
  | { type: "finish-step"; stepNumber: number }
  | { type: "finish"; finishReason: string }
  | { type: "error"; error: unknown }
  | { type: "reasoning-start" }
  | { type: "reasoning-delta"; textDelta: string }
  | { type: "reasoning-end" }
  | { type: string; [key: string]: unknown }; // Catch-all for other types

/**
 * AG-UI integration for Convex Agents
 *
 * Usage in your app's convex/http.ts:
 * ```ts
 * import { httpRouter } from "convex/server";
 * import { AGUIHandler } from "@asaddu/convex-agui";
 * import { myAgent } from "./agents";
 *
 * const http = httpRouter();
 * const agui = new AGUIHandler();
 *
 * agui.registerRoutes(http, {
 *   agentExecutor: async (ctx, options) => {
 *     // Call your Convex Agent and return its fullStream
 *     const result = await myAgent.streamText(
 *       ctx,
 *       { threadId: options.threadId },
 *       { prompt: options.messages[options.messages.length - 1]?.content }
 *     );
 *     return result.fullStream;
 *   }
 * });
 *
 * export default http;
 * ```
 */
export class AGUIHandler {
  private pathPrefix: string;

  constructor(config?: AGUIHandlerConfig) {
    this.pathPrefix = config?.pathPrefix ?? "/agui";
  }

  /**
   * Register AG-UI routes with the app's HTTP router
   */
  registerRoutes(
    http: HttpRouter,
    options: {
      /**
       * Function that executes the agent and returns a Vercel AI SDK fullStream
       * This is where you call your Convex Agent
       */
      agentExecutor: (
        ctx: any, // GenericActionCtx
        options: AgentExecutorOptions
      ) => Promise<AsyncIterable<StreamPart>>;
    }
  ) {
    http.route({
      path: `${this.pathPrefix}/agent`,
      method: "POST",
      handler: this.createAgentHandler(options.agentExecutor),
    });
  }

  /**
   * Create the HTTP action handler for AG-UI agent endpoint
   */
  private createAgentHandler(
    agentExecutor: (
      ctx: any,
      options: AgentExecutorOptions
    ) => Promise<AsyncIterable<StreamPart>>
  ) {
    return httpActionGeneric(async (ctx, request) => {
      const encoder = new TextEncoder();

      try {
        // Parse AG-UI RunAgentInput from request body
        const input: RunAgentInput = await request.json();
        const {
          threadId,
          runId,
          messages = [],
          tools = [],
          state,
          context = [],
          forwardedProps = {},
        } = input;

        // Create SSE stream
        const stream = new ReadableStream({
          async start(controller) {
            const emit = (event: Record<string, unknown>) => {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
              );
            };

            try {
              // Emit RUN_STARTED
              emit({
                type: EventType.RUN_STARTED,
                threadId,
                runId,
              });

              // Get the stream from the agent executor
              const fullStream = await agentExecutor(ctx, {
                threadId,
                runId,
                messages,
                tools,
                state,
                context,
                forwardedProps,
              });

              // Track current message ID for text streaming
              let currentMessageId: string | null = null;
              // Track tool calls in progress
              const toolCalls = new Map<string, { name: string; parentMessageId: string }>();
              // Track current step
              let currentStep = 0;

              // Process each stream part and translate to AG-UI events
              for await (const part of fullStream) {
                switch (part.type) {
                  case "start":
                    // Stream started - we already emitted RUN_STARTED
                    break;

                  case "start-step":
                    currentStep = (part as any).stepNumber ?? currentStep + 1;
                    emit({
                      type: EventType.STEP_STARTED,
                      stepName: `step-${currentStep}`,
                    });
                    break;

                  case "text-start":
                    // Generate a new message ID for this text block
                    currentMessageId = crypto.randomUUID();
                    emit({
                      type: EventType.TEXT_MESSAGE_START,
                      messageId: currentMessageId,
                      role: "assistant",
                    });
                    break;

                  case "text-delta":
                    if (!currentMessageId) {
                      // Auto-start message if not started
                      currentMessageId = crypto.randomUUID();
                      emit({
                        type: EventType.TEXT_MESSAGE_START,
                        messageId: currentMessageId,
                        role: "assistant",
                      });
                    }
                    emit({
                      type: EventType.TEXT_MESSAGE_CONTENT,
                      messageId: currentMessageId,
                      delta: part.textDelta,
                    });
                    break;

                  case "text-end":
                    if (currentMessageId) {
                      emit({
                        type: EventType.TEXT_MESSAGE_END,
                        messageId: currentMessageId,
                      });
                      currentMessageId = null;
                    }
                    break;

                  case "tool-call":
                    // Complete tool call (non-streaming)
                    emit({
                      type: EventType.TOOL_CALL_START,
                      toolCallId: part.toolCallId,
                      toolCallName: part.toolName,
                      parentMessageId: currentMessageId,
                    });
                    emit({
                      type: EventType.TOOL_CALL_ARGS,
                      toolCallId: part.toolCallId,
                      delta: JSON.stringify(part.args),
                    });
                    emit({
                      type: EventType.TOOL_CALL_END,
                      toolCallId: part.toolCallId,
                    });
                    break;

                  case "tool-input-start": {
                    // Streaming tool call start
                    const toolInputStart = part as { toolCallId: string; toolName: string };
                    toolCalls.set(toolInputStart.toolCallId, {
                      name: toolInputStart.toolName,
                      parentMessageId: currentMessageId ?? "",
                    });
                    emit({
                      type: EventType.TOOL_CALL_START,
                      toolCallId: toolInputStart.toolCallId,
                      toolCallName: toolInputStart.toolName,
                      parentMessageId: currentMessageId,
                    });
                    break;
                  }

                  case "tool-input-delta":
                    // Streaming tool call arguments
                    emit({
                      type: EventType.TOOL_CALL_ARGS,
                      toolCallId: part.toolCallId,
                      delta: part.argsTextDelta,
                    });
                    break;

                  case "tool-input-end":
                    // Streaming tool call end
                    emit({
                      type: EventType.TOOL_CALL_END,
                      toolCallId: part.toolCallId,
                    });
                    break;

                  case "tool-result": {
                    // Tool execution result
                    const toolResult = part as { toolCallId: string; result: unknown };
                    emit({
                      type: EventType.TOOL_CALL_RESULT,
                      toolCallId: toolResult.toolCallId,
                      messageId: crypto.randomUUID(),
                      role: "tool",
                      content: toolResult.result,
                    });
                    toolCalls.delete(toolResult.toolCallId);
                    break;
                  }

                  case "tool-error": {
                    // Tool execution error - emit as custom event
                    const toolError = part as { toolCallId: string; error: unknown };
                    emit({
                      type: EventType.CUSTOM,
                      name: "tool-error",
                      value: {
                        toolCallId: toolError.toolCallId,
                        error: String(toolError.error),
                      },
                    });
                    toolCalls.delete(toolError.toolCallId);
                    break;
                  }

                  case "finish-step":
                    emit({
                      type: EventType.STEP_FINISHED,
                      stepName: `step-${part.stepNumber ?? currentStep}`,
                    });
                    break;

                  case "finish":
                    // Close any open message
                    if (currentMessageId) {
                      emit({
                        type: EventType.TEXT_MESSAGE_END,
                        messageId: currentMessageId,
                      });
                      currentMessageId = null;
                    }
                    break;

                  case "error":
                    emit({
                      type: EventType.RUN_ERROR,
                      message: String(part.error),
                    });
                    break;

                  case "reasoning-start":
                    // Extended thinking / reasoning - emit as custom event
                    emit({
                      type: EventType.CUSTOM,
                      name: "reasoning-start",
                      value: {},
                    });
                    break;

                  case "reasoning-delta":
                    emit({
                      type: EventType.CUSTOM,
                      name: "reasoning-delta",
                      value: { delta: part.textDelta },
                    });
                    break;

                  case "reasoning-end":
                    emit({
                      type: EventType.CUSTOM,
                      name: "reasoning-end",
                      value: {},
                    });
                    break;

                  default:
                    // Forward unknown events as RAW
                    emit({
                      type: EventType.RAW,
                      event: part,
                      source: "vercel-ai-sdk",
                    });
                    break;
                }
              }

              // Emit RUN_FINISHED
              emit({
                type: EventType.RUN_FINISHED,
                threadId,
                runId,
              });
            } catch (error) {
              // Emit RUN_ERROR on any exception
              emit({
                type: EventType.RUN_ERROR,
                message: error instanceof Error ? error.message : String(error),
              });
            }

            controller.close();
          },
        });

        return new Response(stream, {
          status: 200,
          headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            Connection: "keep-alive",
            "X-Accel-Buffering": "no", // Disable nginx buffering
          },
        });
      } catch (error) {
        // Handle JSON parse errors or other request errors
        const encoder = new TextEncoder();
        const errorStream = new ReadableStream({
          start(controller) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  type: EventType.RUN_ERROR,
                  message: error instanceof Error ? error.message : String(error),
                })}\n\n`
              )
            );
            controller.close();
          },
        });

        return new Response(errorStream, {
          status: 200, // AG-UI expects 200 even for errors (error is in the stream)
          headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            Connection: "keep-alive",
          },
        });
      }
    });
  }
}

/**
 * Helper to extract text content from AG-UI message content
 * AG-UI messages can have string content or complex multipart content
 */
function extractTextContent(content: AGUIMessage["content"]): string {
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content)) {
    // Extract text from multipart content
    return content
      .filter((part): part is { type: "text"; text: string } => part.type === "text")
      .map((part) => part.text)
      .join("");
  }
  // Record type or undefined
  return "";
}

/**
 * Helper to convert AG-UI messages to a format suitable for Convex Agent
 * Use this in your agentExecutor to prepare messages
 */
export function convertAGUIMessagesToPrompt(messages: AGUIMessage[]): string {
  // Get the last user message as the prompt
  const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
  return lastUserMessage ? extractTextContent(lastUserMessage.content) : "";
}

/**
 * Helper to convert AG-UI messages to Vercel AI SDK CoreMessage format
 */
export function convertAGUIMessagesToCoreMessages(
  messages: AGUIMessage[]
): Array<{ role: string; content: string }> {
  return messages.map((msg) => ({
    role: msg.role,
    content: extractTextContent(msg.content),
  }));
}
