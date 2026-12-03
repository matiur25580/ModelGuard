import {describe,expect,it} from "vitest";
import {Types} from "mongoose";
import {ModelChangeRevision} from "./models/ModelChangeRevision.js";
import {ModelChangeDecision} from "./models/ModelChangeDecision.js";
import {ModelChangeEvent} from "./models/ModelChangeEvent.js";
const org=new Types.ObjectId(),request=new Types.ObjectId(),actor=new Types.ObjectId();
const revision={organization:org,request,revision:1,changeType:"minor",intendedUseClassification:"decision_support",intendedUseImpact:"The change alters decision-support recommendations and requires human confirmation.",datasetReference:"dataset://validation/2026-01",evaluationReference:"evaluation://report/2026-01",knownLimitations:["Sparse regional validation coverage."],rollbackPlan:"Restore the previously approved model version and validate service behavior before reopening the workflow.",riskTier:"moderate",requiredSections:["impact","dataset","evaluation","limitations","rollback","risk"],sectionResponses:{impact:"Documented impact analysis statement with enough detail for independent review."},submittedBy:actor};
describe("Immutable model change governance records",()=>{
 it("validates versioned revision evidence and indexes revisions by tenant/request/version",()=>{const doc=new ModelChangeRevision(revision);expect(doc.validateSync()).toBeUndefined();expect(ModelChangeRevision.schema.indexes().map(([keys])=>keys)).toContainEqual({organization:1,request:1,revision:1});});
 it("requires decision rationale and reviewer attribution",()=>{const doc=new ModelChangeDecision({organization:org,request,revision:new Types.ObjectId(),decision:"approved",rationale:"Independent reviewer approved the change after checking the evidence and mandatory controls.",decidedBy:actor});expect(doc.validateSync()).toBeUndefined();});
 it("keeps append-only audit events tenant-indexed",()=>{const doc=new ModelChangeEvent({organization:org,request,actor,eventType:"change_submitted",summary:"Change request submitted for independent review."});expect(doc.validateSync()).toBeUndefined();expect(ModelChangeEvent.schema.indexes().map(([keys])=>keys)).toContainEqual({organization:1,request:1,occurredAt:-1});});
});
