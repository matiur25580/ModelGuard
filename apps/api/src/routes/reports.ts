import {Router} from "express";
import {createHash} from "node:crypto";
import {z} from "zod";
import {authenticate,requireOrganizationMembership,requirePermission} from "../middleware/auth.js";
import {HttpError,asyncHandler} from "../lib/http.js";
import {GovernanceModel} from "../models/GovernanceModel.js";
import {ModelVersion} from "../models/ModelVersion.js";
import {ModelAuditEvent} from "../models/ModelAuditEvent.js";
import {EvaluationEvidence} from "../models/EvaluationEvidence.js";
import {RiskAssessment} from "../models/RiskAssessment.js";
import {SecurityReview} from "../models/SecurityReview.js";
import {ReleaseDecision} from "../models/ReleaseDecision.js";
import {StoredArtifact} from "../models/StoredArtifact.js";
import {MonitoringObservation,ModelIncident,ModelIncidentEvent} from "../models/Operations.js";

export const reportsRouter=Router();
reportsRouter.use(authenticate);
reportsRouter.use("/:organizationId",requireOrganizationMembership);
const orgId=(req:import("express").Request)=>req.membership!.organization;
const filters=z.object({from:z.coerce.date().optional(),to:z.coerce.date().optional(),modelId:z.string().refine(v=>/^[a-fA-F0-9]{24}$/.test(v)).optional(),format:z.enum(["json","csv"]).default("json")});
const asPlain=(value:any):any=>{if(value===null||value===undefined)return value;if(value instanceof Date)return value.toISOString();if(Array.isArray(value))return value.map(asPlain);if(value instanceof Map)return Object.fromEntries([...value.entries()].map(([k,v])=>[k,asPlain(v)]));if(typeof value==="object"){if(typeof value.toHexString==="function")return value.toHexString();const out:Record<string,unknown>={};for(const [k,v] of Object.entries(value))if(k!=="__v"&&k!=="objectKey")out[k]=asPlain(v);return out;}return value;};
const csvCell=(value:unknown)=>{let s=value===null||value===undefined?"":typeof value==="object"?JSON.stringify(asPlain(value)):String(value);if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
const csv=(rows:Record<string,unknown>[])=>{const columns=["recordType","recordId","modelId","occurredAt","actorId","action","summary","details"];return [columns.join(","),...rows.map(row=>columns.map(k=>csvCell(row[k])).join(","))].join("\r\n");};
const safeId=(x:any)=>x?String(x):undefined;
reportsRouter.get("/:organizationId/reports/governance-export",requirePermission("audit:read"),asyncHandler(async(req,res)=>{
 const organization=orgId(req);if(String(organization)!==req.params.organizationId)throw new HttpError(404,"ORGANIZATION_NOT_FOUND","The requested organization was not found.");
 const input=filters.parse(req.query),to=input.to??new Date(),from=input.from??new Date(to.getTime()-90*86400000);
 if(from>=to)throw new HttpError(400,"INVALID_REPORT_RANGE","The report start must be earlier than its end.");
 if(to.getTime()-from.getTime()>366*86400000)throw new HttpError(400,"REPORT_RANGE_TOO_LARGE","Governance exports are limited to 366 days.");
 const modelFilter:Record<string,unknown>={organization};if(input.modelId){const model=await GovernanceModel.findOne({_id:input.modelId,organization}).select("_id");if(!model)throw new HttpError(404,"MODEL_NOT_FOUND","The selected model was not found in this organization.");modelFilter.governanceModel=model._id;}
 const dateFilter=(field:string)=>({[field]:{$gte:from,$lt:to}});
 const [models,versions,auditEvents,evaluations,risks,securityReviews,releases,artifacts,observations,incidents,incidentEvents]=await Promise.all([
  GovernanceModel.find(input.modelId?{_id:input.modelId,organization}:{organization}).sort({createdAt:-1}).limit(1001).lean(),
  ModelVersion.find({...modelFilter,...dateFilter("createdAt")}).sort({createdAt:-1}).limit(1001).lean(),
  ModelAuditEvent.find({organization,...(input.modelId?{governanceModel:input.modelId}:{}),...dateFilter("occurredAt")}).sort({occurredAt:-1}).limit(1001).lean(),
  EvaluationEvidence.find({...modelFilter,...dateFilter("createdAt")}).sort({createdAt:-1}).limit(1001).lean(),
  RiskAssessment.find({...modelFilter,...dateFilter("createdAt")}).sort({createdAt:-1}).limit(1001).lean(),
  SecurityReview.find({...modelFilter,...dateFilter("createdAt")}).sort({createdAt:-1}).limit(1001).lean(),
  ReleaseDecision.find({...modelFilter,...dateFilter("createdAt")}).sort({createdAt:-1}).limit(1001).lean(),
  StoredArtifact.find({...modelFilter,...dateFilter("createdAt")}).select("-objectKey").sort({createdAt:-1}).limit(1001).lean(),
  MonitoringObservation.find({...modelFilter,...dateFilter("observedAt")}).sort({observedAt:-1}).limit(1001).lean(),
  ModelIncident.find({...modelFilter,...dateFilter("detectedAt")}).sort({detectedAt:-1}).limit(1001).lean(),
  ModelIncidentEvent.find({organization,...(input.modelId?{governanceModel:input.modelId}:{}),...dateFilter("occurredAt")}).sort({occurredAt:-1}).limit(1001).lean()
 ]);
 const rawData={models,versions,auditEvents,evaluations,risks,securityReviews,releases,artifacts,observations,incidents,incidentEvents};
 const truncatedCollections=Object.entries(rawData).filter(([,items])=>items.length>1000).map(([key])=>key);
 const data=Object.fromEntries(Object.entries(rawData).map(([key,items])=>[key,items.slice(0,1000)])) as typeof rawData;
 const records=Object.fromEntries(Object.entries(data).map(([key,value])=>[key,asPlain(value)]));
 const counts=Object.fromEntries(Object.entries(data).map(([key,value])=>[key,value.length]));
 const manifest={schemaVersion:"1.0",organizationId:String(organization),generatedAt:new Date().toISOString(),period:{from:from.toISOString(),to:to.toISOString()},modelId:input.modelId??null,counts,limits:{maxRecordsPerCollection:1000},truncatedCollections,data:records};
 const canonical=JSON.stringify(manifest),sha256=createHash("sha256").update(canonical).digest("hex");
 if(input.format==="csv"){
  const rows=[
   ...data.auditEvents.map(x=>({recordType:"audit",recordId:safeId(x._id),modelId:safeId(x.governanceModel),occurredAt:x.occurredAt,actorId:safeId(x.actor),action:x.action,summary:x.summary,details:{versionId:safeId(x.version)}})),
   ...data.evaluations.map(x=>({recordType:"evaluation",recordId:safeId(x._id),modelId:safeId(x.governanceModel),occurredAt:x.createdAt,actorId:safeId(x.submittedBy),action:x.evaluationType,summary:x.methodology,details:{modelVersionId:safeId(x.modelVersion),datasetVersionId:safeId(x.datasetVersion),metrics:asPlain(x.metrics),evidenceDigest:x.evidenceDigest}})),
   ...data.risks.map(x=>({recordType:"risk_assessment",recordId:safeId(x._id),modelId:safeId(x.governanceModel),occurredAt:x.createdAt,actorId:safeId(x.reviewedBy),action:x.decision,summary:x.rationale,details:{category:x.category,score:x.score,riskBand:x.riskBand,controls:asPlain(x.controls)}})),
   ...data.securityReviews.map(x=>({recordType:"security_review",recordId:safeId(x._id),modelId:safeId(x.governanceModel),occurredAt:x.createdAt,actorId:safeId(x.reviewedBy),action:x.outcome,summary:x.summary,details:{domain:x.domain,findings:asPlain(x.findings)}})),
   ...data.artifacts.map(x=>({recordType:"artifact",recordId:safeId(x._id),modelId:safeId(x.governanceModel),occurredAt:x.createdAt,actorId:safeId(x.createdBy),action:x.status,summary:x.originalFilename,details:{category:x.category,contentType:x.contentType,sizeBytes:x.sizeBytes,sha256:x.sha256}})),
   ...data.releases.map(x=>({recordType:"release_decision",recordId:safeId(x._id),modelId:safeId(x.governanceModel),occurredAt:x.createdAt,actorId:safeId(x.approvedBy),action:x.decision,summary:x.rationale,details:{checks:asPlain(x.checks),riskAssessmentIds:asPlain(x.riskAssessments)}})),
   ...data.observations.map(x=>({recordType:"monitoring_observation",recordId:safeId(x._id),modelId:safeId(x.governanceModel),occurredAt:x.observedAt,actorId:safeId(x.recordedBy),action:x.observationType,summary:x.summary,details:{severity:x.severity,source:x.source,metrics:asPlain(x.metrics)}})),
   ...data.incidents.map(x=>({recordType:"incident",recordId:safeId(x._id),modelId:safeId(x.governanceModel),occurredAt:x.detectedAt,actorId:safeId(x.reportedBy),action:x.status,summary:x.title,details:{severity:x.severity,category:x.category,impactSummary:x.impactSummary}})),
   ...data.incidentEvents.map(x=>({recordType:"incident_event",recordId:safeId(x._id),modelId:safeId(x.governanceModel),occurredAt:x.occurredAt,actorId:safeId(x.actor),action:x.action,summary:x.note,details:{incidentId:safeId(x.incident),fromStatus:x.fromStatus,toStatus:x.toStatus}}))
  ].sort((a,b)=>new Date(String(b.occurredAt)).getTime()-new Date(String(a.occurredAt)).getTime());
  const content=csv(rows),csvSha256=createHash("sha256").update(content).digest("hex");
  res.setHeader("Content-Type","text/csv; charset=utf-8");res.setHeader("Content-Disposition",'attachment; filename="modelguard-governance-report.csv"');res.setHeader("X-Report-SHA256",csvSha256);res.setHeader("X-Report-Record-Count",String(rows.length));res.status(200).send(content);return;
 }
 res.setHeader("X-Report-SHA256",sha256);res.setHeader("Content-Disposition",'attachment; filename="modelguard-governance-export.json"');res.status(200).json({...manifest,integrity:{algorithm:"SHA-256",digest:sha256,canonicalization:"UTF-8 JSON.stringify of manifest before integrity field"}});
}));
