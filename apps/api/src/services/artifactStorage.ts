import {createHash,createHmac} from "node:crypto";
import {env} from "../config/env.js";
export interface ArtifactStorageConfig {bucket:string;region:string;endpoint:string;accessKeyId:string;secretAccessKey:string;sessionToken?:string;ttlSeconds:number;}
export interface ArtifactHead {contentLength:number;contentType:string;sha256:string;metadataSha256:string;}
const awsEncode=(value:string)=>encodeURIComponent(value).replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());
const sha256=(value:string)=>createHash("sha256").update(value).digest("hex");
const hmac=(key:Buffer|string,value:string)=>createHmac("sha256",key).update(value).digest();
const signingKey=(secret:string,date:string,region:string)=>{const kDate=hmac("AWS4"+secret,date);const kRegion=hmac(kDate,region);const kService=hmac(kRegion,"s3");return hmac(kService,"aws4_request");};
const canonicalQuery=(pairs:Array<[string,string]>)=>pairs.sort(([a,av],[b,bv])=>a.localeCompare(b)||av.localeCompare(bv)).map(([k,v])=>awsEncode(k)+"="+awsEncode(v)).join("&");
export const artifactStorageConfig=():ArtifactStorageConfig|null=>{
 const {ARTIFACT_STORAGE_BUCKET:bucket,ARTIFACT_STORAGE_REGION:region,ARTIFACT_STORAGE_ENDPOINT:endpoint,ARTIFACT_STORAGE_ACCESS_KEY_ID:accessKeyId,ARTIFACT_STORAGE_SECRET_ACCESS_KEY:secretAccessKey,ARTIFACT_STORAGE_SESSION_TOKEN:sessionToken,ARTIFACT_UPLOAD_URL_TTL_SECONDS:ttlSeconds}=env;
 if(!bucket||!accessKeyId||!secretAccessKey)return null;
 return {bucket,region,endpoint:endpoint??"https://s3."+region+".amazonaws.com",accessKeyId,secretAccessKey,sessionToken,ttlSeconds};
};
const objectUrl=(config:ArtifactStorageConfig,key:string)=>{const url=new URL(config.endpoint);const prefix=url.pathname.replace(/\/$/,"");url.pathname=prefix+"/"+awsEncode(config.bucket)+"/"+key.split("/").map(awsEncode).join("/");url.search="";url.hash="";return url;};
const amzDate=(date:Date)=>date.toISOString().replace(/[:-]|\.\d{3}/g,"");
const dateStamp=(date:Date)=>amzDate(date).slice(0,8);
const signPresigned=(method:"GET"|"PUT",config:ArtifactStorageConfig,key:string,headers:Record<string,string>,date=new Date())=>{
 const url=objectUrl(config,key),stamp=amzDate(date),day=dateStamp(date),scope=day+"/"+config.region+"/s3/aws4_request";
 const signedHeaders=Object.keys(headers).map(x=>x.toLowerCase()).sort().join(";");
 const pairs:Array<[string,string]>=[["X-Amz-Algorithm","AWS4-HMAC-SHA256"],["X-Amz-Credential",config.accessKeyId+"/"+scope],["X-Amz-Date",stamp],["X-Amz-Expires",String(config.ttlSeconds)],["X-Amz-SignedHeaders",signedHeaders]];
 if(config.sessionToken)pairs.push(["X-Amz-Security-Token",config.sessionToken]);
 const query=canonicalQuery(pairs);
 const canonicalHeaders=Object.entries(headers).map(([k,v])=>[k.toLowerCase(),v.trim().replace(/\s+/g," ")] as const).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+":"+v+"\n").join("");
 const request=method+"\n"+url.pathname+"\n"+query+"\n"+canonicalHeaders+"\n"+signedHeaders+"\nUNSIGNED-PAYLOAD";
 const stringToSign="AWS4-HMAC-SHA256\n"+stamp+"\n"+scope+"\n"+sha256(request);
 const signature=createHmac("sha256",signingKey(config.secretAccessKey,day,config.region)).update(stringToSign).digest("hex");
 url.search=query+"&X-Amz-Signature="+signature;
 return url.toString();
};
export const createArtifactUploadUrl=(config:ArtifactStorageConfig,key:string,contentType:string,digest:string,now=new Date())=>{
 const checksum=Buffer.from(digest,"hex").toString("base64");
 const url=signPresigned("PUT",config,key,{"content-type":contentType,host:new URL(config.endpoint).host,"x-amz-checksum-sha256":checksum,"x-amz-meta-sha256":digest},now);
 return {url,headers:{"Content-Type":contentType,"x-amz-checksum-sha256":checksum,"x-amz-meta-sha256":digest},expiresAt:new Date(now.getTime()+config.ttlSeconds*1000)};
};
export const createArtifactDownloadUrl=(config:ArtifactStorageConfig,key:string,now=new Date())=>signPresigned("GET",config,key,{host:new URL(config.endpoint).host},now);
export const artifactHeadMatches=(head:ArtifactHead|null,expected:{sizeBytes:number;contentType:string;sha256:string})=>Boolean(head&&head.contentLength===expected.sizeBytes&&head.contentType.toLowerCase()===expected.contentType.toLowerCase()&&head.sha256.toLowerCase()===expected.sha256.toLowerCase()&&head.metadataSha256.toLowerCase()===expected.sha256.toLowerCase());
export const headArtifactObject=async(config:ArtifactStorageConfig,key:string):Promise<ArtifactHead|null>=>{
 const url=objectUrl(config,key),now=new Date(),stamp=amzDate(now),day=dateStamp(now),payloadHash=sha256(""),host=url.host;
 const headers:Record<string,string>={"host":host,"x-amz-checksum-mode":"ENABLED","x-amz-content-sha256":payloadHash,"x-amz-date":stamp};
 if(config.sessionToken)headers["x-amz-security-token"]=config.sessionToken;
 const signedHeaders=Object.keys(headers).sort().join(";");
 const canonicalHeaders=Object.entries(headers).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+":"+v+"\n").join("");
 const canonicalRequest="HEAD\n"+url.pathname+"\n\n"+canonicalHeaders+"\n"+signedHeaders+"\n"+payloadHash;
 const scope=day+"/"+config.region+"/s3/aws4_request";
 const stringToSign="AWS4-HMAC-SHA256\n"+stamp+"\n"+scope+"\n"+sha256(canonicalRequest);
 const signature=createHmac("sha256",signingKey(config.secretAccessKey,day,config.region)).update(stringToSign).digest("hex");
 const authorization="AWS4-HMAC-SHA256 Credential="+config.accessKeyId+"/"+scope+", SignedHeaders="+signedHeaders+", Signature="+signature;
 const response=await fetch(url,{method:"HEAD",headers:{Authorization:authorization,"x-amz-checksum-mode":"ENABLED","x-amz-content-sha256":payloadHash,"x-amz-date":stamp,...(config.sessionToken?{"x-amz-security-token":config.sessionToken}:{})}});
 if(response.status===404)return null;
 if(!response.ok)throw new Error("Artifact storage verification request failed with status "+response.status);
 const size=Number(response.headers.get("content-length"));
 const contentType=response.headers.get("content-type")??"";
 const checksum=response.headers.get("x-amz-checksum-sha256")??"";const digest=checksum?Buffer.from(checksum,"base64").toString("hex"):"";const metadataSha256=response.headers.get("x-amz-meta-sha256")??"";
 if(!Number.isSafeInteger(size)||size<0)return null;
 return {contentLength:size,contentType,sha256:digest,metadataSha256};
};
