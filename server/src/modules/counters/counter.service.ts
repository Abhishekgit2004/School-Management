import type { ClientSession, Types } from 'mongoose';
import { CounterModel } from './counter.model.js';
interface SequenceInput { organisationId: Types.ObjectId; branchId: Types.ObjectId; academicYearId?: Types.ObjectId; key: string; prefix: string; pad?: number; session?: ClientSession; }
export const nextSequence = async ({ organisationId, branchId, academicYearId, key, prefix, pad=6, session }: SequenceInput): Promise<string> => {
  const record = await CounterModel.findOneAndUpdate(
    { organisationId, branchId, ...(academicYearId ? { academicYearId } : {}), key },
    { $inc: { value: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true, ...(session ? { session } : {}) },
  );
  if (!record) throw new Error(`Unable to generate sequence for ${key}`);
  return `${prefix}${String(record.value).padStart(pad,'0')}`;
};
