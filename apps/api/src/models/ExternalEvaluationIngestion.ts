import mongoose,{Schema} from "mongoose";
export interface ExternalEvaluationIngestionDocument extends mongoose.Document {organization:mongoose.Types.ObjectId;governanceModel:mongoose.Types.ObjectId;modelVersion:mongoose.Types.ObjectId;datasetVersion?:mongoose.Types.ObjectId;evaluation:mongoose.Types.ObjectId;sourceSystem:string;externalRunId:string;payloadDigest:string;sourceTimestamp?:Date;submittedBy:mongoose.Types.ObjectId;receivedAt:Date;createdAt:Date;}
const schema=new Schema<ExternalEvaluationIngestionDocument>({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 governanceModel:{type:Schema.Types.ObjectId,ref:"GovernanceModel",required:true,immutable:true},
 modelVersion:{type:Schema.Types.ObjectId,ref:"ModelVersion",required:true,immutable:true},
 datasetVersion:{type:Schema.Types.ObjectId,ref:"DatasetVersion",immutable:true},
 evaluation:{type:Schema.Types.ObjectId,ref:"EvaluationEvidence",required:true,immutable:true},
 sourceSystem:{type:String,required:true,trim:true,lowercase:true,match:/^[a-z0-9][a-z0-9._-]{1,79}$/,immutable:true},
 externalRunId:{type:String,required:true,trim:true,minlength:1,maxlength:160,immutable:true},
 payloadDigest:{type:String,required:true,match:/^[a-f0-9]{64}$/,immutable:true},
 sourceTimestamp:{type:Date,immutable:true},
 submittedBy:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 receivedAt:{type:Date,required:true,default:Date.now,immutable:true}
},{timestamps:{createdAt:true,updatedAt:false},versionKey:false});
schema.index({organization:1,governanceModel:1,sourceSystem:1,externalRunId:1},{unique:true});schema.index({organization:1,governanceModel:1,receivedAt:-1});
schema.pre("save",function(){if(!this.isNew)throw new Error("External evaluation ingestion records are immutable");});
for(const op of ["findOneAndUpdate","updateOne","updateMany","deleteOne","deleteMany","findOneAndDelete","replaceOne"] as const)schema.pre(op,function(){throw new Error("External evaluation ingestion records are immutable");});
export const ExternalEvaluationIngestion=mongoose.model<ExternalEvaluationIngestionDocument>("ExternalEvaluationIngestion",schema);
