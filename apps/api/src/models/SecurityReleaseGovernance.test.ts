import {describe,expect,it} from "vitest";
import {SecurityReview} from "./SecurityReview.js";
import {ReleaseDecision} from "./ReleaseDecision.js";
const organization="507f1f77bcf86cd799439011",model="507f1f77bcf86cd799439012",version="507f1f77bcf86cd799439013",evaluation="507f1f77bcf86cd799439014",user="507f1f77bcf86cd799439015",review="507f1f77bcf86cd799439016",risk="507f1f77bcf86cd799439017";
describe("ModelGuard M6-M7 governance schemas",()=>{
 it("accepts a version-specific approved security review with no open findings",()=>{
  const doc=new SecurityReview({organization,governanceModel:model,modelVersion:version,evaluation,domain:"privacy",outcome:"approved",findings:[{findingId:"F-01",title:"Documented data retention",severity:"low",status:"accepted_risk",rationale:"Retention exception was reviewed and accepted with rationale."}],summary:"Independent privacy and security review was completed against supplied evidence.",reviewNotes:"Reviewer recorded limitations and residual risk.",reviewedBy:user});
  expect(doc.validateSync()).toBeUndefined();
 });
 it("rejects invalid security domains, outcomes and finding severities",()=>{
  const doc=new SecurityReview({organization,governanceModel:model,modelVersion:version,evaluation,domain:"unknown",outcome:"ship_it",findings:[{findingId:"F",title:"x",severity:"urgent",status:"open",rationale:"short"}],summary:"too short",reviewNotes:"short",reviewedBy:user});
  expect(doc.validateSync()).toBeDefined();
 });
 it("stores immutable release decision check snapshots",()=>{
  const doc=new ReleaseDecision({organization,governanceModel:model,modelVersion:version,evaluation,securityReview:review,riskAssessments:[risk],decision:"approved",checks:[{key:"security_review",status:"passed",detail:"Security review approved without open findings."},{key:"risk_assessments",status:"passed",detail:"All risk assessments are accepted and low/moderate."}],rationale:"Release readiness decision based on selected immutable governance evidence.",approvedBy:user});
  expect(doc.validateSync()).toBeUndefined();
 });
 it("rejects incomplete or invalid release check snapshots",()=>{
  const doc=new ReleaseDecision({organization,governanceModel:model,modelVersion:version,evaluation,securityReview:review,riskAssessments:[],decision:"conditional",checks:[{key:"security",status:"unknown",detail:"x"}],rationale:"short",approvedBy:user});
  expect(doc.validateSync()).toBeDefined();
 });
 it("defines tenant/model/version indexes for both records",()=>{
  expect(SecurityReview.schema.indexes().map((x:any)=>x[0])).toContainEqual({organization:1,governanceModel:1,modelVersion:1,createdAt:-1});
  expect(ReleaseDecision.schema.indexes().map((x:any)=>x[0])).toContainEqual({organization:1,governanceModel:1,modelVersion:1,createdAt:-1});
 });
});
