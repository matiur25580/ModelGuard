import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
export const createApp = () => {
 const app = express(); app.disable("x-powered-by"); app.use(helmet());
 app.use(cors({ origin: env.WEB_ORIGIN, methods: ["GET","POST","PATCH","DELETE"], credentials: false }));
 app.use(express.json({ limit: "1mb", strict: true }));
 app.get("/api/v1/health", (_req,res) => res.status(200).json({status:"ok",service:"modelguard-api",timestamp:new Date().toISOString()}));
 app.use((_req,res) => res.status(404).json({error:{code:"NOT_FOUND",message:"Route not found"}}));
 app.use((error:unknown,_req:Request,res:Response,_next:NextFunction) => {
  if (error instanceof SyntaxError) { res.status(400).json({error:{code:"INVALID_JSON",message:"Request body must contain valid JSON"}}); return; }
  res.status(500).json({error:{code:"INTERNAL_ERROR",message:"An unexpected error occurred"}});
 }); return app;
};
