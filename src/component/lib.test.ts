/// <reference types="vite/client" />

import { describe, expect, test } from "vitest";
import { api } from "./_generated/api.js";
import { initConvexTest } from "./setup.test.js";

describe("component lib", () => {
  test("ping returns pong", async () => {
    const t = initConvexTest();
    const result = await t.query(api.lib.ping, {});
    expect(result).toBe("pong");
  });
});
