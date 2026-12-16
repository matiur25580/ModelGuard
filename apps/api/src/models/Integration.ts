import mongoose,{Schema} from "mongoose";

export const INTEGRATION_SCOPES=["events:ingest"] as const;
export const INTEGRATION_EVENT_TYPES=["model.version.registered","evaluation.completed","risk.assessment.recorded","monitoring.observation.recorded","incident.created","incident.status_changed"] as const;

const credentialSchema=new Schema({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 name:{type:String,trim:true,minlength:3,maxlength:120,required:true},
 keyPrefix:{type:String,required:true,immutable:true},
 tokenHash:{type:String,required:true,select:false,immutable:true},
 scopes:{type:[String],enum:INTEGRATION_SCOPES,required:true,default:["events:ingest"],immutable:true},
 status:{type:String,enum:["active","revoked","expired"],default:"active",required:true},
 expiresAt:{type:Date,required:true,immutable:true},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 revokedAt:{type:Date},
 lastUsedAt:{type:Date}
},{timestamps:true,versionKey:false});
credentialSchema.index({organization:1,status:1,createdAt:-1});
credentialSchema.index({tokenHash:1},{unique:true});
export const IntegrationCredential=mongoose.model("IntegrationCredential",credentialSchema);

const eventSchema=new Schema({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 credential:{type:Schema.Types.ObjectId,ref:"IntegrationCredential",required:true,immutable:true},
 eventType:{type:String,enum:INTEGRATION_EVENT_TYPES,required:true,immutable:true},
 externalEventId:{type:String,trim:true,minlength:1,maxlength:160,required:true,immutable:true},
 payloadDigest:{type:String,required:true,immutable:true},
 payload:{type:Schema.Types.Mixed,required:true,immutable:true},
 occurredAt:{type:Date,required:true,immutable:true},
 receivedAt:{type:Date,default:Date.now,required:true,immutable:true}
},{versionKey:false,timestamps:false});
eventSchema.index({credential:1,externalEventId:1},{unique:true});
eventSchema.index({organization:1,eventType:1,receivedAt:-1});
eventSchema.pre("save",function(){if(!this.isNew)throw new Error("Integration events are append-only");});
for(const op of ["findOneAndUpdate","updateOne","updateMany","deleteOne","deleteMany","findOneAndDelete","replaceOne"] as const)eventSchema.pre(op,function(){throw new Error("Integration events are append-only");});
export const IntegrationEvent=mongoose.model("IntegrationEvent",eventSchema);
