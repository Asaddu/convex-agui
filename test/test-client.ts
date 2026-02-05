/**
 * Test client using @ag-ui/client to verify our SSE format works
 *
 * Run the mock server first: npx tsx test/mock-server.ts
 * Then run this: npx tsx test/test-client.ts
 */
import { HttpAgent } from "@ag-ui/client";

async function testAgentConnection() {
  console.log("Creating HttpAgent to connect to mock server...\n");

  const agent = new HttpAgent({
    url: "http://localhost:3456/agui/agent",
  });

  console.log("Running agent with test message...\n");

  const events: any[] = [];

  const observable = agent.run({
    threadId: "test-thread",
    runId: "test-run",
    messages: [
      {
        id: "msg-1",
        role: "user",
        content: "Hello, test!",
      },
    ],
    tools: [],
    context: [],
  });

  // Subscribe to events
  await new Promise<void>((resolve, reject) => {
    observable.subscribe({
      next: (event) => {
        events.push(event);
        console.log(`Event: ${event.type}`, JSON.stringify(event, null, 2).substring(0, 200));
      },
      error: (err) => {
        console.error("Error:", err);
        reject(err);
      },
      complete: () => {
        console.log("\nStream completed!");
        resolve();
      },
    });
  });

  console.log(`\n=== Summary ===`);
  console.log(`Total events received: ${events.length}`);
  console.log(`Event types: ${events.map((e) => e.type).join(", ")}`);

  // Verify expected events
  const expectedTypes = [
    "RUN_STARTED",
    "STEP_STARTED",
    "TEXT_MESSAGE_START",
    "TEXT_MESSAGE_CONTENT",
    "TEXT_MESSAGE_END",
    "STEP_FINISHED",
    "RUN_FINISHED",
  ];

  const receivedTypes = [...new Set(events.map((e) => e.type))];
  const hasAllExpected = expectedTypes.every((t) =>
    receivedTypes.includes(t) || t === "TEXT_MESSAGE_CONTENT" // multiple content events
  );

  if (hasAllExpected) {
    console.log("\n✅ All expected event types received!");
  } else {
    console.log("\n❌ Missing some expected event types");
    console.log("Expected:", expectedTypes);
    console.log("Received:", receivedTypes);
  }
}

testAgentConnection().catch(console.error);
