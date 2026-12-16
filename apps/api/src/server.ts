import mongoose from "mongoose";
import type {Server} from "node:http";
import {createApp} from "./app.js";
import {env} from "./config/env.js";
import {processDueIncidentSlas,processIncidentNotificationOutbox} from "./services/incidentNotifications.js";
const start=async()=>{
 if(env.NODE_ENV!=="test")await mongoose.connect(env.MONGODB_URI);
 const tick=async()=>{
  try{await processDueIncidentSlas();await processIncidentNotificationOutbox();}
  catch{process.stderr.write(JSON.stringify({level:"error",event:"incident_worker_cycle_failed",message:"Due work remains retryable."})+"\\n");}
 };
 let worker:NodeJS.Timeout|undefined;
 if(env.NODE_ENV!=="test"){void tick();worker=setInterval(()=>{void tick();},30_000);worker.unref();}
 const server:Server=createApp().listen(env.API_PORT,()=>process.stdout.write(JSON.stringify({level:"info",event:"api_listening",port:env.API_PORT})+"\\n"));
 let shuttingDown=false;
 const shutdown=(signal:string)=>{
  if(shuttingDown)return;shuttingDown=true;
  process.stdout.write(JSON.stringify({level:"info",event:"shutdown_started",signal})+"\\n");
  if(worker)clearInterval(worker);
  const forceExit=setTimeout(()=>{process.stderr.write(JSON.stringify({level:"error",event:"shutdown_timeout"})+"\\n");process.exit(1);},10_000);forceExit.unref();
  server.close(async(error)=>{
   try{await mongoose.disconnect();if(error)throw error;clearTimeout(forceExit);process.stdout.write(JSON.stringify({level:"info",event:"shutdown_complete"})+"\\n");process.exit(0);}
   catch{process.stderr.write(JSON.stringify({level:"error",event:"shutdown_failed"})+"\\n");process.exit(1);}
  });
 };
 process.once("SIGTERM",()=>shutdown("SIGTERM"));process.once("SIGINT",()=>shutdown("SIGINT"));
};
start().catch((error:unknown)=>{process.stderr.write(JSON.stringify({level:"error",event:"startup_failed",message:error instanceof Error?error.message:"Unknown startup error"})+"\\n");process.exit(1);});
