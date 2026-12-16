import mongoose,{Schema} from "mongoose";

export const SLA_SEVERITIES=["low","moderate","high","critical"] as const;
export const SLA_STATES=["pending","breached","acknowledged"] as const;
export const NOTIFICATION_TYPES=["incident_created","sla_breached","sla_escalated"] as const;
export const NOTIFICATION_ROLES=["owner","platform_administrator","model_owner","ml_engineer","risk_reviewer","security_reviewer","approver","auditor"] as const;

const policySchema=new Schema({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 governanceModel:{type:Schema.Types.ObjectId,ref:"GovernanceModel",required:true,immutable:true},
 enabled:{type:Boolean,default:true,required:true},
 acknowledgementMinutes:{low:{type:Number,default:240,min:1,max:10080},moderate:{type:Number,default:120,min:1,max:10080},high:{type:Number,default:60,min:1,max:10080},critical:{type:Number,default:15,min:1,max:10080}},
 escalationIntervalMinutes:{type:Number,default:60,min:5,max:10080},
 maxEscalationLevels:{type:Number,default:3,min:1,max:10},
 notificationRoles:[{type:String,enum:NOTIFICATION_ROLES}],
 escalationRoles:[{type:String,enum:NOTIFICATION_ROLES}]
},{timestamps:true,versionKey:false});
policySchema.index({organization:1,governanceModel:1},{unique:true});
export const IncidentNotificationPolicy=mongoose.models.IncidentNotificationPolicy||mongoose.model("IncidentNotificationPolicy",policySchema);

const slaSchema=new Schema({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 governanceModel:{type:Schema.Types.ObjectId,ref:"GovernanceModel",required:true,immutable:true},
 incident:{type:Schema.Types.ObjectId,ref:"ModelIncident",required:true,immutable:true},
 severity:{type:String,enum:SLA_SEVERITIES,required:true,immutable:true},
 state:{type:String,enum:SLA_STATES,default:"pending",required:true},
 detectedAt:{type:Date,required:true,immutable:true},
 acknowledgementDueAt:{type:Date,required:true,immutable:true},
 acknowledgedAt:Date,
 acknowledgedBy:{type:Schema.Types.ObjectId,ref:"User"},
 breachedAt:Date,
 escalationLevel:{type:Number,default:0,min:0,max:10,required:true},
 nextEscalationAt:Date
},{timestamps:true,versionKey:false});
slaSchema.index({incident:1},{unique:true});
slaSchema.index({organization:1,governanceModel:1,state:1,acknowledgementDueAt:1});
slaSchema.index({state:1,nextEscalationAt:1});
export const IncidentSla=mongoose.models.IncidentSla||mongoose.model("IncidentSla",slaSchema);

const outboxSchema=new Schema({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 governanceModel:{type:Schema.Types.ObjectId,ref:"GovernanceModel",required:true,immutable:true},
 incident:{type:Schema.Types.ObjectId,ref:"ModelIncident",required:true,immutable:true},
 recipient:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 type:{type:String,enum:NOTIFICATION_TYPES,required:true,immutable:true},
 dedupeKey:{type:String,required:true,immutable:true},
 title:{type:String,required:true,trim:true,maxlength:160,immutable:true},
 message:{type:String,required:true,trim:true,maxlength:1000,immutable:true},
 status:{type:String,enum:["pending","processing","delivered","failed"],default:"pending",required:true},
 attempts:{type:Number,default:0,min:0,required:true},
 nextAttemptAt:{type:Date,default:Date.now,required:true},
 leaseUntil:Date,
 deliveredAt:Date,
 lastError:{type:String,trim:true,maxlength:300}
},{timestamps:true,versionKey:false});
outboxSchema.index({dedupeKey:1},{unique:true});
outboxSchema.index({status:1,nextAttemptAt:1});
export const IncidentNotificationOutbox=mongoose.models.IncidentNotificationOutbox||mongoose.model("IncidentNotificationOutbox",outboxSchema);

const notificationSchema=new Schema({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 governanceModel:{type:Schema.Types.ObjectId,ref:"GovernanceModel",required:true,immutable:true},
 incident:{type:Schema.Types.ObjectId,ref:"ModelIncident",required:true,immutable:true},
 outbox:{type:Schema.Types.ObjectId,ref:"IncidentNotificationOutbox",required:true,immutable:true},
 recipient:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 type:{type:String,enum:NOTIFICATION_TYPES,required:true,immutable:true},
 title:{type:String,required:true,trim:true,maxlength:160,immutable:true},
 message:{type:String,required:true,trim:true,maxlength:1000,immutable:true},
 readAt:Date,
 deliveredAt:{type:Date,default:Date.now,required:true,immutable:true}
},{versionKey:false,timestamps:{createdAt:true,updatedAt:false}});
notificationSchema.index({outbox:1},{unique:true});
notificationSchema.index({organization:1,recipient:1,readAt:1,createdAt:-1});
export const IncidentNotification=mongoose.models.IncidentNotification||mongoose.model("IncidentNotification",notificationSchema);

const slaEventSchema=new Schema({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 governanceModel:{type:Schema.Types.ObjectId,ref:"GovernanceModel",required:true,immutable:true},
 incident:{type:Schema.Types.ObjectId,ref:"ModelIncident",required:true,immutable:true},
 sla:{type:Schema.Types.ObjectId,ref:"IncidentSla",required:true,immutable:true},
 eventType:{type:String,enum:["created","acknowledged","breached","escalated"],required:true,immutable:true},
 escalationLevel:{type:Number,min:0,max:10,default:0,immutable:true},
 actor:{type:Schema.Types.ObjectId,ref:"User",immutable:true},
 note:{type:String,required:true,trim:true,maxlength:500,immutable:true},
 occurredAt:{type:Date,default:Date.now,required:true,immutable:true}
},{versionKey:false,timestamps:false});
slaEventSchema.index({organization:1,incident:1,occurredAt:1});
slaEventSchema.index({sla:1,eventType:1,escalationLevel:1},{unique:true});
slaEventSchema.pre("save",function(){if(!this.isNew)throw new Error("Incident SLA events are append-only");});
for(const op of ["findOneAndUpdate","updateOne","updateMany","deleteOne","deleteMany","findOneAndDelete","replaceOne"] as const)slaEventSchema.pre(op,function(){throw new Error("Incident SLA events are append-only");});
export const IncidentSlaEvent=mongoose.models.IncidentSlaEvent||mongoose.model("IncidentSlaEvent",slaEventSchema);
