import {beforeAll,afterAll,describe,expect,it} from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import {createHash} from "node:crypto";
import {createApp} from "../src/app.js";
import {UserModel} from "../src/models/User.js";
import {OrganizationModel} from "../src/models/Organization.js";
import {MembershipModel} from "../src/models/Membership.js";
import {RefreshSessionModel} from "../src/models/RefreshSession.js";
import {ModelAuditEvent} from "../src/models/ModelAuditEvent.js";

const app=createApp();let token="",ownerId="",orgA="",orgB="";
const auth=()=>({Authorization:"Bearer "+token});
describe("M24 governance reporting and export",()=>{
 beforeAll(async()=>{
  const url=new URL(process.env.MONGODB_URI??"mongodb://127.0.0.1:27017/modelguard_test");url.pathname="/modelguard_m24_test";
  await mongoose.connect(url.toString());await mongoose.connection.dropDatabase();
  await Promise.all([UserModel.init(),OrganizationModel.init(),MembershipModel.init(),RefreshSessionModel.init(),ModelAuditEvent.init()]);
  const registered=await request(app).post("/api/v1/auth/register").send({name:"Report Owner",email:"report-owner@example.test",password:"Secure-Report-Owner-Password-2026"});
  expect(registered.status).toBe(201);token=registered.body.accessToken;
  const user=await UserModel.findOne({email:"report-owner@example.test"});ownerId=String(user!._id);
  const a=await request(app).post("/api/v1/organizations").set(auth()).send({name:"Report Workspace A",slug:"report-workspace-a"});
  const b=await request(app).post("/api/v1/organizations").set(auth()).send({name:"Report Workspace B",slug:"report-workspace-b"});
  expect(a.status).toBe(201);expect(b.status).toBe(201);orgA=a.body.organization.id;orgB=b.body.organization.id;
  await ModelAuditEvent.create([
   {organization:orgA,action:"model_created",actor:ownerId,summary:"=1+1"},
   {organization:orgB,action:"model_created",actor:ownerId,summary:"Must not cross tenant boundary"}
  ]);
 },30000);
 afterAll(async()=>{await mongoose.disconnect();});
 it("exports a tenant-scoped JSON evidence manifest with verifiable SHA-256",async()=>{
  const r=await request(app).get("/api/v1/organizations/"+orgA+"/reports/governance-export?format=json").set(auth());
  expect(r.status).toBe(200);expect(r.body.organizationId).toBe(orgA);expect(r.body.counts.auditEvents).toBe(1);
  expect(JSON.stringify(r.body)).not.toContain("Must not cross tenant boundary");
  const {integrity,...manifest}=r.body;
  expect(integrity.algorithm).toBe("SHA-256");
  expect(createHash("sha256").update(JSON.stringify(manifest)).digest("hex")).toBe(integrity.digest);
  expect(r.headers["x-report-sha256"]).toBe(integrity.digest);
 });
 it("exports CSV with formula-injection protection and a digest of the exact bytes",async()=>{
  const r=await request(app).get("/api/v1/organizations/"+orgA+"/reports/governance-export?format=csv").set(auth());
  expect(r.status).toBe(200);expect(r.headers["content-type"]).toContain("text/csv");
  expect(r.text).toContain("'=1+1");expect(r.text).not.toContain("Must not cross tenant boundary");
  expect(createHash("sha256").update(r.text).digest("hex")).toBe(r.headers["x-report-sha256"]);
 });
 it("rejects invalid date ranges and denies non-members",async()=>{
  const invalid=await request(app).get("/api/v1/organizations/"+orgA+"/reports/governance-export?from=2026-12-20&to=2026-12-01").set(auth());
  expect(invalid.status).toBe(400);expect(invalid.body.error.code).toBe("INVALID_REPORT_RANGE");
  const outsider=await request(app).post("/api/v1/auth/register").send({name:"Report Outsider",email:"report-outsider@example.test",password:"Secure-Report-Outsider-Password-2026"});
  const denied=await request(app).get("/api/v1/organizations/"+orgA+"/reports/governance-export").set("Authorization","Bearer "+outsider.body.accessToken);
  expect(denied.status).toBe(404);
 });
});
