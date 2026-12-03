import mongoose,{Schema} from "mongoose";
const schema=new Schema({organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},request:{type:Schema.Types.ObjectId,ref:"ModelChangeRequest",required:true,immutable:true},revision:{type:Schema.Types.ObjectId,ref:"ModelChangeRevision",required:true,immutable:true},decision:{type:String,enum:["approved","rejected"],required:true,immutable:true},rationale:{type:String,trim:true,minlength:20,maxlength:2000,required:true,immutable:true},decidedBy:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true}},{timestamps:{createdAt:true,updatedAt:false},versionKey:false});
schema.index({organization:1,request:1,createdAt:-1});schema.index({organization:1,revision:1,createdAt:-1});
schema.pre("save",function(){if(!this.isNew)throw new Error("Model change decisions are immutable");});
for(const op of ["findOneAndUpdate","updateOne","updateMany","deleteOne","deleteMany","findOneAndDelete","replaceOne"] as const)schema.pre(op,function(){throw new Error("Model change decisions are immutable");});
export const ModelChangeDecision=mongoose.model("ModelChangeDecision",schema);
