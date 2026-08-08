import { model, Schema, type Types } from 'mongoose';
import { ACCOUNT_TYPES, type AccountType } from '../../enums/auth.enums.js';
import { PERMISSION_SCOPES, type PermissionScope } from '../../enums/permission.enums.js';

export interface RolePermissionRecord { code: string; scopes: PermissionScope[]; }
export interface RoleRecord {
  _id: Types.ObjectId;
  code: string;
  name: string;
  description: string;
  accountTypes: AccountType[];
  permissions: RolePermissionRecord[];
  organisationId?: Types.ObjectId;
  schoolId?: Types.ObjectId;
  isSystem: boolean;
  isDeleted: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const rolePermissionSchema = new Schema<RolePermissionRecord>({
  code: { type: String, required: true },
  scopes: [{ type: String, enum: PERMISSION_SCOPES, required: true }],
}, { _id: false });

const roleSchema = new Schema<RoleRecord>({
  code: { type: String, required: true, trim: true, lowercase: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, required: true, trim: true, maxlength: 500 },
  accountTypes: [{ type: String, enum: ACCOUNT_TYPES, required: true }],
  permissions: { type: [rolePermissionSchema], default: [] },
  organisationId: { type: Schema.Types.ObjectId, index: true },
  schoolId: { type: Schema.Types.ObjectId, index: true },
  isSystem: { type: Boolean, default: false },
  isDeleted: { type: Boolean, default: false, index: true },
  createdBy: Schema.Types.ObjectId,
  updatedBy: Schema.Types.ObjectId,
}, { timestamps: true, versionKey: 'version' });
roleSchema.index({ organisationId: 1, schoolId: 1, code: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });
export const RoleModel = model<RoleRecord>('Role', roleSchema);
