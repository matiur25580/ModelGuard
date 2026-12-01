import mongoose,{Schema} from "mongoose";
const schema=new Schema({organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},governanceModel:{type:Schema.Types.ObjectId,ref:"GovernanceModel",required:true,immutable:true},version:{type:Schema.Types.ObjectId,ref:"ModelVersion",immutable:true},action:{type:String,enum:["model_created","model_updated","model_status_changed","version_registered"],required:true,immutable:true},actor:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},summary:{type:String,required:true,trim:true,maxlength:500,immutable:true},occurredAt:{type:Date,default:Date.now,required:true,immutable:true}},{versionKey:false,timestamps:false});
schema.index({organization:1,governanceModel:1,occurredAt:-1});
schema.pre("save",function(){if(!this.isNew)throw new Error("Model audit events are append-only");});
for(const op of ["findOneAndUpdate","updateOne","updateMany","deleteOne","deleteMany","findOneAndDelete","replaceOne"] as const)schema.pre(op,function(){throw new Error("Model audit events are append-only");});
export const ModelAuditEvent=mongoose.model("ModelAuditEvent",schema);
