import mongoose,{Schema} from "mongoose";
const schema=new Schema({organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},dataset:{type:Schema.Types.ObjectId,ref:"Dataset",required:true,immutable:true},datasetVersion:{type:Schema.Types.ObjectId,ref:"DatasetVersion",immutable:true},action:{type:String,enum:["dataset_registered","dataset_version_registered"],required:true,immutable:true},actor:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},summary:{type:String,required:true,trim:true,maxlength:500,immutable:true},occurredAt:{type:Date,default:Date.now,required:true,immutable:true}},{versionKey:false,timestamps:false});
schema.index({organization:1,dataset:1,occurredAt:-1});schema.index({organization:1,datasetVersion:1,occurredAt:-1});
schema.pre("save",function(){if(!this.isNew)throw new Error("Dataset lineage events are append-only");});
for(const op of ["findOneAndUpdate","updateOne","updateMany","deleteOne","deleteMany","findOneAndDelete","replaceOne"] as const)schema.pre(op,function(){throw new Error("Dataset lineage events are append-only");});
export const DatasetLineageEvent=mongoose.model("DatasetLineageEvent",schema);
