import mongoose,{Schema} from "mongoose";
const schema=new Schema({organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},request:{type:Schema.Types.ObjectId,ref:"ModelChangeRequest",required:true,immutable:true},revision:{type:Schema.Types.ObjectId,ref:"ModelChangeRevision",immutable:true},actor:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},eventType:{type:String,enum:["change_submitted","revision_submitted","change_approved","change_rejected"],required:true,immutable:true},summary:{type:String,trim:true,minlength:5,maxlength:1000,required:true,immutable:true},occurredAt:{type:Date,default:Date.now,required:true,immutable:true}},{versionKey:false,timestamps:false});
schema.index({organization:1,request:1,occurredAt:-1});
schema.pre("save",function(){if(!this.isNew)throw new Error("Model change events are append-only");});
for(const op of ["findOneAndUpdate","updateOne","updateMany","deleteOne","deleteMany","findOneAndDelete","replaceOne"] as const)schema.pre(op,function(){throw new Error("Model change events are append-only");});
export const ModelChangeEvent=mongoose.model("ModelChangeEvent",schema);
