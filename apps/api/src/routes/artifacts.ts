import {Router} from "express";import mongoose from "mongoose";import {randomUUID} from "node:crypto";import {z} from "zod";
import {asyncHandler,HttpError} from "../lib/http.js";import {withMongoTransaction} from "../lib/mongoTransaction.js";
import {authenticate,requireOrganizationMembership,requirePermission} from "../middleware/auth.js";
import {GovernanceModel} from "../models/GovernanceModel.js";import {ModelVersion} from "../models/ModelVersion.js";import {EvaluationEvidence} from "../models/EvaluationEvidence.js";import {StoredArtifact,ARTIFACT_CATEGORIES} from "../models/StoredArtifact.js";import {ModelAuditEvent} from "../models/ModelAuditEvent.js";
import {artifactStorageConfig,createArtifactUploadUrl,createArtifactDownloadUrl,headArtifactObject,artifactHeadMatches} from "../services/artifactStorage.js";
import {env} from "../config/env.js";
export const artifactsRouter=Router();artifactsRouter.use(authenticate);artifactsRouter.use("/:organizationId",requireOrganizationMembership);
const orgId=(req:import("express").Request)=>req.membership!.organization;
const assertOrg=(req:import("express").Request)=>{if(String(orgId(req))!==req.params.organizationId)throw new HttpError(404,"ORGANIZATION_NOT_FOUND","The requested organization was not found.");};
const allowedTypes=["application/pdf","application/json","text/plain","text/csv","image/png","image/jpeg","image/webp","application/zip","application/vnd.apache.parquet"] as const;
const uploadInput=z.object({modelVersionId:z.string().refine(mongoose.isValidObjectId).optional(),evaluationId:z.string().refine(mongoose.isValidObjectId).optional(),category:z.enum(ARTIFACT_CATEGORIES),filename:z.string().trim().min(1).max(240),contentType:z.enum(allowedTypes),sizeBytes:z.number().int().min(1).max(env.ARTIFACT_MAX_UPLOAD_BYTES),sha256:z.string().regex(/^[a-fA-F0-9]{64}$/)});
const pageInput=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25)});
const safeArtifact=(a:Record<string,any>)=>({id:String(a._id),modelVersionId:a.modelVersion?String(a.modelVersion):undefined,evaluationId:a.evaluation?String(a.evaluation):undefined,category:a.category,filename:a.originalFilename,contentType:a.contentType,sizeBytes:a.sizeBytes,sha256:a.sha256,status:a.status,uploadExpiresAt:a.uploadExpiresAt,completedAt:a.completedAt,createdAt:a.createdAt});
const requireStorage=()=>{const config=artifactStorageConfig();if(!config)throw new HttpError(503,"ARTIFACT_STORAGE_UNAVAILABLE","Artifact storage is not configured. Configure the S3-compatible storage credentials before uploading or downloading artifacts.");return config;};
artifactsRouter.post("/:organizationId/models/:modelId/artifacts/upload-intents",requirePermission("artifacts:manage"),asyncHandler(async(req,res)=>{
 assertOrg(req);const config=requireStorage();if(!mongoose.isValidObjectId(req.params.modelId))throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");
 const input=uploadInput.parse(req.body),model=await GovernanceModel.findOne({_id:req.params.modelId,organization:orgId(req)}).select("_id status");
 if(!model)throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");if(model.status==="archived")throw new HttpError(409,"MODEL_ARCHIVED","Archived models cannot receive artifacts.");
 let versionId:mongoose.Types.ObjectId|undefined,evaluationId:mongoose.Types.ObjectId|undefined;
 if(input.modelVersionId){const version=await ModelVersion.findOne({_id:input.modelVersionId,organization:orgId(req),governanceModel:model._id}).select("_id");if(!version)throw new HttpError(400,"MODEL_VERSION_NOT_FOUND","The selected version does not belong to this model and organization.");versionId=version._id;}
 if(input.evaluationId){const evaluation=await EvaluationEvidence.findOne({_id:input.evaluationId,organization:orgId(req),governanceModel:model._id}).select("_id modelVersion");if(!evaluation)throw new HttpError(404,"EVALUATION_NOT_FOUND","The evaluation record was not found in this organization.");if(versionId&&String(versionId)!==String(evaluation.modelVersion))throw new HttpError(400,"ARTIFACT_VERSION_MISMATCH","The artifact version must match the linked evaluation.");versionId=evaluation.modelVersion;evaluationId=evaluation._id;}
 const filename=input.filename.split(/[\\/]/).pop()!.replace(/[^a-zA-Z0-9._ -]/g,"_").slice(0,160);if(!filename||filename==="."||filename==="..")throw new HttpError(400,"INVALID_FILENAME","Provide a safe filename.");
 const objectKey=String(orgId(req))+"/"+String(model._id)+"/"+randomUUID(),uploadExpiresAt=new Date(Date.now()+config.ttlSeconds*1000);
 const artifact=await withMongoTransaction(async(session)=>{const record=new StoredArtifact({organization:orgId(req),governanceModel:model._id,modelVersion:versionId,evaluation:evaluationId,category:input.category,originalFilename:filename,contentType:input.contentType,sizeBytes:input.sizeBytes,sha256:input.sha256.toLowerCase(),objectKey,status:"pending",uploadExpiresAt,createdBy:req.authUser!._id});await record.save({session});await ModelAuditEvent.create([{organization:orgId(req),governanceModel:model._id,version:versionId,action:"artifact_upload_initiated",actor:req.authUser!._id,summary:"Artifact upload initiated ("+input.category+")"}],{session});return record;});
 const upload=createArtifactUploadUrl(config,objectKey,input.contentType,input.sha256.toLowerCase());
 res.status(201).json({artifact:safeArtifact(artifact.toObject()),upload:{method:"PUT",url:upload.url,headers:upload.headers,expiresAt:upload.expiresAt}});
}));
artifactsRouter.get("/:organizationId/models/:modelId/artifacts",requirePermission("artifacts:read"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!mongoose.isValidObjectId(req.params.modelId))throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");const model=await GovernanceModel.findOne({_id:req.params.modelId,organization:orgId(req)}).select("_id");if(!model)throw new HttpError(404,"MODEL_NOT_FOUND","The model was not found.");
 const q=pageInput.parse(req.query),filter={organization:orgId(req),governanceModel:model._id};const [items,total]=await Promise.all([StoredArtifact.find(filter).sort({createdAt:-1}).skip((q.page-1)*q.limit).limit(q.limit).lean(),StoredArtifact.countDocuments(filter)]);
 res.json({artifacts:items.map(a=>safeArtifact(a as Record<string,any>)),page:q.page,limit:q.limit,total,pages:Math.ceil(total/q.limit)});
}));
artifactsRouter.post("/:organizationId/models/:modelId/artifacts/:artifactId/complete",requirePermission("artifacts:manage"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!mongoose.isValidObjectId(req.params.modelId)||!mongoose.isValidObjectId(req.params.artifactId))throw new HttpError(404,"ARTIFACT_NOT_FOUND","The artifact was not found.");const config=requireStorage();
 const artifact=await StoredArtifact.findOne({_id:req.params.artifactId,organization:orgId(req),governanceModel:req.params.modelId});if(!artifact)throw new HttpError(404,"ARTIFACT_NOT_FOUND","The artifact was not found.");
 if(artifact.status==="available"){res.json({artifact:safeArtifact(artifact.toObject())});return;}
 if(artifact.status!=="pending")throw new HttpError(409,"ARTIFACT_NOT_PENDING","This artifact is not awaiting upload.");
 if(artifact.uploadExpiresAt<=new Date()){artifact.status="expired";await artifact.save();throw new HttpError(410,"UPLOAD_INTENT_EXPIRED","The upload intent has expired; create a new upload intent.");}
 const head=await headArtifactObject(config,artifact.objectKey);if(!artifactHeadMatches(head,{sizeBytes:artifact.sizeBytes,contentType:artifact.contentType,sha256:artifact.sha256}))throw new HttpError(409,"ARTIFACT_UPLOAD_NOT_VERIFIED","The stored object is missing or its size, content type or SHA-256 metadata does not match the upload intent.");
 await withMongoTransaction(async(session)=>{artifact.status="available";artifact.completedAt=new Date();await artifact.save({session});await ModelAuditEvent.create([{organization:orgId(req),governanceModel:artifact.governanceModel,version:artifact.modelVersion,action:"artifact_registered",actor:req.authUser!._id,summary:"Artifact upload verified and registered ("+artifact.category+")"}],{session});});
 res.json({artifact:safeArtifact(artifact.toObject())});
}));
artifactsRouter.get("/:organizationId/models/:modelId/artifacts/:artifactId/download",requirePermission("artifacts:read"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!mongoose.isValidObjectId(req.params.modelId)||!mongoose.isValidObjectId(req.params.artifactId))throw new HttpError(404,"ARTIFACT_NOT_FOUND","The artifact was not found.");const config=requireStorage();
 const artifact=await StoredArtifact.findOne({_id:req.params.artifactId,organization:orgId(req),governanceModel:req.params.modelId}).select("+objectKey");if(!artifact||artifact.status!=="available")throw new HttpError(404,"ARTIFACT_NOT_FOUND","The available artifact was not found.");
 res.json({download:{method:"GET",url:createArtifactDownloadUrl(config,artifact.objectKey),expiresInSeconds:config.ttlSeconds}});
}));
