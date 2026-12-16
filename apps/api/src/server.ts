import mongoose from "mongoose";
import {createApp} from "./app.js";
import {env} from "./config/env.js";
import {processDueIncidentSlas,processIncidentNotificationOutbox} from "./services/incidentNotifications.js";
const start=async()=>{
 if(env.NODE_ENV!=="test"){
  await mongoose.connect(env.MONGODB_URI);
  const tick=async()=>{
   try{await processDueIncidentSlas();await processIncidentNotificationOutbox();}
   catch{process.stderr.write("ModelGuard incident notification worker cycle failed; due work remains retryable.\\n");}
  };
  void tick();
  setInterval(()=>{void tick();},30_000).unref();
 }
 createApp().listen(env.API_PORT,()=>process.stdout.write("ModelGuard API listening on port "+env.API_PORT+"\\n"));
};
start().catch((e:unknown)=>{process.stderr.write(String(e)+"\\n");process.exit(1);});
