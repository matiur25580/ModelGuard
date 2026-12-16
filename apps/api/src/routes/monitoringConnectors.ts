import {Router} from "express";
import mongoose from "mongoose";
import {createHash,randomBytes} from "node:crypto";
import {z} from "zod";
import {asyncHandler,HttpError} from "../lib/http.js";
import {withMongoTransaction} from "../lib/mongoTransaction.js";
import {authenticate,requireOrganizationMembership,requirePermission} from "../middleware/auth.js";
import {GovernanceModel} from "../models/GovernanceModel.js";
import {ModelVersion} from "../models/ModelVersion.js";
import {ModelAuditEvent} from "../models/ModelAuditEvent.js";
import {MonitoringObservation,ModelIncident,ModelIncidentEvent,OBSERVATION_TYPES,OBSERVATION_SEVERITIES} from "../models/Operations.js";
import {MonitoringConnector,MonitoringIngestionEvent,MonitoringAlertRule,MonitoringAlert,ALERT_OPERATORS} from "../models/MonitoringConnectors.js";
import {createIncidentSlaAndNotifications} from "../services/incidentNotifications.js";
export const monitoringConnectorsRouter=Router();
export const monitoringIngestRouter=Router();
monitoringConnectorsRouter.use(authenticate);
monitoringConnectorsRouter.use("/:organizationId",requireOrganizationMembership);
const orgId=(req:import("express").Request)=>req.membership!.organization;
const assertOrg=(req:import("express").Request)=>{if(String(orgId(req))!==req.params.organizationId)throw new HttpError(404,"ORGANIZATION_NOT_FOUND","The requested organization was not found.");};
const pageInput=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25)});
const connectorInput=z.object({name:z.string().trim().min(3).max(120),sourceSystem:z.string().trim().toLowerCase().min(2).max(80).regex(/^[a-z0-9][a-z0-9._-]{1,79}$/),modelVersionId:z.string().refine(mongoose.isValidObjectId)});
const ruleInput=z.object({name:z.string().trim().min(3).max(120),metricKey:z.string().trim().regex(/^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$/),operator:z.enum(ALERT_OPERATORS),threshold:z.number().finite().min(-1000000000).max(1000000000),severity:z.enum(["low","moderate","high","critical"])});
const evaluate=(operator:string,value:number,threshold:number)=>operator==="gt"?value>threshold:operator==="gte"?value>=threshold:operator==="lt"?value<threshold:value<=threshold;
const digest=(input:Record<string,any>)=>createHash("sha256").update(JSON.stringify({...input,metrics:Object.fromEntries(Object.entries(input.metrics as Record<string,number>).sort(([a],[b])=>a.localeCompare(b)))})).digest("hex");
const safeConnector=(x:any)=>({id:String(x._id),name:x.name,sourceSystem:x.sourceSystem,status:x.status,modelVersionId:String(x.modelVersion),lastReceivedAt:x.lastReceivedAt,createdAt:x.createdAt});
monitoringConnectorsRouter.post("/:organizationId/models/:modelId/monitoring-connectors",requirePermission("monitoring:write"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!mongoose.isValidObjectId(req.params.modelId))throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");
 const input=connectorInput.parse(req.body),model=await GovernanceModel.findOne({_id:req.params.modelId,organization:orgId(req)}).select("_id");
 if(!model)throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");
 const version=await ModelVersion.findOne({_id:input.modelVersionId,organization:orgId(req),governanceModel:model._id}).select("_id");
 if(!version)throw new HttpError(400,"MODEL_VERSION_NOT_FOUND","The selected version does not belong to this model and organization.");
 const secret=randomBytes(32).toString("base64url"),tokenHash=createHash("sha256").update(secret).digest("hex");
 const connector=await MonitoringConnector.create({organization:orgId(req),governanceModel:model._id,modelVersion:version._id,name:input.name,sourceSystem:input.sourceSystem,tokenHash,createdBy:req.authUser!._id});
 await ModelAuditEvent.create({organization:orgId(req),governanceModel:model._id,version:version._id,action:"monitoring_connector_created",actor:req.authUser!._id,summary:"Monitoring connector created for "+input.sourceSystem});
 res.status(201).json({connector:safeConnector(connector),ingestUrl:"/api/v1/monitoring-ingest/"+String(connector._id),secret,secretDelivery:"shown_once"});
}));
monitoringConnectorsRouter.get("/:organizationId/models/:modelId/monitoring-connectors",requirePermission("models:read"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!mongoose.isValidObjectId(req.params.modelId))throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");
 const model=await GovernanceModel.findOne({_id:req.params.modelId,organization:orgId(req)}).select("_id");if(!model)throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");
 const q=pageInput.parse(req.query),filter={organization:orgId(req),governanceModel:model._id};
 const [items,total]=await Promise.all([MonitoringConnector.find(filter).sort({createdAt:-1}).skip((q.page-1)*q.limit).limit(q.limit).lean(),MonitoringConnector.countDocuments(filter)]);
 res.json({connectors:items.map(safeConnector),page:q.page,limit:q.limit,total,pages:Math.ceil(total/q.limit)});
}));
monitoringConnectorsRouter.patch("/:organizationId/monitoring-connectors/:connectorId/revoke",requirePermission("monitoring:write"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!mongoose.isValidObjectId(req.params.connectorId))throw new HttpError(404,"CONNECTOR_NOT_FOUND","The connector was not found.");
 const connector=await MonitoringConnector.findOneAndUpdate({_id:req.params.connectorId,organization:orgId(req),status:"active"},{$set:{status:"revoked"}},{new:true,runValidators:true});
 if(!connector)throw new HttpError(404,"CONNECTOR_NOT_FOUND","The active connector was not found.");
 await ModelAuditEvent.create({organization:orgId(req),governanceModel:connector.governanceModel,version:connector.modelVersion,action:"monitoring_connector_revoked",actor:req.authUser!._id,summary:"Monitoring connector revoked: "+connector.name});
 res.json({connector:safeConnector(connector)});
}));
monitoringConnectorsRouter.post("/:organizationId/models/:modelId/monitoring-alert-rules",requirePermission("monitoring:write"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!mongoose.isValidObjectId(req.params.modelId))throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");
 const input=ruleInput.parse(req.body),model=await GovernanceModel.findOne({_id:req.params.modelId,organization:orgId(req)}).select("_id");
 if(!model)throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");
 const rule=await MonitoringAlertRule.create({organization:orgId(req),governanceModel:model._id,...input,createdBy:req.authUser!._id});
 await ModelAuditEvent.create({organization:orgId(req),governanceModel:model._id,action:"monitoring_alert_rule_created",actor:req.authUser!._id,summary:"Monitoring alert rule created: "+rule.name});
 res.status(201).json({rule:{id:String(rule._id),name:rule.name,metricKey:rule.metricKey,operator:rule.operator,threshold:rule.threshold,severity:rule.severity,enabled:rule.enabled,createdAt:rule.createdAt}});
}));
monitoringConnectorsRouter.get("/:organizationId/models/:modelId/monitoring-alert-rules",requirePermission("models:read"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!mongoose.isValidObjectId(req.params.modelId))throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");
 const model=await GovernanceModel.findOne({_id:req.params.modelId,organization:orgId(req)}).select("_id");if(!model)throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");
 const rules=await MonitoringAlertRule.find({organization:orgId(req),governanceModel:model._id}).sort({createdAt:-1}).lean();
 res.json({rules:rules.map(x=>({id:String(x._id),name:x.name,metricKey:x.metricKey,operator:x.operator,threshold:x.threshold,severity:x.severity,enabled:x.enabled,createdAt:x.createdAt}))});
}));
monitoringConnectorsRouter.patch("/:organizationId/models/:modelId/monitoring-alert-rules/:ruleId",requirePermission("monitoring:write"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!mongoose.isValidObjectId(req.params.modelId)||!mongoose.isValidObjectId(req.params.ruleId))throw new HttpError(404,"ALERT_RULE_NOT_FOUND","The alert rule was not found.");
 const enabled=z.object({enabled:z.boolean()}).parse(req.body).enabled;
 const rule=await MonitoringAlertRule.findOneAndUpdate({_id:req.params.ruleId,organization:orgId(req),governanceModel:req.params.modelId},{$set:{enabled}},{new:true,runValidators:true});
 if(!rule)throw new HttpError(404,"ALERT_RULE_NOT_FOUND","The alert rule was not found.");
 res.json({rule:{id:String(rule._id),enabled:rule.enabled}});
}));
monitoringConnectorsRouter.get("/:organizationId/models/:modelId/monitoring-alerts",requirePermission("models:read"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!mongoose.isValidObjectId(req.params.modelId))throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");
 const model=await GovernanceModel.findOne({_id:req.params.modelId,organization:orgId(req)}).select("_id");if(!model)throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");
 const q=pageInput.parse(req.query),filter={organization:orgId(req),governanceModel:model._id};
 const [items,total]=await Promise.all([MonitoringAlert.find(filter).sort({triggeredAt:-1}).skip((q.page-1)*q.limit).limit(q.limit).lean(),MonitoringAlert.countDocuments(filter)]);
 res.json({alerts:items.map(x=>({id:String(x._id),ruleId:String(x.rule),observationId:String(x.observation),incidentId:String(x.incident),sourceEventId:x.sourceEventId,metricKey:x.metricKey,operator:x.operator,threshold:x.threshold,observedValue:x.observedValue,severity:x.severity,triggeredAt:x.triggeredAt})),page:q.page,limit:q.limit,total,pages:Math.ceil(total/q.limit)});
}));
const ingestInput=z.object({eventId:z.string().trim().min(1).max(160),observationType:z.enum(OBSERVATION_TYPES),severity:z.enum(OBSERVATION_SEVERITIES),observedAt:z.coerce.date().optional(),summary:z.string().trim().min(10).max(1600),metrics:z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$/),z.number().finite().min(-1000000000).max(1000000000)).refine(v=>Object.keys(v).length>0&&Object.keys(v).length<=100)});
monitoringIngestRouter.post("/:connectorId",asyncHandler(async(req,res)=>{
 if(!mongoose.isValidObjectId(req.params.connectorId))throw new HttpError(404,"CONNECTOR_NOT_FOUND","The connector was not found.");
 const header=req.get("authorization");if(!header?.startsWith("Bearer "))throw new HttpError(401,"CONNECTOR_AUTHENTICATION_REQUIRED","A connector bearer secret is required.");
 const tokenHash=createHash("sha256").update(header.slice(7)).digest("hex");
 const connector=await MonitoringConnector.findOne({_id:req.params.connectorId,tokenHash,status:"active"}).select("+tokenHash");
 if(!connector)throw new HttpError(401,"INVALID_CONNECTOR_SECRET","The connector secret is invalid or revoked.");
 const input=ingestInput.parse(req.body),payloadDigest=digest(input);
 const previous=await MonitoringIngestionEvent.findOne({connector:connector._id,eventId:input.eventId});
 if(previous){if(previous.payloadDigest!==payloadDigest)throw new HttpError(409,"MONITORING_EVENT_CONFLICT","This connector event ID was already used with a different payload.");res.status(200).json({duplicate:true,observationId:String(previous.observation),alerts:[]});return;}
 const model=await GovernanceModel.findOne({_id:connector.governanceModel,organization:connector.organization}).select("_id status");
 if(!model||model.status==="archived")throw new HttpError(409,"MODEL_UNAVAILABLE","The connector model is unavailable for monitoring ingestion.");
 const version=await ModelVersion.findOne({_id:connector.modelVersion,organization:connector.organization,governanceModel:model._id}).select("_id");
 if(!version)throw new HttpError(409,"MODEL_VERSION_UNAVAILABLE","The connector model version is unavailable.");
 const rules=await MonitoringAlertRule.find({organization:connector.organization,governanceModel:model._id,enabled:true}).lean();
 const metricEntries=Object.entries(input.metrics),matched=rules.flatMap(rule=>{const value=input.metrics[rule.metricKey];return typeof value==="number"&&evaluate(rule.operator,value,rule.threshold)?[{rule,value}]:[];});
 const result=await withMongoTransaction(async(session)=>{
  const observation=new MonitoringObservation({organization:connector.organization,governanceModel:model._id,modelVersion:version._id,observationType:input.observationType,severity:input.severity,source:connector.sourceSystem,observedAt:input.observedAt||new Date(),summary:input.summary,metrics:input.metrics,recordedBy:connector.createdBy});
  await observation.save({session});
  await MonitoringIngestionEvent.create([{organization:connector.organization,governanceModel:model._id,connector:connector._id,eventId:input.eventId,payloadDigest,observation:observation._id}],{session});
  const alerts=[];
  for(const match of matched){
   const rule=match.rule;
   const category=input.observationType==="drift"?"drift":input.observationType==="performance"?"performance":input.observationType==="data_quality"?"data_quality":input.observationType==="availability"?"availability":"safety";
   const incident=new ModelIncident({organization:connector.organization,governanceModel:model._id,observation:observation._id,category,severity:rule.severity,status:"open",title:"Automated monitoring alert: "+rule.name,description:"Monitoring metric "+rule.metricKey+" crossed the configured threshold. "+input.summary,impactSummary:"The configured monitoring rule was triggered. Human review is required to assess operational impact and determine next steps.",source:"connector:"+connector.sourceSystem,detectedAt:input.observedAt||new Date(),reportedBy:connector.createdBy});
   await incident.save({session});
   await ModelIncidentEvent.create([{organization:connector.organization,governanceModel:model._id,incident:incident._id,action:"created",toStatus:"open",note:"Incident automatically created by monitoring alert rule "+rule.name,actor:connector.createdBy}],{session});await createIncidentSlaAndNotifications({organization:connector.organization,governanceModel:model._id,incident:incident._id,severity:incident.severity,detectedAt:incident.detectedAt,actor:connector.createdBy,title:incident.title,session});
   const alert=new MonitoringAlert({organization:connector.organization,governanceModel:model._id,rule:rule._id,connector:connector._id,sourceEventId:input.eventId,observation:observation._id,incident:incident._id,metricKey:rule.metricKey,operator:rule.operator,threshold:rule.threshold,observedValue:match.value,severity:rule.severity});
   await alert.save({session});
   await ModelAuditEvent.create([{organization:connector.organization,governanceModel:model._id,action:"monitoring_alert_triggered",actor:connector.createdBy,summary:"Monitoring alert triggered: "+rule.name}],{session});
   alerts.push({id:String(alert._id),incidentId:String(incident._id),ruleName:rule.name,metricKey:rule.metricKey,observedValue:match.value,severity:rule.severity});
  }
  await connector.updateOne({$set:{lastReceivedAt:new Date()}},{session});
  await ModelAuditEvent.create([{organization:connector.organization,governanceModel:model._id,version:version._id,action:"monitoring_observation_recorded",actor:connector.createdBy,summary:"Monitoring observation ingested from "+connector.sourceSystem}],{session});
  return {observationId:String(observation._id),alerts};
 });
 res.status(201).json({duplicate:false,...result});
}));
