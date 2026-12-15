import mongoose,{type ClientSession} from "mongoose";

/**
 * Execute related MongoDB writes in one transaction.
 *
 * The callback may be retried by the MongoDB driver for transient transaction
 * errors. Keep external side effects (email, webhooks, queues) out of this
 * callback; persist an outbox record instead and deliver it after commit.
 */
export async function withMongoTransaction<T>(
 work:(session:ClientSession)=>Promise<T>
):Promise<T>{
 const session=await mongoose.startSession();
 try{
  let result!:T;
  await session.withTransaction(async()=>{
   result=await work(session);
  });
  return result;
 }finally{
  await session.endSession();
 }
}
