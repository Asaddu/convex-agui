import { httpRouter } from "convex/server";
import { AGUIHandler } from "@asaddu/convex-agui";

const http = httpRouter();
const agui = new AGUIHandler();

// Register the AG-UI endpoint at POST /agui/agent
// The agentExecutor receives the AG-UI RunAgentInput and should return
// a Vercel AI SDK fullStream from your Convex Agent.
agui.registerRoutes(http, {
  agentExecutor: async (ctx, options) => {
    // Example: Call your Convex Agent here
    // import { myAgent } from "./agents";
    //
    // const result = await myAgent.streamText(
    //   ctx,
    //   { threadId: options.threadId },
    //   { prompt: options.messages[options.messages.length - 1]?.content }
    // );
    // return result.fullStream;

    // Placeholder: return an empty async iterable
    // Replace this with your actual agent call
    async function* placeholder() {
      yield { type: "start" as const };
      yield { type: "text-start" as const };
      yield {
        type: "text-delta" as const,
        textDelta: "Hello from Convex AG-UI! Replace this with your agent.",
      };
      yield { type: "text-end" as const };
      yield { type: "finish" as const, finishReason: "stop" };
    }
    return placeholder();
  },
});

export default http;
