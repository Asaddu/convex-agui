import { describe, expect, test } from "vitest";
import { initConvexTest } from "./setup.test";
import { api } from "./_generated/api";

describe("example", () => {
  test("health check returns ok", async () => {
    const t = initConvexTest();
    const result = await t.query(api.example.health, {});
    expect(result).toEqual({ status: "ok" });
  });
});
