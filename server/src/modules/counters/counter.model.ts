import { model, Schema, type Types } from 'mongoose';
export interface CounterRecord { _id: Types.ObjectId; organisationId: Types.ObjectId; branchId: Types.ObjectId; academicYearId?: Types.ObjectId; key: string; value: number; createdAt: Date; updatedAt: Date; }
const schema = new Schema<CounterRecord>({
  organisationId:{type:Schema.Types.ObjectId,required:true,index:true},
  branchId:{type:Schema.Types.ObjectId,required:true,index:true},
  academicYearId:{type:Schema.Types.ObjectId,index:true},
  key:{type:String,required:true,trim:true,maxlength:60},
  value:{type:Number,required:true,default:0,min:0},
},{timestamps:true,versionKey:'version'});
schema.index({organisationId:1,branchId:1,academicYearId:1,key:1},{unique:true});
export const CounterModel=model<CounterRecord>('Counter',schema);
