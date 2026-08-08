import multer from 'multer';
import { env } from '../config/env.js';
const documentMimeTypes=new Set(['application/pdf','image/jpeg','image/png','image/webp']);
const spreadsheetMimeTypes=new Set(['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel']);
const createUpload=(maxMb:number,allowed:Set<string>)=>multer({storage:multer.memoryStorage(),limits:{fileSize:maxMb*1024*1024,files:1},fileFilter:(_request,file,callback)=>callback(null,allowed.has(file.mimetype))});
export const documentUpload=createUpload(env.MAX_DOCUMENT_SIZE_MB,documentMimeTypes).single('file');
export const spreadsheetUpload=createUpload(env.MAX_IMPORT_SIZE_MB,spreadsheetMimeTypes).single('file');
