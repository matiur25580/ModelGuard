import {describe,expect,it} from "vitest";
import request from "supertest";
import {createApp} from "./app.js";
describe("ModelGuard API",()=>{const app=createApp();it("exposes versioned health",async()=>{const r=await request(app).get("/api/v1/health");expect(r.status).toBe(200);expect(r.body).toMatchObject({status:"ok",service:"modelguard-api"});});it("returns consistent not found",async()=>{const r=await request(app).get("/missing");expect(r.status).toBe(404);expect(r.body.error.code).toBe("NOT_FOUND");});it("rejects malformed JSON",async()=>{const r=await request(app).post("/api/v1/example").set("content-type","application/json").send("{");expect(r.status).toBe(400);expect(r.body.error.code).toBe("INVALID_JSON");});});
