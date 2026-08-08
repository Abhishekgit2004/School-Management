import { model, Schema, type Types } from 'mongoose';
export const FILE_ENTITY_TYPES=['admission','student','guardian','employee','homework','study_material','question_paper','expense','warning','discipline','achievement','event','sport','vehicle'] as const;
export type FileEntityType=typeof FILE_ENTITY_TYPES[number];
export interface FileAssetRecord { _id:Types.ObjectId; organisationId:Types.ObjectId; schoolId:Types.ObjectId; branchId:Types.ObjectId; entityType:FileEntityType; entityId:Types.ObjectId; documentType:string; originalName:string; storageKey:string; storageDriver:'local'|'s3'; mimeType:string; size:number; checksum:string; status:'active'|'archived'; uploadedBy:Types.ObjectId; isDeleted:boolean; deletedAt?:Date; deletedBy?:Types.ObjectId; createdAt:Date; updatedAt:Date; version:number; }
const schema=new Schema<FileAssetRecord>({
 organisationId:{type:Schema.Types.ObjectId,required:true,index:true},schoolId:{type:Schema.Types.ObjectId,required:true,index:true},branchId:{type:Schema.Types.ObjectId,required:true,index:true},
 entityType:{type:String,enum:FILE_ENTITY_TYPES,required:true,index:true},entityId:{type:Schema.Types.ObjectId,required:true,index:true},documentType:{type:String,required:true,trim:true,maxlength:80},
 originalName:{type:String,required:true,trim:true,maxlength:255},storageKey:{type:String,required:true,unique:true},storageDriver:{type:String,enum:['local','s3'],required:true},mimeType:{type:String,required:true,maxlength:120},size:{type:Number,required:true,min:1},checksum:{type:String,required:true,maxlength:128},status:{type:String,enum:['active','archived'],default:'active'},uploadedBy:{type:Schema.Types.ObjectId,required:true},isDeleted:{type:Boolean,default:false,index:true},deletedAt:Date,deletedBy:Schema.Types.ObjectId,
},{timestamps:true,versionKey:'version'});
schema.index({organisationId:1,branchId:1,entityType:1,entityId:1,isDeleted:1});
export const FileAssetModel=model<FileAssetRecord>('FileAsset',schema);
