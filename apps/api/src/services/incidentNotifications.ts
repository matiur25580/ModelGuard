import mongoose,{type ClientSession} from "mongoose";
import {MembershipModel} from "../models/Membership.js";
import {ModelIncident} from "../models/Operations.js";
import {ModelAuditEvent} from "../models/ModelAuditEvent.js";
import {IncidentNotification,IncidentNotificationOutbox,IncidentNotificationPolicy,IncidentSla,IncidentSlaEvent} from "../models/IncidentNotifications.js";

type IncidentNoticeInput={organization:mongoose.Types.ObjectId;governanceModel:mongoose.Types.ObjectId;incident:mongoose.Types.ObjectId;severity:"low"|"moderate"|"high"|"critical";detectedAt:Date;actor:mongoose.Types.ObjectId;title:string;session:ClientSession};
const DEFAULT_ACK:Record<string,number>={low:240,moderate:120,high:60,critical:15};
const DEFAULT_ROLES=["owner","platform_administrator","model_owner"];
async function queueNotices(input:Omit<IncidentNoticeInput,"severity"|"detectedAt"|"actor"|"title"> & {type:"incident_created"|"sla_breached"|"sla_escalated";title:string;message:string;roles:string[];dedupeSuffix?:string}) {
 const memberships=await MembershipModel.find({organization:input.organization,status:"active",role:{$in:input.roles}}).select("user").session(input.session).lean();
 const recipients=[...new Set(memberships.map(m=>String(m.user)))];
 if(!recipients.length)return;
 await IncidentNotificationOutbox.create(recipients.map(recipient=>({organization:input.organization,governanceModel:input.governanceModel,incident:input.incident,recipient:new mongoose.Types.ObjectId(recipient),type:input.type,dedupeKey:String(input.incident)+":"+input.type+":"+(input.dedupeSuffix??"initial")+":"+recipient,title:input.title,message:input.message,status:"pending",attempts:0,nextAttemptAt:new Date()})),{session:input.session});
}
export async function createIncidentSlaAndNotifications(input:IncidentNoticeInput) {
 const policy:any=await IncidentNotificationPolicy.findOne({organization:input.organization,governanceModel:input.governanceModel}).session(input.session).lean();
 if(policy&&!policy.enabled)return null;
 const ackMinutes=policy?.acknowledgementMinutes?.[input.severity]??DEFAULT_ACK[input.severity];
 const sla=new IncidentSla({organization:input.organization,governanceModel:input.governanceModel,incident:input.incident,severity:input.severity,state:"pending",detectedAt:input.detectedAt,acknowledgementDueAt:new Date(input.detectedAt.getTime()+ackMinutes*60_000),escalationLevel:0});
 await sla.save({session:input.session});
 await IncidentSlaEvent.create([{organization:input.organization,governanceModel:input.governanceModel,incident:input.incident,sla:sla._id,eventType:"created",note:"Acknowledgement SLA started."}],{session:input.session});
 const roles=policy?.notificationRoles?.length?policy.notificationRoles:DEFAULT_ROLES;
 await queueNotices({...input,type:"incident_created",title:"New ModelGuard incident",message:input.title,roles});
 return sla;
}
export async function acknowledgeIncidentSla(input:{organization:mongoose.Types.ObjectId;governanceModel:mongoose.Types.ObjectId;incident:mongoose.Types.ObjectId;actor:mongoose.Types.ObjectId;session:ClientSession}) {
 const sla=await IncidentSla.findOne({organization:input.organization,governanceModel:input.governanceModel,incident:input.incident,state:{$in:["pending","breached"]}}).session(input.session);
 if(!sla)return;
 const now=new Date();sla.state="acknowledged";sla.acknowledgedAt=now;sla.acknowledgedBy=input.actor;sla.nextEscalationAt=undefined;
 await sla.save({session:input.session});
 await IncidentSlaEvent.create([{organization:input.organization,governanceModel:input.governanceModel,incident:input.incident,sla:sla._id,eventType:"acknowledged",actor:input.actor,note:"Incident acknowledged by an organization member."}],{session:input.session});
 await ModelAuditEvent.create([{organization:input.organization,governanceModel:input.governanceModel,action:"incident_acknowledged",actor:input.actor,summary:"Incident acknowledgement recorded"}],{session:input.session});
}
export async function processIncidentNotificationOutbox(limit=50,now=new Date()) {
 const due=await IncidentNotificationOutbox.find({$or:[{status:"pending",nextAttemptAt:{$lte:now}},{status:"processing",leaseUntil:{$lte:now}}]}).sort({nextAttemptAt:1}).limit(Math.max(1,Math.min(limit,200))).select("_id").lean();
 let delivered=0,failed=0;
 for(const item of due){
  const claimed=await IncidentNotificationOutbox.findOneAndUpdate({_id:item._id,$or:[{status:"pending",nextAttemptAt:{$lte:now}},{status:"processing",leaseUntil:{$lte:now}}]},{$set:{status:"processing",leaseUntil:new Date(now.getTime()+30_000)},$inc:{attempts:1}},{new:true});
  if(!claimed)continue;
  try{
   await IncidentNotification.findOneAndUpdate({outbox:claimed._id},{$setOnInsert:{organization:claimed.organization,governanceModel:claimed.governanceModel,incident:claimed.incident,outbox:claimed._id,recipient:claimed.recipient,type:claimed.type,title:claimed.title,message:claimed.message,deliveredAt:now}},{upsert:true,new:true,setDefaultsOnInsert:true});
   await IncidentNotificationOutbox.updateOne({_id:claimed._id,status:"processing"},{$set:{status:"delivered",deliveredAt:now},$unset:{leaseUntil:1,lastError:1}});
   delivered++;
  }catch(error){
   const exhausted=claimed.attempts>=5;
   const delay=Math.min(60*2**Math.max(0,claimed.attempts-1),3600)*1000;
   await IncidentNotificationOutbox.updateOne({_id:claimed._id,status:"processing"},{$set:{status:exhausted?"failed":"pending",nextAttemptAt:new Date(now.getTime()+delay),lastError:"Notification persistence failed; retry scheduled."},$unset:{leaseUntil:1}});
   failed++;
  }
 }
 return {processed:delivered+failed,delivered,failed};
}
export async function processDueIncidentSlas(limit=100,now=new Date()) {
 const due=await IncidentSla.find({$or:[{state:"pending",acknowledgementDueAt:{$lte:now}},{state:"breached",nextEscalationAt:{$lte:now}}]}).sort({acknowledgementDueAt:1}).limit(Math.max(1,Math.min(limit,500))).select("_id").lean();
 let breached=0,escalated=0;
 for(const item of due){
  const session=await mongoose.startSession();
  try{
   await session.withTransaction(async()=>{
    const sla=await IncidentSla.findById(item._id).session(session);if(!sla)return;
    const policy:any=await IncidentNotificationPolicy.findOne({organization:sla.organization,governanceModel:sla.governanceModel}).session(session).lean();
    if(sla.state==="pending"&&!sla.acknowledgedAt&&sla.acknowledgementDueAt<=now){
     sla.state="breached";sla.breachedAt=now;const interval=(policy?.escalationIntervalMinutes??60)*60_000;sla.nextEscalationAt=new Date(now.getTime()+interval);await sla.save({session});
     await IncidentSlaEvent.create([{organization:sla.organization,governanceModel:sla.governanceModel,incident:sla.incident,sla:sla._id,eventType:"breached",note:"Incident acknowledgement deadline was missed."}],{session});
     const roles=policy?.escalationRoles?.length?policy.escalationRoles:DEFAULT_ROLES;
     await queueNotices({organization:sla.organization,governanceModel:sla.governanceModel,incident:sla.incident,session,type:"sla_breached",title:"Incident acknowledgement SLA breached",message:"An incident passed its acknowledgement deadline.",roles});
     const incident=await ModelIncident.findById(sla.incident).select("reportedBy").session(session);
     if(incident)await ModelAuditEvent.create([{organization:sla.organization,governanceModel:sla.governanceModel,action:"incident_sla_breached",actor:incident.reportedBy,summary:"Incident acknowledgement SLA breached"}],{session});
     breached++;
    }else if(sla.state==="breached"&&sla.nextEscalationAt&&sla.nextEscalationAt<=now){
     const max=policy?.maxEscalationLevels??3;if(sla.escalationLevel>=max){sla.nextEscalationAt=undefined;await sla.save({session});return;}
     sla.escalationLevel+=1;const level=sla.escalationLevel;const interval=(policy?.escalationIntervalMinutes??60)*60_000;sla.nextEscalationAt=level>=max?undefined:new Date(now.getTime()+interval);await sla.save({session});
     await IncidentSlaEvent.create([{organization:sla.organization,governanceModel:sla.governanceModel,incident:sla.incident,sla:sla._id,eventType:"escalated",escalationLevel:level,note:"Incident escalated to level "+level+" after continued SLA breach."}],{session});
     const roles=policy?.escalationRoles?.length?policy.escalationRoles:DEFAULT_ROLES;
     await queueNotices({organization:sla.organization,governanceModel:sla.governanceModel,incident:sla.incident,session,type:"sla_escalated",title:"Incident SLA escalation level "+level,message:"An unacknowledged incident has reached escalation level "+level+".",roles});
     const incident=await ModelIncident.findById(sla.incident).select("reportedBy").session(session);
     if(incident)await ModelAuditEvent.create([{organization:sla.organization,governanceModel:sla.governanceModel,action:"incident_sla_escalated",actor:incident.reportedBy,summary:"Incident SLA escalated to level "+level}],{session});
     escalated++;
    }
   });
  }finally{await session.endSession();}
 }
 return {processed:due.length,breached,escalated};
}
