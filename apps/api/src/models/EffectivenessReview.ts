import mongoose,{Schema} from "mongoose";
const schema=new Schema({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 governanceModel:{type:Schema.Types.ObjectId,ref:"GovernanceModel",required:true,immutable:true},
 incident:{type:Schema.Types.ObjectId,ref:"ModelIncident",required:true,immutable:true},
 action:{type:Schema.Types.ObjectId,ref:"IncidentCorrectiveAction",required:true,immutable:true},
 reviewedBy:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 outcome:{type:String,enum:["effective","ineffective","inconclusive"],required:true,immutable:true},
 observationWindowStart:{type:Date,required:true,immutable:true},
 observationWindowEnd:{type:Date,required:true,immutable:true},
 summary:{type:String,trim:true,minlength:30,maxlength:2400,required:true,immutable:true},
 evidenceReferences:{type:[String],default:[],immutable:true,validate:{validator:(v:string[])=>v.length<=10&&v.every(x=>/^(vault|s3|gs):\/\/[A-Za-z0-9._/-]{1,500}$/.test(x)),message:"Evidence references must be safe storage pointers."}},
 createdAt:{type:Date,default:Date.now,immutable:true}
},{versionKey:false,timestamps:false});
schema.index({organization:1,action:1},{unique:true});
schema.index({organization:1,governanceModel:1,outcome:1,createdAt:-1});
schema.pre("validate",function(){if(this.observationWindowEnd<=this.observationWindowStart)this.invalidate("observationWindowEnd","Observation window must end after it starts.");});
schema.pre("save",function(){if(!this.isNew)throw new Error("Effectiveness reviews are immutable");});
for(const op of ["findOneAndUpdate","updateOne","updateMany","deleteOne","deleteMany","findOneAndDelete","replaceOne"] as const)schema.pre(op,function(){throw new Error("Effectiveness reviews are immutable");});
export const EffectivenessReview=mongoose.models.EffectivenessReview||mongoose.model("EffectivenessReview",schema);
