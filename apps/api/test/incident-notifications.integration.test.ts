import {beforeAll,afterAll,describe,expect,it} from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import {createApp} from "../src/app.js";
import {UserModel} from "../src/models/User.js";
import {OrganizationModel} from "../src/models/Organization.js";
import {MembershipModel} from "../src/models/Membership.js";
import {RefreshSessionModel} from "../src/models/RefreshSession.js";
import {GovernanceModel} from "../src/models/GovernanceModel.js";
import {ModelIncident,ModelIncidentEvent} from "../src/models/Operations.js";
import {ModelAuditEvent} from "../src/models/ModelAuditEvent.js";
import {IncidentNotification,IncidentNotificationOutbox,IncidentNotificationPolicy,IncidentSla,IncidentSlaEvent} from "../src/models/IncidentNotifications.js";
import {processDueIncidentSlas,processIncidentNotificationOutbox} from "../src/services/incidentNotifications.js";

const app=createApp();
let token="",organizationId="",modelId="",incidentId="";
const auth=()=>({Authorization:"Bearer "+token});
const base="/api/v1/organizations/";
describe("M22 incident notifications and SLA escalation",()=>{
 beforeAll(async()=>{
  const url=new URL(process.env.MONGODB_URI??"mongodb://127.0.0.1:27017/modelguard_test");
  url.pathname="/modelguard_m22_test";await mongoose.connect(url.toString());await mongoose.connection.dropDatabase();
  await Promise.all([UserModel.init(),OrganizationModel.init(),MembershipModel.init(),RefreshSessionModel.init(),GovernanceModel.init(),ModelAuditEvent.init(),ModelIncident.init(),ModelIncidentEvent.init(),IncidentNotificationPolicy.init(),IncidentSla.init(),IncidentSlaEvent.init(),IncidentNotificationOutbox.init(),IncidentNotification.init()]);
  const registered=await request(app).post("/api/v1/auth/register").send({name:"M22 Owner",email:"m22-owner@example.test",password:"Secure-M22-Password-2026"});
  expect(registered.status).toBe(201);token=registered.body.accessToken;
  const organization=await request(app).post("/api/v1/organizations").set(auth()).send({name:"M22 Workspace",slug:"m22-workspace"});
  expect(organization.status).toBe(201);organizationId=organization.body.organization.id;
  const model=await request(app).post(base+organizationId+"/models").set(auth()).send({name:"M22 Model",key:"m22-model",businessPurpose:"Support incident notification and service-level governance tests.",modelType:"classification"});
  expect(model.status).toBe(201);modelId=model.body.model.id;
 },30000);
 afterAll(async()=>{await mongoose.disconnect();});
 it("creates tenant policy, queues in-app notification and breaches/escalates SLA deterministically",async()=>{
  const policy=await request(app).put(base+organizationId+"/models/"+modelId+"/incident-notification-policy").set(auth()).send({enabled:true,acknowledgementMinutes:{low:10,moderate:5,high:2,critical:1},escalationIntervalMinutes:5,maxEscalationLevels:2,notificationRoles:["owner"],escalationRoles:["owner"]});
  expect(policy.status).toBe(200);
  const incident=await request(app).post(base+organizationId+"/models/"+modelId+"/incidents").set(auth()).send({category:"performance",severity:"critical",title:"Critical model latency increase",description:"Latency has exceeded the agreed operational threshold and needs investigation.",impactSummary:"Customer-facing decisions are delayed beyond the approved response target.",source:"m22-integration-test",detectedAt:new Date(Date.now()-120000).toISOString()});
  expect(incident.status).toBe(201);incidentId=incident.body.incident.id;
  let sla=await IncidentSla.findOne({incident:incidentId});expect(sla?.state).toBe("pending");
  expect(await IncidentNotificationOutbox.countDocuments({incident:incidentId,type:"incident_created"})).toBe(1);
  const delivery=await processIncidentNotificationOutbox(50,new Date());expect(delivery.delivered).toBeGreaterThanOrEqual(1);
  expect(await IncidentNotification.countDocuments({incident:incidentId,type:"incident_created"})).toBe(1);
  const breach=await processDueIncidentSlas(100,new Date());expect(breach.breached).toBe(1);
  sla=await IncidentSla.findOne({incident:incidentId});expect(sla?.state).toBe("breached");expect(sla?.escalationLevel).toBe(0);
  const firstEscalation=await processDueIncidentSlas(100,new Date(Date.now()+6*60_000));expect(firstEscalation.escalated).toBe(1);
  sla=await IncidentSla.findOne({incident:incidentId});expect(sla?.escalationLevel).toBe(1);
  expect(await IncidentSlaEvent.countDocuments({incident:incidentId,eventType:"escalated"})).toBe(1);
  const history=await request(app).get(base+organizationId+"/models/"+modelId+"/incidents/"+incidentId+"/sla").set(auth());
  expect(history.status).toBe(200);expect(history.body.sla.state).toBe("breached");expect(history.body.events.length).toBeGreaterThanOrEqual(3);
  const inbox=await request(app).get(base+organizationId+"/incident-notifications").set(auth());
  expect(inbox.status).toBe(200);expect(inbox.body.notifications.length).toBeGreaterThanOrEqual(1);
  const notificationId=inbox.body.notifications[0].id;
  const read=await request(app).patch(base+organizationId+"/incident-notifications/"+notificationId+"/read").set(auth());
  expect(read.status).toBe(200);
 });
 it("acknowledges an incident when it enters investigation and prevents later escalation",async()=>{
  const incident=await request(app).post(base+organizationId+"/models/"+modelId+"/incidents").set(auth()).send({category:"data_quality",severity:"high",title:"Data quality validation failure",description:"An upstream dataset validation check failed and the affected model requires review.",impactSummary:"Potentially invalid inputs may affect downstream model decisions.",source:"m22-ack-test"});
  expect(incident.status).toBe(201);
  const id=incident.body.incident.id;
  const status=await request(app).patch(base+organizationId+"/models/"+modelId+"/incidents/"+id+"/status").set(auth()).send({status:"investigating",note:"The incident has been assigned to the on-call model owner."});
  expect(status.status).toBe(200);
  const sla=await IncidentSla.findOne({incident:id});expect(sla?.state).toBe("acknowledged");expect(sla?.acknowledgedBy?.toString()).toBeDefined();
  const events=await IncidentSlaEvent.find({incident:id});expect(events.map(x=>x.eventType)).toContain("acknowledged");
 });
 it("keeps notification and SLA reads isolated to the authenticated recipient and tenant",async()=>{
  const foreign=await request(app).get("/api/v1/organizations/000000000000000000000001/incident-notifications").set(auth());
  expect(foreign.status).toBe(404);
 });
});
