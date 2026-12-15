import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rateLimits.js";

describe("rate limiting security controls", () => {
  it("returns a stable 429 response and standard rate-limit headers after the configured limit", async () => {
    const app = express();
    app.use(createRateLimiter({ windowMs: 60_000, limit: 2 }));
    app.get("/resource", (_req, res) => res.status(200).json({ ok: true }));

    expect((await request(app).get("/resource")).status).toBe(200);
    const second = await request(app).get("/resource");
    expect(second.status).toBe(200);
    expect(second.headers["ratelimit-limit"]).toBe("2");

    const blocked = await request(app).get("/resource");
    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many requests. Please try again later.",
      },
    });
    expect(blocked.headers["retry-after"]).toBeDefined();
  });

  it("allows preflight requests when the limiter is configured to skip OPTIONS", async () => {
    const app = express();
    app.use(createRateLimiter({
      windowMs: 60_000,
      limit: 1,
      skip: (req) => req.method === "OPTIONS",
    }));
    app.options("/resource", (_req, res) => res.sendStatus(204));
    app.get("/resource", (_req, res) => res.sendStatus(200));

    expect((await request(app).options("/resource")).status).toBe(204);
    expect((await request(app).get("/resource")).status).toBe(200);
    expect((await request(app).get("/resource")).status).toBe(429);
  });
});
