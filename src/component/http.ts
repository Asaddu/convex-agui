import { httpActionGeneric } from "convex/server";
import { EventType } from "@ag-ui/core";

/**
 * AG-UI protocol endpoint
 *
 * Receives: RunAgentInput (threadId, runId, messages, tools, state)
 * Returns: SSE stream of AG-UI events
 */
export const agentEndpoint = httpActionGeneric(async (ctx, request) => {
  // Parse AG-UI RunAgentInput from request body
  const input = await request.json();
  const { threadId, runId, messages, tools, state } = input;

  // TODO: Map AG-UI input to Convex Agent call
  // TODO: Stream Convex Agent response as AG-UI events

  // For now, return a stub response
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      // Emit RUN_STARTED
      controller.enqueue(encoder.encode(
        `data: ${JSON.stringify({ type: EventType.RUN_STARTED, threadId, runId })}\n\n`
      ));

      // Emit a test message
      const messageId = crypto.randomUUID();

      controller.enqueue(encoder.encode(
        `data: ${JSON.stringify({ type: EventType.TEXT_MESSAGE_START, messageId, role: "assistant" })}\n\n`
      ));

      controller.enqueue(encoder.encode(
        `data: ${JSON.stringify({ type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta: "Hello from Convex AG-UI!" })}\n\n`
      ));

      controller.enqueue(encoder.encode(
        `data: ${JSON.stringify({ type: EventType.TEXT_MESSAGE_END, messageId })}\n\n`
      ));

      // Emit RUN_FINISHED
      controller.enqueue(encoder.encode(
        `data: ${JSON.stringify({ type: EventType.RUN_FINISHED, threadId, runId })}\n\n`
      ));

      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
    },
  });
});
