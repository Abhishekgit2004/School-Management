import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/apiError.js';
const s3 = env.STORAGE_DRIVER === 's3' ? new S3Client({
  region:env.AWS_REGION,
  ...(env.AWS_S3_ENDPOINT?{endpoint:env.AWS_S3_ENDPOINT}:{}),
  forcePathStyle:env.AWS_S3_FORCE_PATH_STYLE,
  credentials:{accessKeyId:env.AWS_ACCESS_KEY_ID,secretAccessKey:env.AWS_SECRET_ACCESS_KEY},
}) : null;
export interface StoredFile { key:string; checksum:string; driver:'local'|'s3'; }
const safeExtension=(name:string):string=>{const part=name.split('.').pop()?.toLowerCase();return part&&/^[a-z0-9]{1,10}$/.test(part)?`.${part}`:'';};
export const storePrivateFile=async(buffer:Buffer,originalName:string,mimeType:string,folder:string):Promise<StoredFile>=>{
 const checksum=createHash('sha256').update(buffer).digest('hex');
 const key=`${folder}/${new Date().toISOString().slice(0,10)}/${randomUUID()}${safeExtension(originalName)}`;
 if(env.STORAGE_DRIVER==='s3'){
  if(!s3)throw new ApiError(500,'S3 storage is not configured');
  await s3.send(new PutObjectCommand({Bucket:env.AWS_S3_BUCKET,Key:key,Body:buffer,ContentType:mimeType,Metadata:{checksum}}));
 }else{
  const target=resolve(env.PRIVATE_UPLOAD_DIR,key);await mkdir(dirname(target),{recursive:true});await writeFile(target,buffer,{flag:'wx'});
 }
 return {key,checksum,driver:env.STORAGE_DRIVER};
};
export const getPrivateFileAccess=async(key:string,driver:'local'|'s3'):Promise<{url?:string;buffer?:Buffer}>=>{
 if(driver==='s3'){
  if(!s3)throw new ApiError(500,'S3 storage is not configured');
  const url=await getSignedUrl(s3,new GetObjectCommand({Bucket:env.AWS_S3_BUCKET,Key:key}),{expiresIn:env.FILE_ACCESS_TOKEN_EXPIRES_SECONDS});return {url};
 }
 const base=resolve(env.PRIVATE_UPLOAD_DIR);const target=resolve(base,key);const relativePath=relative(base,target);if(relativePath.startsWith('..')||relativePath.includes('..\\')||relativePath.includes('../'))throw new ApiError(400,'Invalid storage key');return {buffer:await readFile(target)};
};

export const deletePrivateFile=async(key:string,driver:'local'|'s3'):Promise<void>=>{
 if(driver==='s3'){
  if(!s3)throw new ApiError(500,'S3 storage is not configured');
  await s3.send(new DeleteObjectCommand({Bucket:env.AWS_S3_BUCKET,Key:key}));
  return;
 }
 const base=resolve(env.PRIVATE_UPLOAD_DIR);const target=resolve(base,key);const relativePath=relative(base,target);
 if(relativePath.startsWith('..')||relativePath.includes('..\\')||relativePath.includes('../'))throw new ApiError(400,'Invalid storage key');
 await rm(target,{force:true});
};
