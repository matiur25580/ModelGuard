import {afterAll,beforeAll,beforeEach,describe,expect,it} from "vitest";
import mongoose from "mongoose";
import {OrganizationModel} from "../models/Organization.js";
import {withMongoTransaction} from "./mongoTransaction.js";

describe("MongoDB transaction helper",()=>{
 beforeAll(async()=>{
  const uri=(process.env.MONGODB_URI||"mongodb://127.0.0.1:27017/modelguard_test").replace("modelguard_test","modelguard_m14_transaction_test");
  await mongoose.connect(uri);
  await OrganizationModel.init();
 });
 beforeEach(async()=>{await mongoose.connection.dropDatabase();});
 afterAll(async()=>{await mongoose.disconnect();});

 it("commits all callback writes when the transaction succeeds",async()=>{
  const organization=await withMongoTransaction(async(session)=>{
   const document=new OrganizationModel({name:"Transaction Commit Lab",slug:"transaction-commit-lab"});
   await document.save({session});
   return document;
  });
  expect(await OrganizationModel.countDocuments({_id:organization._id})).toBe(1);
 });

 it("rolls back earlier writes when a later operation fails",async()=>{
  await expect(withMongoTransaction(async(session)=>{
   const document=new OrganizationModel({name:"Transaction Rollback Lab",slug:"transaction-rollback-lab"});
   await document.save({session});
   throw new Error("injected failure after first write");
  })).rejects.toThrow("injected failure after first write");
  expect(await OrganizationModel.countDocuments({slug:"transaction-rollback-lab"})).toBe(0);
 });
});
