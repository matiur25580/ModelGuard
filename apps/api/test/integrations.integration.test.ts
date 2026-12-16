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
import {IntegrationCredential,IntegrationEvent} from "../src/models/Integration.js";
const app=createApp();let token="",organizationId="",credentialId="",secret="";
const auth=()=>({Authorization:"Bearer "+token});
describe("M23 enterprise integration credentials and event ingestion",()=>{
 beforeAll(async()=>{
  const url=new URL(process.env.MONGODB_URI??"mongodb://127.0.0.1:27017/modelguard_test");url.pathname="/modelguard_m23_test";
  await mongoose.connect(url.toString());await mongoose.connection.dropDatabase();
  await Promise.all([UserModel.init(),OrganizationModel.init(),MembershipModel.init(),RefreshSessionModel.init(),ModelAuditEvent.init(),IntegrationCredential.init(),IntegrationEvent.init()]);
  const registered=await request(app).post("/api/v1/auth/register").send({name:"Integration Owner",email:"integration-owner@example.test",password:"Secure-Integration-Password-2026"});
  expect(registered.status).toBe(201);token=registered.body.accessToken;
  const organization=await request(app).post("/api/v1/organizations").set(auth()).send({name:"Integration Workspace",slug:"integration-workspace"});
  expect(organization.status).toBe(201);organizationId=organization.body.organization.id;
 },30000);
 afterAll(async()=>{await mongoose.disconnect();});
 it("creates tenant-bound credentials, returns the secret once and stores only its digest",async()=>{
  const r=await request(app).post("/api/v1/organizations/"+organizationId+"/integration-credentials").set(auth()).send({name:"Evaluation pipeline",expiresInDays:30});
  expect(r.status).toBe(201);credentialId=r.body.credential.id;secret=r.body.secret;
  expect(secret).toMatch(/^mg_int_/);expect(r.body.secretDelivery).toBe("shown_once");
  const stored=await IntegrationCredential.findById(credentialId).select("+tokenHash");
  expect(stored?.tokenHash).toBe(createHash("sha256").update(secret).digest("hex"));
  expect(JSON.stringify(r.body.credential)).not.toContain(secret);
 });
 it("accepts scoped events, handles identical retries and rejects conflicting replays",async()=>{
  const path="/api/v1/integration-ingest/"+credentialId+"/events";
  const payload={eventType:"evaluation.completed",externalEventId:"eval-001",payload:{runId:"run-001",score:0.97}};
  const first=await request(app).post(path).set("Authorization","Bearer "+secret).send(payload);
  expect(first.status).toBe(201);expect(first.body.duplicate).toBe(false);
  const retry=await request(app).post(path).set("Authorization","Bearer "+secret).send(payload);
  expect(retry.status).toBe(200);expect(retry.body.duplicate).toBe(true);
  const conflict=await request(app).post(path).set("Authorization","Bearer "+secret).send({...payload,payload:{runId:"run-001",score:0.42}});
  expect(conflict.status).toBe(409);expect(conflict.body.error.code).toBe("INTEGRATION_EVENT_CONFLICT");
  expect(await IntegrationEvent.countDocuments({credential:credentialId})).toBe(1);
 });
 it("revokes credentials and prevents subsequent ingestion",async()=>{
  const revoked=await request(app).patch("/api/v1/organizations/"+organizationId+"/integration-credentials/"+credentialId+"/revoke").set(auth()).send({});
  expect(revoked.status).toBe(200);expect(revoked.body.credential.status).toBe("revoked");
  const denied=await request(app).post("/api/v1/integration-ingest/"+credentialId+"/events").set("Authorization","Bearer "+secret).send({eventType:"incident.created",externalEventId:"incident-1",payload:{}});
  expect(denied.status).toBe(401);
 });
});
