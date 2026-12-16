import {Router} from "express";
import mongoose from "mongoose";
import {z} from "zod";
import {asyncHandler,HttpError} from "../lib/http.js";
import {authenticate,requireOrganizationMembership,requirePermission} from "../middleware/auth.js";
import {GovernanceModel} from "../models/GovernanceModel.js";
import {ModelIncident} from "../models/Operations.js";
import {IncidentNotification,IncidentNotificationPolicy,IncidentSla,IncidentSlaEvent,NOTIFICATION_ROLES} from "../models/IncidentNotifications.js";
import {ModelAuditEvent} from "../models/ModelAuditEvent.js";

export const incidentNotificationsRouter=Router();
incidentNotificationsRouter.use(authenticate);
incidentNotificationsRouter.use("/:organizationId",requireOrganizationMembership);
const orgId=(req:import("express").Request)=>req.membership!.organization;
const assertOrg=(req:import("express").Request)=>{if(String(orgId(req))!==req.params.organizationId)throw new HttpError(404,"ORGANIZATION_NOT_FOUND","The requested organization was not found.");};
const pageInput=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25)});
const policyInput=z.object({
 enabled:z.boolean().default(true),
 acknowledgementMinutes:z.object({low:z.number().int().min(1).max(10080).optional(),moderate:z.number().int().min(1).max(10080).optional(),high:z.number().int().min(1).max(10080).optional(),critical:z.number().int().min(1).max(10080).optional()}).default({}),
 escalationIntervalMinutes:z.number().int().min(5).max(10080).default(60),
 maxEscalationLevels:z.number().int().min(1).max(10).default(3),
 notificationRoles:z.array(z.enum(NOTIFICATION_ROLES)).min(1).max(NOTIFICATION_ROLES.length).default(["owner","platform_administrator","model_owner"]),
 escalationRoles:z.array(z.enum(NOTIFICATION_ROLES)).min(1).max(NOTIFICATION_ROLES.length).default(["owner","platform_administrator","model_owner"])
});
async function modelFor(req:import("express").Request){
 if(!mongoose.isValidObjectId(req.params.modelId))throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");
 const model=await GovernanceModel.findOne({_id:req.params.modelId,organization:orgId(req)}).select("_id");
 if(!model)throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");
 return model;
}
incidentNotificationsRouter.get("/:organizationId/models/:modelId/incident-notification-policy",requirePermission("models:read"),asyncHandler(async(req,res)=>{
 assertOrg(req);const model=await modelFor(req);
 const policy:any=await IncidentNotificationPolicy.findOne({organization:orgId(req),governanceModel:model._id}).lean();
 res.json({policy:policy?{enabled:policy.enabled,acknowledgementMinutes:policy.acknowledgementMinutes,escalationIntervalMinutes:policy.escalationIntervalMinutes,maxEscalationLevels:policy.maxEscalationLevels,notificationRoles:policy.notificationRoles,escalationRoles:policy.escalationRoles}:null});
}));
incidentNotificationsRouter.put("/:organizationId/models/:modelId/incident-notification-policy",requirePermission("incidents:manage"),asyncHandler(async(req,res)=>{
 assertOrg(req);const model=await modelFor(req);const input=policyInput.parse(req.body);
 const policy=await IncidentNotificationPolicy.findOneAndUpdate({organization:orgId(req),governanceModel:model._id},{$set:input,$setOnInsert:{organization:orgId(req),governanceModel:model._id}},{upsert:true,new:true,runValidators:true,setDefaultsOnInsert:true});
 await ModelAuditEvent.create({organization:orgId(req),governanceModel:model._id,action:"incident_sla_policy_updated",actor:req.authUser!._id,summary:"Incident notification and SLA policy updated"});
 res.json({policy:{enabled:policy.enabled,acknowledgementMinutes:policy.acknowledgementMinutes,escalationIntervalMinutes:policy.escalationIntervalMinutes,maxEscalationLevels:policy.maxEscalationLevels,notificationRoles:policy.notificationRoles,escalationRoles:policy.escalationRoles,updatedAt:policy.updatedAt}});
}));
incidentNotificationsRouter.get("/:organizationId/incident-notifications",requirePermission("models:read"),asyncHandler(async(req,res)=>{
 assertOrg(req);const q=pageInput.parse(req.query),filter:Record<string,unknown>={organization:orgId(req),recipient:req.authUser!._id};
 if(req.query.unreadOnly==="true")filter.readAt={$exists:false};
 const [items,total,unread]=await Promise.all([
  IncidentNotification.find(filter).sort({createdAt:-1}).skip((q.page-1)*q.limit).limit(q.limit).populate("incident","title severity status").lean(),
  IncidentNotification.countDocuments(filter),
  IncidentNotification.countDocuments({organization:orgId(req),recipient:req.authUser!._id,readAt:{$exists:false}})
 ]);
 res.json({notifications:items.map(x=>({...x,id:String(x._id),organization:undefined,governanceModel:undefined,recipient:undefined,outbox:undefined,incident:x.incident})),unread,page:q.page,limit:q.limit,total,pages:Math.ceil(total/q.limit)});
}));
incidentNotificationsRouter.patch("/:organizationId/incident-notifications/:notificationId/read",requirePermission("models:read"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!mongoose.isValidObjectId(req.params.notificationId))throw new HttpError(404,"NOTIFICATION_NOT_FOUND","The notification was not found.");
 const notification=await IncidentNotification.findOneAndUpdate({_id:req.params.notificationId,organization:orgId(req),recipient:req.authUser!._id},{$set:{readAt:new Date()}},{new:true});
 if(!notification)throw new HttpError(404,"NOTIFICATION_NOT_FOUND","The notification was not found.");
 res.json({notification:{id:String(notification._id),readAt:notification.readAt}});
}));
incidentNotificationsRouter.get("/:organizationId/models/:modelId/incidents/:incidentId/sla",requirePermission("models:read"),asyncHandler(async(req,res)=>{
 assertOrg(req);const model=await modelFor(req);
 if(!mongoose.isValidObjectId(req.params.incidentId))throw new HttpError(404,"INCIDENT_NOT_FOUND","The incident was not found.");
 const incident=await ModelIncident.findOne({_id:req.params.incidentId,organization:orgId(req),governanceModel:model._id}).select("_id");
 if(!incident)throw new HttpError(404,"INCIDENT_NOT_FOUND","The incident was not found.");
 const sla:any=await IncidentSla.findOne({organization:orgId(req),governanceModel:model._id,incident:incident._id}).lean();const events:any[]=await IncidentSlaEvent.find({organization:orgId(req),incident:incident._id}).sort({occurredAt:1}).lean();
 res.json({sla:sla?{id:String(sla._id),severity:sla.severity,state:sla.state,detectedAt:sla.detectedAt,acknowledgementDueAt:sla.acknowledgementDueAt,acknowledgedAt:sla.acknowledgedAt,acknowledgedBy:sla.acknowledgedBy?String(sla.acknowledgedBy):undefined,breachedAt:sla.breachedAt,escalationLevel:sla.escalationLevel,nextEscalationAt:sla.nextEscalationAt}:null,events:events.map(x=>({...x,id:String(x._id),organization:undefined,governanceModel:undefined,incident:undefined,sla:undefined,actor:x.actor?String(x.actor):undefined}))});
}));
