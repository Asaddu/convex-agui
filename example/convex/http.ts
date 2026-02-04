import { httpRouter } from "convex/server";
import { AGUIHandler, convertAGUIMessagesToPrompt } from "@asaddu/convex-agui";
import { testAgent } from "./agents";

const http = httpRouter();

const agui = new AGUIHandler();

agui.registerRoutes(http, {
  agentExecutor: async (ctx, options) => {
    // Convert AG-UI messages to a prompt string
    const prompt = convertAGUIMessagesToPrompt(options.messages);

    // Call the Convex Agent
    const result = await testAgent.streamText(
      ctx,
      { threadId: options.threadId },
      { prompt }
    );

    // Return the fullStream for translation to AG-UI events
    return result.fullStream;
  },
});

export default http;
