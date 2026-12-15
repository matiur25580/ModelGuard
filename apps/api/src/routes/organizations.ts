import {Router} from "express";import {createHash,randomBytes} from "node:crypto";import mongoose from "mongoose";import {z} from "zod";import {OrganizationModel} from "../models/Organization.js";import {MembershipModel,ORGANIZATION_ROLES} from "../models/Membership.js";import {UserModel} from "../models/User.js";import {OrganizationInvitationModel} from "../models/OrganizationInvitation.js";import {asyncHandler,HttpError} from "../lib/http.js";import {withMongoTransaction} from "../lib/mongoTransaction.js";import {authenticate,requireOrganizationMembership,requirePermission} from "../middleware/auth.js";
export const organizationsRouter=Router();organizationsRouter.use(authenticate);const createSchema=z.object({name:z.string().trim().min(2).max(120),slug:z.string().trim().toLowerCase().min(3).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)});const memberSchema=z.object({email:z.string().trim().email().max(254),role:z.enum(ORGANIZATION_ROLES).default("ml_engineer")});const safeOrg=(o:{_id:unknown;name:string;slug:string;status:string})=>({id:String(o._id),name:o.name,slug:o.slug,status:o.status});
organizationsRouter.post("/",asyncHandler(async(req,res)=>{const input=createSchema.parse(req.body);let org;try{org=await withMongoTransaction(async(session)=>{const org=new OrganizationModel(input);await org.save({session});const membership=new MembershipModel({organization:org._id,user:req.authUser!._id,role:"owner",status:"active",createdBy:req.authUser!._id});await membership.save({session});return org;});}catch(e){if(typeof e==="object"&&e!==null&&"code"in e&&e.code===11000)throw new HttpError(409,"ORGANIZATION_SLUG_TAKEN","That organization URL is already in use.");throw e;}res.status(201).json({organization:safeOrg(org),role:"owner"});}));
organizationsRouter.get("/",asyncHandler(async(req,res)=>{const ms=await MembershipModel.find({user:req.authUser!._id,status:"active"}).populate("organization","name slug status").lean();res.json({organizations:ms.filter(m=>m.organization&&(m.organization as unknown as {status?:string}).status==="active").map(m=>{const o=m.organization as unknown as {_id:unknown;name:string;slug:string;status:string};return{...safeOrg(o),role:m.role,membershipId:String(m._id)};})});}));
organizationsRouter.get("/:organizationId",requireOrganizationMembership,requirePermission("organization:read"),asyncHandler(async(req,res)=>{const org=await OrganizationModel.findById(req.params.organizationId);if(!org)throw new HttpError(404,"ORGANIZATION_NOT_FOUND","The requested organization was not found.");res.json({organization:safeOrg(org),role:req.membership!.role});}));
organizationsRouter.get("/:organizationId/members",requireOrganizationMembership,requirePermission("members:read"),asyncHandler(async(req,res)=>{const ms=await MembershipModel.find({organization:req.params.organizationId}).populate("user","name email status").sort({createdAt:1}).lean();res.json({members:ms.filter(m=>m.user).map(m=>{const u=m.user as unknown as {_id:unknown;name:string;email:string;status:string};return{id:String(m._id),role:m.role,status:m.status,user:{id:String(u._id),name:u.name,email:u.email,status:u.status}};})});}));
organizationsRouter.post("/:organizationId/members",requireOrganizationMembership,requirePermission("members:manage"),asyncHandler(async(req,res)=>{const input=memberSchema.parse(req.body),actor=req.membership!.role;if(actor!=="owner"&&["owner","platform_administrator"].includes(input.role))throw new HttpError(403,"ROLE_ASSIGNMENT_FORBIDDEN","Only an owner can assign this role.");const user=await UserModel.findOne({email:input.email.toLowerCase(),status:"active"});if(!user)throw new HttpError(404,"ACTIVE_USER_NOT_FOUND","No active account exists for that email. Invitations are not enabled.");try{const m=await MembershipModel.create({organization:req.params.organizationId,user:user._id,role:input.role,status:"active",createdBy:req.authUser!._id});res.status(201).json({membership:{id:String(m._id),role:m.role,status:m.status,user:{id:String(user._id),name:user.name,email:user.email}}});}catch(e){if(typeof e==="object"&&e!==null&&"code"in e&&e.code===11000)throw new HttpError(409,"MEMBERSHIP_EXISTS","This user already has a membership in the organization.");throw e;}}));
organizationsRouter.patch("/:organizationId/members/:membershipId/suspend",requireOrganizationMembership,requirePermission("members:manage"),asyncHandler(async(req,res)=>{if(!mongoose.isValidObjectId(req.params.membershipId))throw new HttpError(404,"MEMBERSHIP_NOT_FOUND","The membership was not found.");const target=await MembershipModel.findOne({_id:req.params.membershipId,organization:req.params.organizationId,status:"active"});if(!target)throw new HttpError(404,"MEMBERSHIP_NOT_FOUND","The membership was not found.");if(String(target.user)===String(req.authUser!._id))throw new HttpError(409,"SELF_SUSPENSION_NOT_ALLOWED","You cannot suspend your own active membership.");if(target.role==="owner")throw new HttpError(409,"OWNER_TRANSFER_REQUIRED","Owner suspension is disabled until an ownership-transfer workflow exists.");if(target.role==="platform_administrator"&&req.membership!.role!=="owner")throw new HttpError(403,"OWNER_ACTION_REQUIRED","Only an owner can suspend a platform administrator.");target.status="suspended";await target.save();res.json({membership:{id:String(target._id),status:target.status}});}));

const invitationSchema=z.object({email:z.string().trim().email().max(254),role:z.enum(ORGANIZATION_ROLES).default("ml_engineer")});
const invitationHash=(token:string)=>createHash("sha256").update(token).digest("hex");
const newInvitationToken=()=>randomBytes(32).toString("base64url");
const safeInvitation=(i:{_id:unknown;email:string;role:string;status:string;expiresAt:Date;createdAt:Date})=>({id:String(i._id),email:i.email,role:i.role,status:i.status,expiresAt:i.expiresAt,createdAt:i.createdAt});
const privileged=(role:string)=>role==="owner"||role==="platform_administrator";
organizationsRouter.post("/:organizationId/invitations",requireOrganizationMembership,requirePermission("members:manage"),asyncHandler(async(req,res)=>{
 const input=invitationSchema.parse(req.body),actor=req.membership!.role,email=input.email.toLowerCase();
 if(privileged(input.role)&&actor!=="owner")throw new HttpError(403,"ROLE_ASSIGNMENT_FORBIDDEN","Only an owner can invite an owner or platform administrator.");
 const user=await UserModel.findOne({email,status:"active"}).select("_id");
 if(user&&await MembershipModel.exists({organization:req.params.organizationId,user:user._id}))throw new HttpError(409,"MEMBERSHIP_EXISTS","This user already belongs to the organization.");
 if(await OrganizationInvitationModel.exists({organization:req.params.organizationId,email,status:"pending",expiresAt:{$gt:new Date()}}))throw new HttpError(409,"INVITATION_ALREADY_PENDING","A valid invitation already exists for this email.");
 const token=newInvitationToken(),expiresAt=new Date(Date.now()+7*24*60*60*1000);
 const invitation=await OrganizationInvitationModel.create({organization:req.params.organizationId,email,role:input.role,tokenHash:invitationHash(token),status:"pending",expiresAt,createdBy:req.authUser!._id});
 res.status(201).json({invitation:safeInvitation(invitation),invitationToken:token,delivery:"manual"});
}));
organizationsRouter.get("/:organizationId/invitations",requireOrganizationMembership,requirePermission("members:read"),asyncHandler(async(req,res)=>{
 const page=Math.max(1,Number.parseInt(String(req.query.page??"1"),10)||1),limit=Math.min(100,Math.max(1,Number.parseInt(String(req.query.limit??"25"),10)||25)),filter={organization:req.params.organizationId};
 const [items,total]=await Promise.all([OrganizationInvitationModel.find(filter).sort({createdAt:-1}).skip((page-1)*limit).limit(limit).lean(),OrganizationInvitationModel.countDocuments(filter)]);
 res.json({invitations:items.map(i=>safeInvitation(i as never)),pagination:{page,limit,total,pages:Math.ceil(total/limit)}});
}));
organizationsRouter.post("/invitations/accept",asyncHandler(async(req,res)=>{
 const input=z.object({token:z.string().min(32).max(128)}).parse(req.body),invitation=await OrganizationInvitationModel.findOne({tokenHash:invitationHash(input.token),status:"pending",expiresAt:{$gt:new Date()}});
 if(!invitation)throw new HttpError(404,"INVITATION_INVALID_OR_EXPIRED","The invitation is invalid, expired, or no longer available.");
 const user=await UserModel.findOne({_id:req.authUser!._id,status:"active"}).select("_id email");
 if(!user||user.email.toLowerCase()!==invitation.email)throw new HttpError(403,"INVITATION_EMAIL_MISMATCH","Sign in with the email address that received this invitation.");
 try{await withMongoTransaction(async(session)=>{
  const claimed=await OrganizationInvitationModel.updateOne({_id:invitation._id,status:"pending",expiresAt:{$gt:new Date()}},{$set:{status:"accepted",acceptedBy:user._id,acceptedAt:new Date()}},{session});
  if(claimed.modifiedCount!==1)throw new HttpError(409,"INVITATION_ALREADY_USED","This invitation has already been used or revoked.");
  await MembershipModel.create([{organization:invitation.organization,user:user._id,role:invitation.role,status:"active",createdBy:invitation.createdBy}],{session});
 });}catch(e){if(e instanceof HttpError)throw e;if(typeof e==="object"&&e!==null&&"code"in e&&e.code===11000)throw new HttpError(409,"MEMBERSHIP_EXISTS","This user already has a membership in the organization.");throw e;}
 res.status(200).json({accepted:true,organizationId:String(invitation.organization),role:invitation.role});
}));
organizationsRouter.post("/:organizationId/invitations/:invitationId/resend",requireOrganizationMembership,requirePermission("members:manage"),asyncHandler(async(req,res)=>{
 if(!mongoose.isValidObjectId(req.params.invitationId))throw new HttpError(404,"INVITATION_NOT_FOUND","The invitation was not found.");
 const invitation=await OrganizationInvitationModel.findOne({_id:req.params.invitationId,organization:req.params.organizationId,status:"pending"});
 if(!invitation)throw new HttpError(404,"INVITATION_NOT_FOUND","The invitation was not found.");
 if(privileged(invitation.role)&&req.membership!.role!=="owner")throw new HttpError(403,"ROLE_ASSIGNMENT_FORBIDDEN","Only an owner can manage this privileged invitation.");
 const token=newInvitationToken();invitation.tokenHash=invitationHash(token);invitation.expiresAt=new Date(Date.now()+7*24*60*60*1000);await invitation.save();
 res.json({invitation:safeInvitation(invitation),invitationToken:token,delivery:"manual"});
}));
organizationsRouter.delete("/:organizationId/invitations/:invitationId",requireOrganizationMembership,requirePermission("members:manage"),asyncHandler(async(req,res)=>{
 if(!mongoose.isValidObjectId(req.params.invitationId))throw new HttpError(404,"INVITATION_NOT_FOUND","The invitation was not found.");
 const invitation=await OrganizationInvitationModel.findOne({_id:req.params.invitationId,organization:req.params.organizationId,status:"pending"});
 if(!invitation)throw new HttpError(404,"INVITATION_NOT_FOUND","The invitation was not found.");
 if(privileged(invitation.role)&&req.membership!.role!=="owner")throw new HttpError(403,"ROLE_ASSIGNMENT_FORBIDDEN","Only an owner can revoke this privileged invitation.");
 invitation.status="revoked";invitation.revokedAt=new Date();invitation.revokedBy=req.authUser!._id;await invitation.save();res.json({revoked:true});
}));
organizationsRouter.patch("/:organizationId/members/:membershipId/role",requireOrganizationMembership,requirePermission("members:manage"),asyncHandler(async(req,res)=>{
 if(!mongoose.isValidObjectId(req.params.membershipId))throw new HttpError(404,"MEMBERSHIP_NOT_FOUND","The membership was not found.");
 const input=z.object({role:z.enum(ORGANIZATION_ROLES)}).parse(req.body),target=await MembershipModel.findOne({_id:req.params.membershipId,organization:req.params.organizationId,status:"active"});
 if(!target)throw new HttpError(404,"MEMBERSHIP_NOT_FOUND","The membership was not found.");
 const actor=req.membership!.role;
 if(target.role==="owner"||String(target.user)===String(req.authUser!._id))throw new HttpError(409,"OWNER_TRANSFER_REQUIRED","Owner and self-role changes require a separate ownership workflow.");
 if((privileged(input.role)||target.role==="platform_administrator")&&actor!=="owner")throw new HttpError(403,"ROLE_ASSIGNMENT_FORBIDDEN","Only an owner can assign or change privileged roles.");
 target.role=input.role;await target.save();res.json({membership:{id:String(target._id),role:target.role,status:target.status}});
}));
