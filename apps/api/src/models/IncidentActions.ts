import mongoose,{Schema} from "mongoose";
export const INCIDENT_ACTION_STATUSES=["planned","in_progress","submitted_for_verification","rework_required","verified","cancelled"] as const;
export const INCIDENT_ACTION_PRIORITIES=["low","medium","high","critical"] as const;
const actionSchema=new Schema({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 governanceModel:{type:Schema.Types.ObjectId,ref:"GovernanceModel",required:true,immutable:true},
 incident:{type:Schema.Types.ObjectId,ref:"ModelIncident",required:true,immutable:true},
 title:{type:String,trim:true,minlength:4,maxlength:160,required:true,immutable:true},
 description:{type:String,trim:true,minlength:20,maxlength:2000,required:true,immutable:true},
 priority:{type:String,enum:INCIDENT_ACTION_PRIORITIES,required:true,immutable:true},
 assignedTo:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 dueAt:{type:Date,required:true,immutable:true},
 status:{type:String,enum:INCIDENT_ACTION_STATUSES,default:"planned",required:true},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 completionSummary:{type:String,trim:true,minlength:20,maxlength:2000},
 evidenceReference:{type:String,trim:true,maxlength:500},
 submittedAt:Date,
 verifiedBy:{type:Schema.Types.ObjectId,ref:"User"},
 verifiedAt:Date,
 verificationNote:{type:String,trim:true,minlength:10,maxlength:1200}
},{timestamps:true,versionKey:false});
actionSchema.index({organization:1,governanceModel:1,incident:1,status:1,dueAt:1});
actionSchema.index({organization:1,assignedTo:1,status:1,dueAt:1});
actionSchema.pre("validate",function(){
 if(this.status==="submitted_for_verification"&&(!this.submittedAt||!this.completionSummary))this.invalidate("submittedAt","Submitted actions require a completion summary and timestamp.");
 if(this.status==="verified"&&(!this.verifiedBy||!this.verifiedAt||!this.verificationNote))this.invalidate("verifiedAt","Verified actions require an independent verifier, timestamp and note.");
 if(this.status==="rework_required"&&!this.verificationNote)this.invalidate("verificationNote","Rework requests require a verification note.");
});
export const IncidentCorrectiveAction=mongoose.models.IncidentCorrectiveAction||mongoose.model("IncidentCorrectiveAction",actionSchema);
const eventSchema=new Schema({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 governanceModel:{type:Schema.Types.ObjectId,ref:"GovernanceModel",required:true,immutable:true},
 incident:{type:Schema.Types.ObjectId,ref:"ModelIncident",required:true,immutable:true},
 action:{type:Schema.Types.ObjectId,ref:"IncidentCorrectiveAction",required:true,immutable:true},
 eventType:{type:String,enum:["created","started","submitted_for_verification","verified","rework_requested","cancelled"],required:true,immutable:true},
 fromStatus:{type:String,enum:INCIDENT_ACTION_STATUSES,immutable:true},
 toStatus:{type:String,enum:INCIDENT_ACTION_STATUSES,required:true,immutable:true},
 note:{type:String,trim:true,minlength:3,maxlength:1200,required:true,immutable:true},
 actor:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 occurredAt:{type:Date,default:Date.now,required:true,immutable:true}
},{versionKey:false,timestamps:false});
eventSchema.index({organization:1,incident:1,action:1,occurredAt:1});
eventSchema.pre("save",function(){if(!this.isNew)throw new Error("Incident corrective action events are append-only");});
for(const op of ["findOneAndUpdate","updateOne","updateMany","deleteOne","deleteMany","findOneAndDelete","replaceOne"] as const)eventSchema.pre(op,function(){throw new Error("Incident corrective action events are append-only");});
export const IncidentCorrectiveActionEvent=mongoose.models.IncidentCorrectiveActionEvent||mongoose.model("IncidentCorrectiveActionEvent",eventSchema);
