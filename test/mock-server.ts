/**
 * Mock server that simulates our Convex AG-UI endpoint
 * This helps test that our SSE format is correct before deploying
 *
 * Run with: npx tsx test/mock-server.ts
 * Then test with: curl -N http://localhost:3456/agui/agent -X POST -H "Content-Type: application/json" -d '{"threadId":"t1","runId":"r1","messages":[{"role":"user","content":"Hello"}]}'
 */
import { createServer } from "http";
import { EventType } from "@ag-ui/core";

const PORT = 3456;

// Simulate the stream translation we do in our handler
function* generateEvents(threadId: string, runId: string) {
  // RUN_STARTED
  yield { type: EventType.RUN_STARTED, threadId, runId };

  // Simulate a step
  yield { type: EventType.STEP_STARTED, stepName: "step-1" };

  // Simulate text streaming
  const messageId = crypto.randomUUID();
  yield { type: EventType.TEXT_MESSAGE_START, messageId, role: "assistant" };

  const text = "Hello! I'm a test response from the Convex AG-UI integration.";
  for (const char of text) {
    yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta: char };
  }

  yield { type: EventType.TEXT_MESSAGE_END, messageId };

  yield { type: EventType.STEP_FINISHED, stepName: "step-1" };

  // RUN_FINISHED
  yield { type: EventType.RUN_FINISHED, threadId, runId };
}

const server = createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/agui/agent") {
    // Parse body
    let body = "";
    for await (const chunk of req) {
      body += chunk;
    }

    const input = JSON.parse(body);
    const { threadId = "default-thread", runId = "default-run" } = input;

    // Set SSE headers
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    });

    // Stream events with delay to simulate real streaming
    for (const event of generateEvents(threadId, runId)) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
      // Small delay to simulate streaming
      await new Promise((r) => setTimeout(r, 10));
    }

    res.end();
  } else {
    res.writeHead(404);
    res.end("Not found");
  }
});

server.listen(PORT, () => {
  console.log(`Mock AG-UI server running on http://localhost:${PORT}`);
  console.log(`\nTest with:`);
  console.log(`curl -N http://localhost:${PORT}/agui/agent -X POST -H "Content-Type: application/json" -d '{"threadId":"t1","runId":"r1","messages":[{"role":"user","content":"Hello"}]}'`);
});
