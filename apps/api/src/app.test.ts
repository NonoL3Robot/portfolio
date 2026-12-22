import { describe, expect, it } from "bun:test";
import { app } from "./app";

describe("GET /api/health", () => {
  it("returns 200 with status ok", async () => {
    const response = await app.handle(
      new Request("http://localhost/api/health"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });
});
