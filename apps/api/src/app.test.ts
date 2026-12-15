import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app.js";

describe("ModelGuard API", () => {
  const app = createApp();

  it("exposes versioned health without consuming the API rate-limit budget", async () => {
    const r = await request(app).get("/api/v1/health");
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ status: "ok", service: "modelguard-api" });
    expect(r.headers["ratelimit-limit"]).toBeUndefined();
  });

  it("returns consistent not found and standard API rate-limit headers", async () => {
    const r = await request(app).get("/missing");
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe("NOT_FOUND");
    const limitedApiRoute = await request(app).get("/api/v1/not-a-real-route");
    expect(limitedApiRoute.status).toBe(404);
    expect(limitedApiRoute.headers["ratelimit-limit"]).toBe("300");
    expect(limitedApiRoute.headers["x-powered-by"]).toBeUndefined();
    expect(limitedApiRoute.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("rejects malformed JSON", async () => {
    const r = await request(app)
      .post("/api/v1/example")
      .set("content-type", "application/json")
      .send("{");
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("INVALID_JSON");
  });

  it("does not trust arbitrary forwarded headers by default", () => {
    expect(app.get("trust proxy")).toBe(0);
  });
});
