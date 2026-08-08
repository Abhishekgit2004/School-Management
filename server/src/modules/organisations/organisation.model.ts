import { model, Schema, type Types } from 'mongoose';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../../enums/auth.enums.js';

export interface OrganisationRecord {
  _id: Types.ObjectId;
  name: string;
  code: string;
  legalName?: string;
  defaultLanguage: SupportedLanguage;
  timezone: string;
  contactEmail?: string;
  contactPhone?: string;
  status: 'active' | 'inactive';
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  isDeleted: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}
const schema = new Schema<OrganisationRecord>({
  name:{type:String,required:true,trim:true,maxlength:160},code:{type:String,required:true,trim:true,uppercase:true,maxlength:30},legalName:{type:String,trim:true,maxlength:220},
  defaultLanguage:{type:String,enum:SUPPORTED_LANGUAGES,default:'en'},timezone:{type:String,required:true,default:'Asia/Kolkata',maxlength:80},contactEmail:{type:String,trim:true,lowercase:true,maxlength:254},contactPhone:{type:String,trim:true,maxlength:20},
  status:{type:String,enum:['active','inactive'],default:'active',index:true},createdBy:Schema.Types.ObjectId,updatedBy:Schema.Types.ObjectId,isDeleted:{type:Boolean,default:false,index:true},deletedAt:Date,deletedBy:Schema.Types.ObjectId,
},{timestamps:true,versionKey:'version'});
schema.index({code:1},{unique:true,partialFilterExpression:{isDeleted:false}});
schema.index({name:1,status:1,isDeleted:1});
export const OrganisationModel=model<OrganisationRecord>('Organisation',schema);
