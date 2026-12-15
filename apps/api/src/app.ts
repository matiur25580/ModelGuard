import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { authRouter } from "./routes/auth.js";
import { organizationsRouter } from "./routes/organizations.js";
import { modelsRouter } from "./routes/models.js";
import { governanceRouter } from "./routes/governance.js";
import { operationsRouter } from "./routes/operations.js";
import { effectivenessReviewsRouter } from "./routes/effectivenessReviews.js";
import { modelChangesRouter } from "./routes/modelChanges.js";
import { artifactsRouter } from "./routes/artifacts.js";
import { datasetsRouter } from "./routes/datasets.js";
import { externalEvaluationsRouter } from "./routes/externalEvaluations.js";
import { errorHandler } from "./lib/http.js";
import { apiRateLimiter } from "./lib/rateLimits.js";

export const createApp = () => {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY_HOPS);
  app.use(helmet());
  app.use(cors({
    origin: env.WEB_ORIGIN,
    methods: ["GET", "POST", "PATCH", "DELETE"],
    credentials: true,
  }));
  app.use(express.json({ limit: "1mb", strict: true }));
  app.use(cookieParser());
  app.get("/api/v1/health", (_req, res) =>
    res.status(200).json({
      status: "ok",
      service: "modelguard-api",
      timestamp: new Date().toISOString(),
    }),
  );
  app.use("/api/v1", apiRateLimiter);
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/organizations", organizationsRouter);
  app.use("/api/v1/organizations", modelsRouter);
  app.use("/api/v1/organizations", governanceRouter);
  app.use("/api/v1/organizations", operationsRouter);
  app.use("/api/v1/organizations", effectivenessReviewsRouter);
  app.use("/api/v1/organizations", modelChangesRouter);
  app.use("/api/v1/organizations", artifactsRouter);
  app.use("/api/v1/organizations", datasetsRouter);
  app.use("/api/v1/organizations", externalEvaluationsRouter);
  app.use((_req, res) => res.status(404).json({
    error: { code: "NOT_FOUND", message: "Route not found." },
  }));
  app.use(errorHandler);
  return app;
};
