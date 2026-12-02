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
import {IncidentCorrectiveAction,IncidentCorrectiveActionEvent} from "../models/IncidentActions.js";
import {createAccessToken} from "../services/tokens.js";

const app=createApp();
type Actor={id:string;email:string;token:string;organizationId:string};
async function user(email:string,name:string,role:"owner"|"model_owner"|"ml_engineer"|"auditor",organizationId:mongoose.Types.ObjectId,createdBy:mongoose.Types.ObjectId):Promise<Actor>{
 const account=await UserModel.create({name,email,passwordHash:"integration-test-hash",status:"active"});
 await MembershipModel.create({organization:organizationId,user:account._id,role,status:"active",createdBy});
 return {id:String(account._id),email,token:createAccessToken(String(account._id)),organizationId:String(organizationId)};
}
const headers=(actor:Actor)=>({Authorization:"Bearer "+actor.token});
const root=(actor:Actor,modelId:string,incidentId:string)=>`/api/v1/organizations/${actor.organizationId}/models/${modelId}/incidents/${incidentId}`;

describe("ModelGuard M10 incident corrective actions",()=>{
 beforeAll(async()=>{
  const uri=(process.env.MONGODB_URI||"mongodb://127.0.0.1:27017/modelguard_test").replace("modelguard_test","modelguard_m10_actions_test");
  await mongoose.connect(uri);
  await Promise.all([UserModel.init(),OrganizationModel.init(),MembershipModel.init(),GovernanceModel.init(),ModelIncident.init(),ModelAuditEvent.init(),IncidentCorrectiveAction.init(),IncidentCorrectiveActionEvent.init()]);
 });
 beforeEach(async()=>{
  await mongoose.connection.dropDatabase();
  await Promise.all([UserModel.syncIndexes(),OrganizationModel.syncIndexes(),MembershipModel.syncIndexes(),GovernanceModel.syncIndexes(),ModelIncident.syncIndexes(),ModelAuditEvent.syncIndexes(),IncidentCorrectiveAction.syncIndexes(),IncidentCorrectiveActionEvent.syncIndexes()]);
 });
 afterAll(async()=>{await mongoose.disconnect();});

 it("enforces assignee execution, independent verification, append-only history and tenant boundaries",async()=>{
  const ownerUser=await UserModel.create({name:"Incident Reporter",email:"reporter@example.test",passwordHash:"integration-test-hash",status:"active"});
  const organization=await OrganizationModel.create({name:"Model Governance Lab",slug:"model-governance-lab"});
  await MembershipModel.create({organization:organization._id,user:ownerUser._id,role:"owner",status:"active",createdBy:ownerUser._id});
  const owner:Actor={id:String(ownerUser._id),email:ownerUser.email,token:createAccessToken(String(ownerUser._id)),organizationId:String(organization._id)};
  const assignee=await user("action-owner@example.test","Corrective Action Owner","ml_engineer",organization._id,ownerUser._id);
  const verifier=await user("independent-verifier@example.test","Independent Verifier","model_owner",organization._id,ownerUser._id);
  const foreignOrg=await OrganizationModel.create({name:"External Governance Lab",slug:"external-governance-lab"});
  const outsider=await user("outsider@example.test","External Auditor","owner",foreignOrg._id,ownerUser._id);
  const model=await GovernanceModel.create({organization:organization._id,name:"Payment Risk Model",key:"payment-risk",businessPurpose:"Prioritize suspicious payment activity for human review.",modelType:"classification",owner:ownerUser._id,status:"active",createdBy:ownerUser._id,updatedBy:ownerUser._id});
  const incident=await ModelIncident.create({organization:organization._id,governanceModel:model._id,category:"drift",severity:"high",status:"investigating",title:"Feature distribution drift",description:"A monitored feature distribution moved beyond the documented review threshold.",impactSummary:"Prediction quality may be affected until the model team completes review.",source:"manual-review",detectedAt:new Date(),reportedBy:ownerUser._id});
  const base=root(owner,String(model._id),String(incident._id));
  const pastDue=await request(app).post(base+"/actions").set(headers(owner)).send({title:"Review overdue feature pipeline",description:"A corrective action must have a due date that is still in the future.",priority:"medium",assigneeEmail:assignee.email,dueAt:new Date(Date.now()-86400000).toISOString()});
  expect(pastDue.status).toBe(400);
  const created=await request(app).post(base+"/actions").set(headers(owner)).send({title:"Review feature pipeline",description:"Reconcile the training and serving feature distributions and document the source of drift.",priority:"high",assigneeEmail:assignee.email,dueAt:new Date(Date.now()+7*86400000).toISOString()});
  expect(created.status).toBe(201);
  const actionId=created.body.action.id;
  expect(created.body.action.status).toBe("planned");
  const invalidAssignee=await request(app).post(base+"/actions").set(headers(owner)).send({title:"Review external pipeline",description:"A corrective action cannot be assigned to an account outside this organization.",priority:"medium",assigneeEmail:outsider.email,dueAt:new Date(Date.now()+7*86400000).toISOString()});
  expect(invalidAssignee.status).toBe(404);
  const list=await request(app).get(base+"/actions").set(headers(owner));
  expect(list.status).toBe(200);
  expect(list.body.actions).toHaveLength(1);
  expect(list.body.actions[0].assignedTo.email).toBe(assignee.email);

  const ownerStart=await request(app).patch(base+"/actions/"+actionId+"/status").set(headers(owner)).send({status:"in_progress",note:"Manager cannot impersonate the assigned action owner."});
  expect(ownerStart.status).toBe(403);
  const started=await request(app).patch(base+"/actions/"+actionId+"/status").set(headers(assignee)).send({status:"in_progress",note:"I have started the documented corrective work."});
  expect(started.status).toBe(200);
  const missingSummary=await request(app).patch(base+"/actions/"+actionId+"/status").set(headers(assignee)).send({status:"submitted_for_verification",note:"Submitting for independent verification."});
  expect(missingSummary.status).toBe(400);
  const submitted=await request(app).patch(base+"/actions/"+actionId+"/status").set(headers(assignee)).send({status:"submitted_for_verification",note:"Submitting the completed action for independent verification.",completionSummary:"Compared serving and training distributions, identified a stale feature transformation and deployed a reviewed configuration update.",evidenceReference:"evidence://internal/review/feature-drift-001"});
  expect(submitted.status).toBe(200);
  const selfVerify=await request(app).patch(base+"/actions/"+actionId+"/status").set(headers(assignee)).send({status:"verified",note:"I verified my own corrective work."});
  expect(selfVerify.status).toBe(403);
  const reporterVerify=await request(app).patch(base+"/actions/"+actionId+"/status").set(headers(owner)).send({status:"verified",note:"The reporter cannot independently verify the action."});
  expect(reporterVerify.status).toBe(403);
  const verified=await request(app).patch(base+"/actions/"+actionId+"/status").set(headers(verifier)).send({status:"verified",note:"Independent review confirmed the documented evidence and remediation outcome."});
  expect(verified.status).toBe(200);
  expect(verified.body.action.status).toBe("verified");
  expect(verified.body.action.verifiedBy).toBe(verifier.id);

  const events=await request(app).get(base+"/actions/"+actionId+"/events").set(headers(owner));
  expect(events.status).toBe(200);
  expect(events.body.events.map((event:{eventType:string})=>event.eventType)).toEqual(["created","started","submitted_for_verification","verified"]);
  expect(events.body.events.map((event:{actor:string})=>event.actor)).toEqual([owner.id,assignee.id,assignee.id,verifier.id]);
  await expect(IncidentCorrectiveActionEvent.updateOne({_id:events.body.events[0].id},{$set:{note:"tampered"}})).rejects.toThrow("Incident corrective action events are append-only");
  const audit=await ModelAuditEvent.find({organization:organization._id,governanceModel:model._id}).lean();
  expect(audit).toHaveLength(4);
  expect(audit.filter(event=>event.action==="incident_action_created")).toHaveLength(1);
  expect(audit.filter(event=>event.action==="incident_action_status_changed")).toHaveLength(3);
  const crossTenant=await request(app).get(base+"/actions").set(headers(outsider));
  expect(crossTenant.status).toBe(404);
  const terminal=await request(app).patch(base+"/actions/"+actionId+"/status").set(headers(verifier)).send({status:"rework_required",note:"Attempt to reopen an already verified action."});
  expect(terminal.status).toBe(409);
 });

 it("requires an open incident and records rework before final verification",async()=>{
  const ownerUser=await UserModel.create({name:"Incident Owner",email:"second-owner@example.test",passwordHash:"integration-test-hash",status:"active"});
  const organization=await OrganizationModel.create({name:"Second Governance Lab",slug:"second-governance-lab"});
  await MembershipModel.create({organization:organization._id,user:ownerUser._id,role:"owner",status:"active",createdBy:ownerUser._id});
  const owner:Actor={id:String(ownerUser._id),email:ownerUser.email,token:createAccessToken(String(ownerUser._id)),organizationId:String(organization._id)};
  const assignee=await user("second-assignee@example.test","Second Assignee","ml_engineer",organization._id,ownerUser._id);
  const verifier=await user("second-verifier@example.test","Second Verifier","model_owner",organization._id,ownerUser._id);
  const model=await GovernanceModel.create({organization:organization._id,name:"Quality Model",key:"quality-model",businessPurpose:"Classify quality issues for a human reviewer.",modelType:"classification",owner:ownerUser._id,status:"active",createdBy:ownerUser._id,updatedBy:ownerUser._id});
  const incident=await ModelIncident.create({organization:organization._id,governanceModel:model._id,category:"data_quality",severity:"moderate",status:"closed",title:"Missing input values",description:"A required feature was missing in a monitored production sample.",impactSummary:"Some predictions may be less reliable until the source is corrected.",source:"manual-review",detectedAt:new Date(),reportedBy:ownerUser._id});
  const base=root(owner,String(model._id),String(incident._id));
  const closedIncident=await request(app).post(base+"/actions").set(headers(owner)).send({title:"Fix upstream mapping",description:"Correct the upstream feature mapping and validate the source contract.",priority:"medium",assigneeEmail:assignee.email,dueAt:new Date(Date.now()+86400000).toISOString()});
  expect(closedIncident.status).toBe(409);
  incident.status="investigating";await incident.save();
  const created=await request(app).post(base+"/actions").set(headers(owner)).send({title:"Fix upstream mapping",description:"Correct the upstream feature mapping and validate the source contract.",priority:"medium",assigneeEmail:assignee.email,dueAt:new Date(Date.now()+86400000).toISOString()});
  expect(created.status).toBe(201);
  const id=created.body.action.id;
  await request(app).patch(base+"/actions/"+id+"/status").set(headers(assignee)).send({status:"in_progress",note:"Starting the upstream mapping correction."}).expect(200);
  await request(app).patch(base+"/actions/"+id+"/status").set(headers(assignee)).send({status:"submitted_for_verification",note:"Submitting correction for independent review.",completionSummary:"Updated the mapping, replayed synthetic examples and documented the expected feature schema."}).expect(200);
  const rework=await request(app).patch(base+"/actions/"+id+"/status").set(headers(verifier)).send({status:"rework_required",note:"The validation evidence does not include the null-value boundary case."});
  expect(rework.status).toBe(200);
  expect(rework.body.action.status).toBe("rework_required");
  await request(app).patch(base+"/actions/"+id+"/status").set(headers(assignee)).send({status:"in_progress",note:"Addressing the requested validation gap."}).expect(200);
  await request(app).patch(base+"/actions/"+id+"/status").set(headers(assignee)).send({status:"submitted_for_verification",note:"Resubmitting the corrected action for review.",completionSummary:"Added the null-value boundary case, reran synthetic validation and documented the updated results."}).expect(200);
  await request(app).patch(base+"/actions/"+id+"/status").set(headers(verifier)).send({status:"verified",note:"Independent review confirms the additional boundary evidence."}).expect(200);
  const final=await IncidentCorrectiveAction.findOne({_id:id}).lean() as {status?:string}|null;
  expect(final?.status).toBe("verified");
 });
});
