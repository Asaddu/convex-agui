import { describe, expect, test } from "vitest";
import {
  AGUIHandler,
  convertAGUIMessagesToPrompt,
  convertAGUIMessagesToCoreMessages,
} from "./index.js";

describe("AGUIHandler", () => {
  test("should create with default pathPrefix", () => {
    const handler = new AGUIHandler();
    // Verify it doesn't throw
    expect(handler).toBeDefined();
  });

  test("should create with custom pathPrefix", () => {
    const handler = new AGUIHandler({ pathPrefix: "/custom" });
    expect(handler).toBeDefined();
  });
});

describe("convertAGUIMessagesToPrompt", () => {
  test("should extract last user message", () => {
    const messages = [
      { id: "1", role: "user" as const, content: "Hello" },
      { id: "2", role: "assistant" as const, content: "Hi there" },
      { id: "3", role: "user" as const, content: "What is 2+2?" },
    ];
    expect(convertAGUIMessagesToPrompt(messages)).toBe("What is 2+2?");
  });

  test("should return empty string when no user messages", () => {
    const messages = [
      { id: "1", role: "assistant" as const, content: "Hi" },
    ];
    expect(convertAGUIMessagesToPrompt(messages)).toBe("");
  });

  test("should return empty string for empty messages", () => {
    expect(convertAGUIMessagesToPrompt([])).toBe("");
  });
});

describe("convertAGUIMessagesToCoreMessages", () => {
  test("should convert messages to core format", () => {
    const messages = [
      { id: "1", role: "user" as const, content: "Hello" },
      { id: "2", role: "assistant" as const, content: "Hi" },
    ];
    const result = convertAGUIMessagesToCoreMessages(messages);
    expect(result).toEqual([
      { role: "user", content: "Hello" },
      { role: "assistant", content: "Hi" },
    ]);
  });
});
