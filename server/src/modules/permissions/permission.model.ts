import { model, Schema, type Types } from 'mongoose';
import { PERMISSION_SCOPES, type PermissionScope } from '../../enums/permission.enums.js';

export interface PermissionDefinitionRecord {
  _id: Types.ObjectId;
  code: string;
  module: string;
  action: string;
  description: string;
  allowedScopes: PermissionScope[];
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const permissionSchema = new Schema<PermissionDefinitionRecord>({
  code: { type: String, required: true, unique: true, trim: true, index: true },
  module: { type: String, required: true, trim: true, index: true },
  action: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  allowedScopes: [{ type: String, enum: PERMISSION_SCOPES, required: true }],
  isSystem: { type: Boolean, default: true },
}, { timestamps: true, versionKey: 'version' });
export const PermissionDefinitionModel = model<PermissionDefinitionRecord>('PermissionDefinition', permissionSchema);
