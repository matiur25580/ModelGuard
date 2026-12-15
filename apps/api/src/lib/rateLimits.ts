import rateLimit from "express-rate-limit";
import type { Request } from "express";
import { env } from "../config/env.js";

type LimiterOptions = {
  windowMs: number;
  limit: number;
  testLimit?: number;
  skip?: (req: Request) => boolean;
};

export const createRateLimiter = ({ windowMs, limit, testLimit, skip }: LimiterOptions) =>
  rateLimit({
    windowMs,
    limit: env.NODE_ENV === "test" ? testLimit ?? limit : limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many requests. Please try again later.",
        },
      });
    },
  });

export const apiRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  skip: (req) => req.path === "/health" || req.method === "OPTIONS",
});

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  testLimit: 100,
});
export const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  testLimit: 100,
});
export const registrationRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  testLimit: 100,
});
