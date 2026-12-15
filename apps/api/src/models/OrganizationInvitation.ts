import mongoose,{Schema} from "mongoose";
export interface OrganizationInvitationDocument extends mongoose.Document {createdAt:Date;organization:mongoose.Types.ObjectId;email:string;role:string;tokenHash:string;status:"pending"|"accepted"|"revoked";expiresAt:Date;createdBy:mongoose.Types.ObjectId;acceptedBy:mongoose.Types.ObjectId|null;acceptedAt:Date|null;revokedBy:mongoose.Types.ObjectId|null;revokedAt:Date|null;}
const schema=new Schema<OrganizationInvitationDocument>({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true,index:true},
 email:{type:String,required:true,lowercase:true,trim:true,maxlength:254,immutable:true},
 role:{type:String,enum:["owner","platform_administrator","model_owner","ml_engineer","risk_reviewer","security_reviewer","approver","auditor"],required:true,immutable:true},
 tokenHash:{type:String,required:true,select:false},
 status:{type:String,enum:["pending","accepted","revoked"],default:"pending",required:true,index:true},
 expiresAt:{type:Date,required:true,index:true},createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 acceptedBy:{type:Schema.Types.ObjectId,ref:"User",default:null,immutable:true},acceptedAt:{type:Date,default:null,immutable:true},
 revokedBy:{type:Schema.Types.ObjectId,ref:"User",default:null},revokedAt:{type:Date,default:null}
},{timestamps:true,versionKey:false});
schema.index({tokenHash:1},{unique:true});schema.index({organization:1,email:1,status:1,expiresAt:1});
export const OrganizationInvitationModel=mongoose.model<OrganizationInvitationDocument>("OrganizationInvitation",schema);
