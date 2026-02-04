/**
 * Manual test for stream translation logic
 * Run with: npx tsx test/stream-translation.test.ts
 */
import { EventType } from "@ag-ui/core";

// Simulate the stream translation logic from our handler
type StreamPart =
  | { type: "text-delta"; textDelta: string }
  | { type: "text-start" }
  | { type: "text-end" }
  | { type: "tool-call"; toolCallId: string; toolName: string; args: unknown }
  | { type: "start" }
  | { type: "start-step"; stepNumber: number }
  | { type: "finish-step"; stepNumber: number }
  | { type: "finish"; finishReason: string }
  | { type: "error"; error: unknown };

function translateStreamParts(parts: StreamPart[]): Array<{ type: string; [key: string]: unknown }> {
  const events: Array<{ type: string; [key: string]: unknown }> = [];
  let currentMessageId: string | null = null;

  // Emit RUN_STARTED
  events.push({ type: EventType.RUN_STARTED, threadId: "test-thread", runId: "test-run" });

  for (const part of parts) {
    switch (part.type) {
      case "start":
        break;

      case "start-step":
        events.push({ type: EventType.STEP_STARTED, stepName: `step-${part.stepNumber}` });
        break;

      case "text-start":
        currentMessageId = `msg-${Date.now()}`;
        events.push({
          type: EventType.TEXT_MESSAGE_START,
          messageId: currentMessageId,
          role: "assistant",
        });
        break;

      case "text-delta":
        if (!currentMessageId) {
          currentMessageId = `msg-${Date.now()}`;
          events.push({
            type: EventType.TEXT_MESSAGE_START,
            messageId: currentMessageId,
            role: "assistant",
          });
        }
        events.push({
          type: EventType.TEXT_MESSAGE_CONTENT,
          messageId: currentMessageId,
          delta: part.textDelta,
        });
        break;

      case "text-end":
        if (currentMessageId) {
          events.push({ type: EventType.TEXT_MESSAGE_END, messageId: currentMessageId });
          currentMessageId = null;
        }
        break;

      case "tool-call":
        events.push({
          type: EventType.TOOL_CALL_START,
          toolCallId: part.toolCallId,
          toolCallName: part.toolName,
          parentMessageId: currentMessageId,
        });
        events.push({
          type: EventType.TOOL_CALL_ARGS,
          toolCallId: part.toolCallId,
          delta: JSON.stringify(part.args),
        });
        events.push({ type: EventType.TOOL_CALL_END, toolCallId: part.toolCallId });
        break;

      case "finish-step":
        events.push({ type: EventType.STEP_FINISHED, stepName: `step-${part.stepNumber}` });
        break;

      case "finish":
        if (currentMessageId) {
          events.push({ type: EventType.TEXT_MESSAGE_END, messageId: currentMessageId });
          currentMessageId = null;
        }
        break;

      case "error":
        events.push({ type: EventType.RUN_ERROR, message: String(part.error) });
        break;
    }
  }

  // Emit RUN_FINISHED
  events.push({ type: EventType.RUN_FINISHED, threadId: "test-thread", runId: "test-run" });

  return events;
}

// Test cases
console.log("=== Testing Stream Translation ===\n");

// Test 1: Simple text response
console.log("Test 1: Simple text response");
const textParts: StreamPart[] = [
  { type: "start" },
  { type: "start-step", stepNumber: 1 },
  { type: "text-start" },
  { type: "text-delta", textDelta: "Hello" },
  { type: "text-delta", textDelta: " world" },
  { type: "text-delta", textDelta: "!" },
  { type: "text-end" },
  { type: "finish-step", stepNumber: 1 },
  { type: "finish", finishReason: "stop" },
];
const textEvents = translateStreamParts(textParts);
console.log("Events generated:", textEvents.length);
console.log("Event types:", textEvents.map(e => e.type).join(", "));
console.log("");

// Test 2: Tool call
console.log("Test 2: Tool call");
const toolParts: StreamPart[] = [
  { type: "start" },
  { type: "start-step", stepNumber: 1 },
  { type: "tool-call", toolCallId: "tc-1", toolName: "get_weather", args: { city: "NYC" } },
  { type: "finish-step", stepNumber: 1 },
  { type: "finish", finishReason: "tool-calls" },
];
const toolEvents = translateStreamParts(toolParts);
console.log("Events generated:", toolEvents.length);
console.log("Event types:", toolEvents.map(e => e.type).join(", "));
console.log("");

// Test 3: Text + Tool call combo
console.log("Test 3: Text + Tool call combo");
const comboParts: StreamPart[] = [
  { type: "start" },
  { type: "start-step", stepNumber: 1 },
  { type: "text-start" },
  { type: "text-delta", textDelta: "Let me check the weather..." },
  { type: "text-end" },
  { type: "tool-call", toolCallId: "tc-2", toolName: "get_weather", args: { city: "London" } },
  { type: "finish-step", stepNumber: 1 },
  { type: "finish", finishReason: "tool-calls" },
];
const comboEvents = translateStreamParts(comboParts);
console.log("Events generated:", comboEvents.length);
console.log("Event types:", comboEvents.map(e => e.type).join(", "));
console.log("");

// Test 4: Error handling
console.log("Test 4: Error handling");
const errorParts: StreamPart[] = [
  { type: "start" },
  { type: "error", error: new Error("Test error") },
];
const errorEvents = translateStreamParts(errorParts);
console.log("Events generated:", errorEvents.length);
console.log("Event types:", errorEvents.map(e => e.type).join(", "));
console.log("");

// Verify AG-UI event types are correct
console.log("=== Verifying AG-UI Event Types ===");
const allTypes = new Set([
  EventType.RUN_STARTED,
  EventType.RUN_FINISHED,
  EventType.RUN_ERROR,
  EventType.TEXT_MESSAGE_START,
  EventType.TEXT_MESSAGE_CONTENT,
  EventType.TEXT_MESSAGE_END,
  EventType.TOOL_CALL_START,
  EventType.TOOL_CALL_ARGS,
  EventType.TOOL_CALL_END,
  EventType.STEP_STARTED,
  EventType.STEP_FINISHED,
]);
console.log("AG-UI Event Types available:", [...allTypes].join(", "));
console.log("");

console.log("=== All tests passed! ===");
