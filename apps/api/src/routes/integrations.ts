import {Router} from "express";
import mongoose from "mongoose";
import {createHash,randomBytes,timingSafeEqual} from "node:crypto";
import {z} from "zod";
import {asyncHandler,HttpError} from "../lib/http.js";
import {authenticate,requireOrganizationMembership,requirePermission} from "../middleware/auth.js";
import {IntegrationCredential,IntegrationEvent,INTEGRATION_EVENT_TYPES} from "../models/Integration.js";
import {ModelAuditEvent} from "../models/ModelAuditEvent.js";

export const integrationsRouter=Router();
export const integrationIngestRouter=Router();
integrationsRouter.use(authenticate);
integrationsRouter.use("/:organizationId",requireOrganizationMembership);
const orgId=(req:import("express").Request)=>req.membership!.organization;
const assertOrg=(req:import("express").Request)=>{if(String(orgId(req))!==req.params.organizationId)throw new HttpError(404,"ORGANIZATION_NOT_FOUND","The requested organization was not found.");};
const createInput=z.object({name:z.string().trim().min(3).max(120),expiresInDays:z.number().int().min(1).max(365).default(90)});
const eventInput=z.object({eventType:z.enum(INTEGRATION_EVENT_TYPES),externalEventId:z.string().trim().min(1).max(160),occurredAt:z.coerce.date().optional(),payload:z.record(z.unknown()).refine(v=>Object.keys(v).length<=50)});
const digest=(value:unknown)=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const safeCredential=(x:any)=>({id:String(x._id),name:x.name,keyPrefix:x.keyPrefix,scopes:x.scopes,status:x.status,expiresAt:x.expiresAt,lastUsedAt:x.lastUsedAt,createdAt:x.createdAt});

integrationsRouter.post("/:organizationId/integration-credentials",requirePermission("integrations:manage"),asyncHandler(async(req,res)=>{
 assertOrg(req);const input=createInput.parse(req.body),secret="mg_int_"+randomBytes(32).toString("base64url");
 const tokenHash=createHash("sha256").update(secret).digest("hex"),expiresAt=new Date(Date.now()+input.expiresInDays*86400000);
 const credential=await IntegrationCredential.create({organization:orgId(req),name:input.name,keyPrefix:secret.slice(0,15),tokenHash,scopes:["events:ingest"],expiresAt,createdBy:req.authUser!._id});
 await ModelAuditEvent.create({organization:orgId(req),governanceModel:new mongoose.Types.ObjectId("000000000000000000000000"),action:"integration_credential_created",actor:req.authUser!._id,summary:"Integration credential created: "+input.name});
 res.status(201).json({credential:safeCredential(credential),secret,secretDelivery:"shown_once"});
}));
integrationsRouter.get("/:organizationId/integration-credentials",requirePermission("integrations:manage"),asyncHandler(async(req,res)=>{
 assertOrg(req);const items=await IntegrationCredential.find({organization:orgId(req)}).sort({createdAt:-1}).limit(100).lean();res.json({credentials:items.map(safeCredential)});
}));
integrationsRouter.patch("/:organizationId/integration-credentials/:credentialId/revoke",requirePermission("integrations:manage"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!mongoose.isValidObjectId(req.params.credentialId))throw new HttpError(404,"INTEGRATION_CREDENTIAL_NOT_FOUND","The integration credential was not found.");
 const credential=await IntegrationCredential.findOneAndUpdate({_id:req.params.credentialId,organization:orgId(req),status:"active"},{$set:{status:"revoked",revokedAt:new Date()}},{new:true,runValidators:true});
 if(!credential)throw new HttpError(404,"INTEGRATION_CREDENTIAL_NOT_FOUND","The active integration credential was not found.");
 await ModelAuditEvent.create({organization:orgId(req),governanceModel:new mongoose.Types.ObjectId("000000000000000000000000"),action:"integration_credential_revoked",actor:req.authUser!._id,summary:"Integration credential revoked: "+credential.name});
 res.json({credential:safeCredential(credential)});
}));

integrationIngestRouter.post("/:credentialId/events",asyncHandler(async(req,res)=>{
 if(!mongoose.isValidObjectId(req.params.credentialId))throw new HttpError(401,"INVALID_INTEGRATION_CREDENTIAL","The integration credential is invalid.");
 const header=req.get("authorization")??"",secret=header.startsWith("Bearer ")?header.slice(7):"";
 if(!secret.startsWith("mg_int_"))throw new HttpError(401,"INTEGRATION_AUTHENTICATION_REQUIRED","A valid integration bearer key is required.");
 const tokenHash=createHash("sha256").update(secret).digest("hex");
 const credential=await IntegrationCredential.findOne({_id:req.params.credentialId,tokenHash,status:"active",expiresAt:{$gt:new Date()}}).select("+tokenHash");
 if(!credential||!credential.scopes.includes("events:ingest"))throw new HttpError(401,"INVALID_INTEGRATION_CREDENTIAL","The integration credential is invalid or expired.");
 const input=eventInput.parse(req.body),payloadDigest=digest({...input,occurredAt:input.occurredAt?.toISOString()});
 const existing=await IntegrationEvent.findOne({credential:credential._id,externalEventId:input.externalEventId});
 if(existing){if(existing.payloadDigest!==payloadDigest)throw new HttpError(409,"INTEGRATION_EVENT_CONFLICT","The external event ID was already used with a different payload.");res.status(200).json({duplicate:true,event:{id:String(existing._id),eventType:existing.eventType,receivedAt:existing.receivedAt}});return;}
 const event=await IntegrationEvent.create({organization:credential.organization,credential:credential._id,eventType:input.eventType,externalEventId:input.externalEventId,payloadDigest,payload:input.payload,occurredAt:input.occurredAt??new Date()});
 await IntegrationCredential.updateOne({_id:credential._id},{$set:{lastUsedAt:new Date()}});
 res.status(201).json({duplicate:false,event:{id:String(event._id),eventType:event.eventType,receivedAt:event.receivedAt}});
}));
