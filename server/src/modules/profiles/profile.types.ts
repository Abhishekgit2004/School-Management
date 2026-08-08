import type { Types } from 'mongoose';

export interface PostalAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  mobileNumber: string;
  alternateMobileNumber?: string;
}

export interface ProfileScopeRecord {
  _id: Types.ObjectId;
  organisationId: Types.ObjectId;
  schoolId: Types.ObjectId;
  branchId: Types.ObjectId;
  currentAcademicYearId?: Types.ObjectId;
  currentStandardId?: Types.ObjectId;
  currentClassId?: Types.ObjectId;
  currentDivisionId?: Types.ObjectId;
  userId?: Types.ObjectId;
  isDeleted: boolean;
}
