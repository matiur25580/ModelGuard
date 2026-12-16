import {afterAll,beforeAll,beforeEach,describe,expect,it} from "vitest";
import mongoose from "mongoose";
import request from "supertest";
import {createApp} from "../app.js";
import {UserModel} from "../models/User.js";
import {OrganizationModel} from "../models/Organization.js";
import {MembershipModel} from "../models/Membership.js";
import {GovernanceModel} from "../models/GovernanceModel.js";
import {ModelIncident} from "../models/Operations.js";
import {ModelAuditEvent} from "../models/ModelAuditEvent.js";
import {IncidentNotification,IncidentNotificationOutbox,IncidentNotificationPolicy,IncidentSla,IncidentSlaEvent} from "../models/IncidentNotifications.js";
import {processDueIncidentSlas,processIncidentNotificationOutbox} from "../services/incidentNotifications.js";
import {createAccessToken} from "../services/tokens.js";

const app=createApp();
describe("ModelGuard M22 incident notifications and SLA escalation",()=>{
 let organizationId:string,modelId:string,ownerId:string,token:string;
 const headers=()=>({Authorization:"Bearer "+token});
 const root=()=>"/api/v1/organizations/"+organizationId+"/models/"+modelId;
 beforeAll(async()=>{
  const uri=(process.env.MONGODB_URI||"mongodb://127.0.0.1:27017/modelguard_test").replace("modelguard_test","modelguard_m22_notifications_test");
  await mongoose.connect(uri);
  await Promise.all([UserModel.init(),OrganizationModel.init(),MembershipModel.init(),GovernanceModel.init(),ModelIncident.init(),ModelAuditEvent.init(),IncidentNotification.init(),IncidentNotificationOutbox.init(),IncidentNotificationPolicy.init(),IncidentSla.init(),IncidentSlaEvent.init()]);
 });
 beforeEach(async()=>{
  await mongoose.connection.dropDatabase();
  await Promise.all([UserModel.syncIndexes(),OrganizationModel.syncIndexes(),MembershipModel.syncIndexes(),GovernanceModel.syncIndexes(),ModelIncident.syncIndexes(),ModelAuditEvent.syncIndexes(),IncidentNotification.syncIndexes(),IncidentNotificationOutbox.syncIndexes(),IncidentNotificationPolicy.syncIndexes(),IncidentSla.syncIndexes(),IncidentSlaEvent.syncIndexes()]);
  const user=await UserModel.create({name:"M22 Owner",email:"m22-owner@example.test",passwordHash:"integration-test-hash",status:"active"});
  const organization=await OrganizationModel.create({name:"M22 Governance Lab",slug:"m22-governance-lab"});
  await MembershipModel.create({organization:organization._id,user:user._id,role:"owner",status:"active",createdBy:user._id});
  const model=await GovernanceModel.create({organization:organization._id,name:"M22 Test Model",key:"m22-test-model",businessPurpose:"Evaluate model incidents and escalation workflows.",modelType:"classification",owner:user._id,status:"active",createdBy:user._id,updatedBy:user._id});
  organizationId=String(organization._id);modelId=String(model._id);ownerId=String(user._id);token=createAccessToken(ownerId);
 });
 afterAll(async()=>{await mongoose.disconnect();});

 it("creates tenant inbox notifications, acknowledges incidents and records SLA breach/escalation history",async()=>{
  const configured=await request(app).put(root()+"/incident-notification-policy").set(headers()).send({
   enabled:true,acknowledgementMinutes:{critical:1},escalationIntervalMinutes:5,maxEscalationLevels:2,
   notificationRoles:["owner"],escalationRoles:["owner"]
  });
  expect(configured.status).toBe(200);
  const createIncident=()=>request(app).post(root()+"/incidents").set(headers()).send({
   category:"drift",severity:"critical",title:"Critical feature drift detected",
   description:"The monitored feature distribution has moved beyond the agreed critical threshold.",
   impactSummary:"Prediction quality may be degraded until the incident is reviewed.",
   source:"m22-integration-test",detectedAt:new Date().toISOString()
  });
  const first=await createIncident();
  expect(first.status).toBe(201);
  const firstId=first.body.incident.id;
  const firstSla=await IncidentSla.findOne({incident:firstId});
  expect(firstSla?.state).toBe("pending");
  expect(firstSla?.acknowledgementDueAt).toBeInstanceOf(Date);
  const delivery=await processIncidentNotificationOutbox();
  expect(delivery.delivered).toBeGreaterThan(0);
  const inbox=await request(app).get("/api/v1/organizations/"+organizationId+"/incident-notifications").set(headers());
  expect(inbox.status).toBe(200);
  expect(inbox.body.notifications.some((n:{type:string;incident:{_id:string}})=>n.type==="incident_created")).toBe(true);
  const createdNotice=inbox.body.notifications.find((n:{type:string})=>n.type==="incident_created");
  const read=await request(app).patch("/api/v1/organizations/"+organizationId+"/incident-notifications/"+createdNotice.id+"/read").set(headers());
  expect(read.status).toBe(200);
  const ack=await request(app).patch(root()+"/incidents/"+firstId+"/status").set(headers()).send({status:"investigating",note:"The incident owner has acknowledged and started the investigation."});
  expect(ack.status).toBe(200);
  expect((await IncidentSla.findOne({incident:firstId}))?.state).toBe("acknowledged");

  const second=await createIncident();
  expect(second.status).toBe(201);
  const secondId=second.body.incident.id;
  const secondSla=await IncidentSla.findOne({incident:secondId}).select("_id");await IncidentSla.collection.updateOne({_id:secondSla!._id},{$set:{acknowledgementDueAt:new Date(Date.now()-60_000)}});
  const breach=await processDueIncidentSlas(50,new Date());
  expect(breach.breached).toBe(1);
  expect((await IncidentSla.findOne({incident:secondId}))?.state).toBe("breached");
  await processIncidentNotificationOutbox();
  await IncidentSla.updateOne({incident:secondId},{$set:{nextEscalationAt:new Date(Date.now()-60_000)}});
  const escalation=await processDueIncidentSlas(50,new Date());
  expect(escalation.escalated).toBe(1);
  const finalSla=await IncidentSla.findOne({incident:secondId});
  expect(finalSla?.escalationLevel).toBe(1);
  const events=await IncidentSlaEvent.find({incident:secondId}).sort({occurredAt:1}).lean();
  expect(events.map(e=>e.eventType)).toEqual(["created","breached","escalated"]);
  await processIncidentNotificationOutbox();
  const finalInbox=await request(app).get("/api/v1/organizations/"+organizationId+"/incident-notifications").set(headers());
  expect(finalInbox.body.notifications.some((n:{type:string})=>n.type==="sla_breached")).toBe(true);
  expect(finalInbox.body.notifications.some((n:{type:string})=>n.type==="sla_escalated")).toBe(true);
  const audit=await ModelAuditEvent.find({organization:organizationId,governanceModel:modelId}).lean();
  expect(audit.some(x=>x.action==="incident_sla_breached")).toBe(true);
  expect(audit.some(x=>x.action==="incident_sla_escalated")).toBe(true);
 });
 it("does not expose another tenant's notification or allow invalid SLA policy values",async()=>{
  const invalid=await request(app).put(root()+"/incident-notification-policy").set(headers()).send({enabled:true,acknowledgementMinutes:{critical:0},escalationIntervalMinutes:2,maxEscalationLevels:99,notificationRoles:["owner"],escalationRoles:["owner"]});
  expect(invalid.status).toBe(400);
  const foreign=await request(app).get("/api/v1/organizations/000000000000000000000001/incident-notifications").set(headers());
  expect(foreign.status).toBe(404);
 });
});
