import mongoose,{Schema} from "mongoose";
export interface DatasetVersionDocument extends mongoose.Document {organization:mongoose.Types.ObjectId;dataset:mongoose.Types.ObjectId;version:string;sha256:string;schemaDigest?:string;sourceSnapshotReference?:string;recordCount?:number;sizeBytes?:number;collectedAt?:Date;transformationDescription?:string;parentVersions:mongoose.Types.ObjectId[];createdBy:mongoose.Types.ObjectId;createdAt:Date;}
const schema=new Schema<DatasetVersionDocument>({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 dataset:{type:Schema.Types.ObjectId,ref:"Dataset",required:true,immutable:true},
 version:{type:String,required:true,trim:true,minlength:1,maxlength:64,match:/^[0-9A-Za-z][0-9A-Za-z.+_-]*$/,immutable:true},
 sha256:{type:String,required:true,trim:true,match:/^(sha256:)?[a-fA-F0-9]{64}$/,immutable:true},
 schemaDigest:{type:String,trim:true,match:/^(sha256:)?[a-fA-F0-9]{64}$/,immutable:true},
 sourceSnapshotReference:{type:String,trim:true,maxlength:500,immutable:true},
 recordCount:{type:Number,min:0,max:Number.MAX_SAFE_INTEGER,immutable:true},
 sizeBytes:{type:Number,min:0,max:Number.MAX_SAFE_INTEGER,immutable:true},
 collectedAt:{type:Date,immutable:true},
 transformationDescription:{type:String,trim:true,minlength:10,maxlength:2000,immutable:true},
 parentVersions:{type:[{type:Schema.Types.ObjectId,ref:"DatasetVersion"}],default:[],immutable:true},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true}
},{timestamps:{createdAt:true,updatedAt:false},versionKey:false});
schema.index({organization:1,dataset:1,version:1},{unique:true});schema.index({organization:1,dataset:1,createdAt:-1});schema.index({organization:1,parentVersions:1});
schema.pre("save",function(){if(!this.isNew)throw new Error("Dataset versions are immutable");});
for(const op of ["findOneAndUpdate","updateOne","updateMany","deleteOne","deleteMany","findOneAndDelete","replaceOne"] as const)schema.pre(op,function(){throw new Error("Dataset versions are immutable");});
export const DatasetVersionModel=mongoose.model<DatasetVersionDocument>("DatasetVersion",schema);
