import { model, Schema, type Types } from 'mongoose';
import { PERMISSION_SCOPES, type PermissionScope } from '../../enums/permission.enums.js';

export interface UserRoleAssignmentRecord {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  roleId: Types.ObjectId;
  scopeType: PermissionScope;
  organisationId?: Types.ObjectId;
  schoolId?: Types.ObjectId;
  branchId?: Types.ObjectId;
  academicYearId?: Types.ObjectId;
  standardIds: Types.ObjectId[];
  classIds: Types.ObjectId[];
  divisionIds: Types.ObjectId[];
  studentIds: Types.ObjectId[];
  validFrom?: Date;
  validUntil?: Date;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const assignmentSchema = new Schema<UserRoleAssignmentRecord>({
  userId: { type: Schema.Types.ObjectId, required: true, ref: 'User', index: true },
  roleId: { type: Schema.Types.ObjectId, required: true, ref: 'Role', index: true },
  scopeType: { type: String, enum: PERMISSION_SCOPES, required: true },
  organisationId: { type: Schema.Types.ObjectId, index: true },
  schoolId: { type: Schema.Types.ObjectId, index: true },
  branchId: { type: Schema.Types.ObjectId, index: true },
  academicYearId: { type: Schema.Types.ObjectId, index: true },
  standardIds: [{ type: Schema.Types.ObjectId }],
  classIds: [{ type: Schema.Types.ObjectId }],
  divisionIds: [{ type: Schema.Types.ObjectId }],
  studentIds: [{ type: Schema.Types.ObjectId }],
  validFrom: Date,
  validUntil: Date,
  isActive: { type: Boolean, default: true, index: true },
  createdBy: Schema.Types.ObjectId,
  updatedBy: Schema.Types.ObjectId,
}, { timestamps: true, versionKey: 'version' });
assignmentSchema.index({ userId: 1, roleId: 1, organisationId: 1, schoolId: 1, branchId: 1, scopeType: 1 }, { unique: true });
assignmentSchema.index({ userId: 1, isActive: 1, validUntil: 1 });
export const UserRoleAssignmentModel = model<UserRoleAssignmentRecord>('UserRoleAssignment', assignmentSchema);
