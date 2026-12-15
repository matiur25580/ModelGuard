import mongoose,{Schema} from "mongoose";
export const DATASET_SOURCE_TYPES=["internal","external","synthetic","public","vendor","generated"] as const;
export const DATASET_CLASSIFICATIONS=["public","internal","confidential","restricted"] as const;
export interface DatasetDocument extends mongoose.Document {organization:mongoose.Types.ObjectId;name:string;key:string;description?:string;purpose:string;sourceType:typeof DATASET_SOURCE_TYPES[number];sourceReference:string;license?:string;classification:typeof DATASET_CLASSIFICATIONS[number];owner:mongoose.Types.ObjectId;status:"active"|"archived";createdBy:mongoose.Types.ObjectId;createdAt:Date;updatedAt:Date;}
const schema=new Schema<DatasetDocument>({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 name:{type:String,required:true,trim:true,minlength:2,maxlength:140,immutable:true},
 key:{type:String,required:true,trim:true,lowercase:true,match:/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/,maxlength:80,immutable:true},
 description:{type:String,trim:true,maxlength:2000,immutable:true},
 purpose:{type:String,required:true,trim:true,minlength:10,maxlength:1000,immutable:true},
 sourceType:{type:String,enum:DATASET_SOURCE_TYPES,required:true,immutable:true},
 sourceReference:{type:String,required:true,trim:true,maxlength:500,immutable:true},
 license:{type:String,trim:true,maxlength:160,immutable:true},
 classification:{type:String,enum:DATASET_CLASSIFICATIONS,default:"internal",required:true,immutable:true},
 owner:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 status:{type:String,enum:["active","archived"],default:"active",required:true},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true}
},{timestamps:true,versionKey:false});
schema.index({organization:1,key:1},{unique:true});schema.index({organization:1,status:1,updatedAt:-1});
schema.pre("save",function(){if(!this.isNew&&this.modifiedPaths().some(p=>p!=="status"))throw new Error("Dataset provenance metadata is immutable");});
for(const op of ["findOneAndUpdate","updateOne","updateMany","deleteOne","deleteMany","findOneAndDelete","replaceOne"] as const)schema.pre(op,function(){throw new Error("Dataset records cannot be mutated through query updates");});
export const DatasetModel=mongoose.model<DatasetDocument>("Dataset",schema);
