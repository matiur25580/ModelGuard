import mongoose,{Schema} from "mongoose";
export const ARTIFACT_CATEGORIES=["model_card","evaluation_report","dataset_manifest","risk_evidence","security_evidence","other"] as const;
export type ArtifactCategory=typeof ARTIFACT_CATEGORIES[number];
export interface StoredArtifactDocument extends mongoose.Document {
 organization:mongoose.Types.ObjectId;governanceModel:mongoose.Types.ObjectId;modelVersion?:mongoose.Types.ObjectId;evaluation?:mongoose.Types.ObjectId;
 category:ArtifactCategory;originalFilename:string;contentType:string;sizeBytes:number;sha256:string;objectKey:string;
 status:"pending"|"available"|"expired";uploadExpiresAt:Date;createdBy:mongoose.Types.ObjectId;completedAt?:Date;createdAt:Date;
}
const schema=new Schema<StoredArtifactDocument>({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 governanceModel:{type:Schema.Types.ObjectId,ref:"GovernanceModel",required:true,immutable:true},
 modelVersion:{type:Schema.Types.ObjectId,ref:"ModelVersion",immutable:true},
 evaluation:{type:Schema.Types.ObjectId,ref:"EvaluationEvidence",immutable:true},
 category:{type:String,enum:ARTIFACT_CATEGORIES,required:true,immutable:true},
 originalFilename:{type:String,required:true,trim:true,maxlength:160,immutable:true},
 contentType:{type:String,required:true,immutable:true},
 sizeBytes:{type:Number,required:true,min:1,max:104857600,immutable:true},
 sha256:{type:String,required:true,match:/^[a-fA-F0-9]{64}$/,immutable:true},
 objectKey:{type:String,required:true,unique:true,immutable:true,select:false},
 status:{type:String,enum:["pending","available","expired"],default:"pending",required:true},
 uploadExpiresAt:{type:Date,required:true,immutable:true},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 completedAt:{type:Date,default:null}
},{timestamps:{createdAt:true,updatedAt:false},versionKey:false});
schema.index({organization:1,governanceModel:1,createdAt:-1});
schema.index({organization:1,status:1,uploadExpiresAt:1});
schema.pre("save",function(){if(!this.isNew&&this.modifiedPaths().some(p=>!["status","completedAt"].includes(p)))throw new Error("Artifact metadata is immutable");});
for(const op of ["findOneAndUpdate","updateOne","updateMany","deleteOne","deleteMany","findOneAndDelete","replaceOne"] as const)schema.pre(op,function(){throw new Error("Artifact metadata cannot be mutated through query updates");});
export const StoredArtifact=mongoose.model<StoredArtifactDocument>("StoredArtifact",schema);
