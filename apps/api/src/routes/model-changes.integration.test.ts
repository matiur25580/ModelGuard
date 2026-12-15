import {afterAll,beforeAll,beforeEach,describe,expect,it,vi} from "vitest";
import mongoose from "mongoose";
import request from "supertest";
import {createApp} from "../app.js";
import {UserModel} from "../models/User.js";
import {OrganizationModel} from "../models/Organization.js";
import {MembershipModel} from "../models/Membership.js";
import {GovernanceModel} from "../models/GovernanceModel.js";
import {ModelVersion} from "../models/ModelVersion.js";
import {EvaluationEvidence} from "../models/EvaluationEvidence.js";
import {RiskAssessment} from "../models/RiskAssessment.js";
import {ModelChangeRequest} from "../models/ModelChangeRequest.js";
import {ModelChangeRevision} from "../models/ModelChangeRevision.js";
import {ModelChangeDecision} from "../models/ModelChangeDecision.js";
import {ModelChangeEvent} from "../models/ModelChangeEvent.js";
import {createAccessToken} from "../services/tokens.js";
const app=createApp();
type Actor={id:string;email:string;token:string;organizationId:string};
async function actor(email:string,role:"owner"|"ml_engineer"|"risk_reviewer"|"auditor",org:mongoose.Types.ObjectId,creator:mongoose.Types.ObjectId):Promise<Actor>{const u=await UserModel.create({name:email.split("@")[0],email,passwordHash:"integration-test-hash",status:"active"});await MembershipModel.create({organization:org,user:u._id,role,status:"active",createdBy:creator});return{id:String(u._id),email,token:createAccessToken(String(u._id)),organizationId:String(org)};}
const auth=(a:Actor)=>({Authorization:"Bearer "+a.token});
const root=(a:Actor,m:string)=>"/api/v1/organizations/"+a.organizationId+"/models/"+m+"/change-requests";
const statements={impact:"The proposed change alters the workflow and decision boundary for the affected user groups.",dataset:"Dataset provenance, permitted use, data quality and distribution differences have been reviewed.",evaluation:"Evaluation methodology, metrics, evidence limitations and interpretation are documented.",limitations:"Known limitations, residual uncertainties and escalation conditions are explicitly documented.",rollback:"The prior approved version, recovery owner, rollback criteria and verification steps are recorded.",risk:"The linked risk assessments and mitigation status have been reviewed."};
describe("ModelGuard M13 model change approval governance",()=>{
 beforeAll(async()=>{const uri=(process.env.MONGODB_URI||"mongodb://127.0.0.1:27017/modelguard_test").replace("modelguard_test","modelguard_m13_change_test");await mongoose.connect(uri);await Promise.all([UserModel.init(),OrganizationModel.init(),MembershipModel.init(),GovernanceModel.init(),ModelVersion.init(),EvaluationEvidence.init(),RiskAssessment.init(),ModelChangeRequest.init(),ModelChangeRevision.init(),ModelChangeDecision.init(),ModelChangeEvent.init()]);});
 beforeEach(async()=>{await mongoose.connection.dropDatabase();await Promise.all([UserModel.syncIndexes(),OrganizationModel.syncIndexes(),MembershipModel.syncIndexes(),GovernanceModel.syncIndexes(),ModelVersion.syncIndexes(),EvaluationEvidence.syncIndexes(),RiskAssessment.syncIndexes(),ModelChangeRequest.syncIndexes(),ModelChangeRevision.syncIndexes(),ModelChangeDecision.syncIndexes(),ModelChangeEvent.syncIndexes()]);});
 afterAll(async()=>{await mongoose.disconnect();});
 it("enforces tenant evidence, deterministic review, separation of duties and immutable revision/decision history",async()=>{
  const ownerUser=await UserModel.create({name:"Model Owner",email:"m13-model-owner@example.test",passwordHash:"integration-test-hash",status:"active"}),org=await OrganizationModel.create({name:"Model Change Lab",slug:"model-change-lab"});await MembershipModel.create({organization:org._id,user:ownerUser._id,role:"owner",status:"active",createdBy:ownerUser._id});
  const owner:Actor={id:String(ownerUser._id),email:ownerUser.email,token:createAccessToken(String(ownerUser._id)),organizationId:String(org._id)};
  const author=await actor("change-author@example.test","owner",org._id,ownerUser._id),modelOwner=await UserModel.create({name:"Separate Model Owner",email:"separate-model-owner@example.test",passwordHash:"integration-test-hash",status:"active"}),riskAssessor=await actor("risk-assessor@example.test","risk_reviewer",org._id,ownerUser._id),reviewer=await actor("independent-risk-reviewer@example.test","risk_reviewer",org._id,ownerUser._id),outsiderOrg=await OrganizationModel.create({name:"Foreign Model Lab",slug:"foreign-model-lab"}),outsider=await actor("foreign-model-reviewer@example.test","risk_reviewer",outsiderOrg._id,ownerUser._id),auditor=await actor("change-auditor@example.test","auditor",org._id,ownerUser._id);
  await MembershipModel.create({organization:org._id,user:modelOwner._id,role:"model_owner",status:"active",createdBy:ownerUser._id});const model=await GovernanceModel.create({organization:org._id,name:"Credit Support Model",key:"credit-support",businessPurpose:"Prioritize applications for trained staff review.",modelType:"classification",owner:modelOwner._id,status:"active",createdBy:ownerUser._id,updatedBy:ownerUser._id});
  const current=await ModelVersion.create({organization:org._id,governanceModel:model._id,version:"1.0.0",changeSummary:"Previously approved model baseline.",createdBy:ownerUser._id}),proposed=await ModelVersion.create({organization:org._id,governanceModel:model._id,version:"1.1.0",parentVersion:current._id,changeSummary:"Proposed calibration and feature update.",createdBy:author.id});
  const evaluation=await EvaluationEvidence.create({organization:org._id,governanceModel:model._id,modelVersion:proposed._id,evaluationType:"offline",datasetReference:"dataset://validation/2026-01",environment:"staging",evaluator:"Model validation team",methodology:"Documented offline comparison using a fixed validation dataset.",metrics:{precision:0.91},submittedBy:author.id});
  const risk=await RiskAssessment.create({organization:org._id,governanceModel:model._id,evaluation:evaluation._id,category:"fairness",likelihood:2,impact:2,score:4,riskBand:"moderate",rationale:"The documented risk is low but requires independent consideration of segment-level evidence.",controls:[{controlId:"FAIR-01",title:"Segment review",state:"implemented"}],decision:"accepted",reviewNotes:"Evidence reviewed; no additional mitigation is required for this change.",reviewedBy:riskAssessor.id});
  const base=root(author,String(model._id));
  const payload={currentVersionId:String(current._id),proposedVersionId:String(proposed._id),evaluationId:String(evaluation._id),riskAssessmentIds:[String(risk._id)],changeType:"minor",intendedUseClassification:"decision_support",intendedUseImpact:"The proposed change affects how analysts prioritize decisions and requires documented review.",datasetReference:"dataset://validation/2026-01",evaluationReference:"evaluation://offline/2026-01",knownLimitations:["Validation coverage is limited for sparse segments."],rollbackPlan:"Restore the prior approved model version and verify its outputs and operational health.",sectionResponses:statements};const submitted=await request(app).post(base).set(auth(author)).send(payload);
  expect(submitted.status).toBe(201);const requestId=submitted.body.changeRequest.id;expect(submitted.body.changeRequest.readiness).toBe("awaiting_approval");const forbiddenCreate=await request(app).post(base).set(auth(auditor)).send({});expect(forbiddenCreate.status).toBe(403);
  const selfReview=await request(app).post(base+"/"+requestId+"/decision").set(auth(author)).send({decision:"approved",rationale:"I am approving my own proposed model change after checking it.",expectedRevision:1});expect(selfReview.status).toBe(403);
  const decisionUrl=base+"/"+requestId+"/decision";
  const concurrentDecisions=await Promise.all([
   request(app).post(decisionUrl).set(auth(reviewer)).send({decision:"rejected",rationale:"Additional documentation is required for the residual segment-level validation uncertainty.",expectedRevision:1}),
   request(app).post(decisionUrl).set(auth(reviewer)).send({decision:"rejected",rationale:"Additional documentation is required for the residual segment-level validation uncertainty.",expectedRevision:1})
  ]);
  expect(concurrentDecisions.map(response=>response.status).sort()).toEqual([200,409]);
  const rejected=concurrentDecisions.find(response=>response.status===200)!;expect(rejected.body.changeRequest.readiness).toBe("rejected");
  const revision=await request(app).post(base+"/"+requestId+"/revisions").set(auth(author)).send({changeType:"minor",intendedUseClassification:"decision_support",intendedUseImpact:"The proposed change affects how analysts prioritize decisions and requires documented review.",datasetReference:"dataset://validation/2026-01",evaluationReference:"evaluation://offline/2026-01",knownLimitations:["Validation coverage is limited for sparse segments."],rollbackPlan:"Restore the prior approved model version and verify its outputs and operational health.",sectionResponses:statements,expectedRevision:1});expect(revision.status).toBe(201);expect(revision.body.changeRequest.revisionNumber).toBe(2);
  const stale=await request(app).post(decisionUrl).set(auth(reviewer)).send({decision:"approved",rationale:"Attempting to decide an obsolete revision after a newer revision was submitted.",expectedRevision:1});expect(stale.status).toBe(409);
  const foreign=await request(app).get("/api/v1/organizations/"+outsider.organizationId+"/models/"+model._id+"/change-requests").set(auth(outsider));expect(foreign.status).toBe(404);
  const approved=await request(app).post(decisionUrl).set(auth(reviewer)).send({decision:"approved",rationale:"Independent model-risk approval recorded after all mandatory evidence and controls were reviewed.",expectedRevision:2});expect(approved.status).toBe(200);expect(approved.body.changeRequest.readiness).toBe("ready");
  const history=await request(app).get(base+"/"+requestId+"/history").set(auth(owner));expect(history.status).toBe(200);expect(history.body.revisions).toHaveLength(2);expect(history.body.decisions).toHaveLength(2);expect(history.body.events.map((e:{eventType:string})=>e.eventType)).toEqual(["change_submitted","change_rejected","revision_submitted","change_approved"]);
  await expect(ModelChangeDecision.updateOne({_id:history.body.decisions[0]._id},{$set:{rationale:"tampered"}})).rejects.toThrow("Model change decisions are immutable");
  await expect(ModelChangeRevision.deleteOne({_id:history.body.revisions[0]._id})).rejects.toThrow("Model change revisions are immutable");
  const eventCreate=vi.spyOn(ModelChangeEvent,"create").mockRejectedValueOnce(new Error("injected event write failure"));
  try{const failedSubmission=await request(app).post(base).set(auth(author)).send(payload);expect(failedSubmission.status).toBe(500);}finally{eventCreate.mockRestore();}
  expect(await ModelChangeRequest.countDocuments({organization:org._id})).toBe(1);
  expect(await ModelChangeRevision.countDocuments({organization:org._id})).toBe(2);
  expect(await ModelChangeEvent.countDocuments({organization:org._id})).toBe(4);
 });
});
