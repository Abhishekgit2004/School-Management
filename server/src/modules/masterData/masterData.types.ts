import type { Document, Model, Types } from 'mongoose';

export interface ScopedMasterRecord extends Document {
  _id: Types.ObjectId;
  organisationId?: Types.ObjectId;
  schoolId?: Types.ObjectId;
  branchId?: Types.ObjectId;
  academicYearId?: Types.ObjectId;
  standardId?: Types.ObjectId;
  classId?: Types.ObjectId;
  divisionId?: Types.ObjectId;
  status?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

export type ScopedMasterModel = Model<ScopedMasterRecord>;

export interface MasterListQuery {
  page: number;
  limit: number;
  search?: string;
  status?: string;
  organisationId?: string;
  schoolId?: string;
  branchId?: string;
  academicYearId?: string;
  standardId?: string;
  classId?: string;
  divisionId?: string;
  shiftId?: string;
  subjectType?: string;
  holidayType?: string;
  fromDate?: string;
  toDate?: string;
}

export interface MasterListResult {
  items: ScopedMasterRecord[];
  total: number;
}

/**
 * Maps access-context dimensions to their persisted MongoDB fields.
 * Parent resources such as School and Branch use `_id` for their own scope.
 */
export interface ScopeFieldMap {
  organisation?: string;
  school?: string;
  branch?: string;
  academicYear?: string;
  standard?: string;
  class?: string;
  division?: string;
}

export interface LocalizedText {
  en: string;
  hi?: string;
  mr?: string;
}
