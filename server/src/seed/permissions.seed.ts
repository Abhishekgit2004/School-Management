import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { logger } from '../config/logger.js';
import { PERMISSION_DEFINITIONS } from '../modules/permissions/permission.constants.js';
import { PermissionDefinitionModel } from '../modules/permissions/permission.model.js';

export const seedPermissions = async (): Promise<void> => {
  for (const permission of PERMISSION_DEFINITIONS) {
    await PermissionDefinitionModel.updateOne({ code: permission.code }, { $set: { ...permission, isSystem: true } }, { upsert: true });
  }
  logger.info({ count: PERMISSION_DEFINITIONS.length }, 'Permission definitions seeded');
};

if (process.argv[1]?.endsWith('permissions.seed.ts')) {
  await connectDatabase();
  try { await seedPermissions(); } finally { await disconnectDatabase(); }
}
