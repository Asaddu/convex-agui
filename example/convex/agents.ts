import { Agent } from "@convex-dev/agent";
import { openai } from "@ai-sdk/openai";
import { components } from "./_generated/api";

export const testAgent = new Agent(components.agent, {
  name: "TestAgent",
  languageModel: openai("gpt-4o-mini"),
  instructions: "You are a helpful test assistant. Keep responses brief.",
});
