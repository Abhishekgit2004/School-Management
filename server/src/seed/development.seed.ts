import { Types } from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { hashPassword } from '../modules/auth/password.service.js';
import { RoleModel } from '../modules/roles/role.model.js';
import { UserRoleAssignmentModel } from '../modules/roles/userRoleAssignment.model.js';
import { UserModel } from '../modules/users/user.model.js';
import { buildDisplayName, normalizeEmail, normalizeMobileNumber } from '../utils/normalization.js';
import { DEV_CREDENTIALS, DEV_IDS } from './seed.constants.js';
import { seedRoles } from './roles.seed.js';
import { seedMasterData } from './masterData.seed.js';
import { seedProfiles } from './profiles.seed.js';
import { seedPhase5 } from './phase5.seed.js';
import { seedPhase6 } from './phase6.seed.js';
import { seedPhase7 } from './phase7.seed.js';
import { seedPhase8 } from './phase8.seed.js';
import { seedPhase9 } from './phase9.seed.js';
import { seedPhase10 } from './phase10.seed.js';
import { seedPhase11 } from './phase11.seed.js';

const id = (value: string) => new Types.ObjectId(value);

export const seedDevelopmentData = async (): Promise<void> => {
  if (!env.ENABLE_DEV_SEED || env.NODE_ENV === 'production') throw new Error('Development seed is disabled. Set ENABLE_DEV_SEED=true outside production.');
  await seedRoles();
  await seedMasterData();
  const users = [
    { _id: id(DEV_IDS.superAdminUserId), firstName:'Platform', lastName:'Administrator', email:DEV_CREDENTIALS.superAdmin.identifier, password:DEV_CREDENTIALS.superAdmin.password, accountType:'super_admin', role:'super_admin', scopeType:'platform' },
    { _id: id(DEV_IDS.principalUserId), firstName:'Local', lastName:'Principal', email:DEV_CREDENTIALS.principal.identifier, password:DEV_CREDENTIALS.principal.password, accountType:'staff', role:'principal', scopeType:'complete_branch' },
    { _id: id(DEV_IDS.teacherUserId), firstName:'Demo', lastName:'Teacher', email:DEV_CREDENTIALS.teacher.identifier, password:DEV_CREDENTIALS.teacher.password, accountType:'staff', role:'subject_teacher', scopeType:'assigned_classes' },
    { _id: id(DEV_IDS.accountantUserId), firstName:'Demo', lastName:'Accountant', email:DEV_CREDENTIALS.accountant.identifier, password:DEV_CREDENTIALS.accountant.password, accountType:'staff', role:'accountant', scopeType:'complete_branch' },
  ] as const;
  for (const item of users) {
    const passwordHash = await hashPassword(item.password);
    const isPlatformUser=item.accountType==='super_admin';
    const userSet={firstName:item.firstName,lastName:item.lastName,displayName:buildDisplayName(item.firstName,item.lastName),email:item.email,normalizedEmail:normalizeEmail(item.email),passwordHash,accountType:item.accountType,status:'active',preferredLanguage:'en',mustChangePassword:false,failedLoginAttempts:0,tokenVersion:0,isDeleted:false,...(!isPlatformUser?{organisationId:id(DEV_IDS.organisationId),schoolId:id(DEV_IDS.schoolId),branchId:id(DEV_IDS.branchId)}:{})};
    await UserModel.updateOne({ _id:item._id }, { $set:userSet,...(isPlatformUser?{$unset:{organisationId:1,schoolId:1,branchId:1}}:{}) }, { upsert:true });
    const role = await RoleModel.findOne({ code:item.role,isSystem:true }); if (!role) throw new Error(`Missing role ${item.role}`);
    const isPlatform=item.accountType==='super_admin';
    const isAcademicAssignment=['assigned_standards','assigned_classes','assigned_division','assigned_students'].includes(item.scopeType);
    const assignmentSet={classIds:item.role==='subject_teacher'?[id(DEV_IDS.classId)]:[],divisionIds:item.role==='subject_teacher'?[id(DEV_IDS.divisionId)]:[],standardIds:item.role==='subject_teacher'?[id(DEV_IDS.standardId)]:[],studentIds:[],isActive:true,...(!isPlatform?{organisationId:id(DEV_IDS.organisationId),schoolId:id(DEV_IDS.schoolId),branchId:id(DEV_IDS.branchId)}:{}),...(isAcademicAssignment?{academicYearId:id(DEV_IDS.academicYearId)}:{})};
    const assignmentUnset={...(isPlatform?{organisationId:1,schoolId:1,branchId:1}:{}),...(!isAcademicAssignment?{academicYearId:1}:{})};
    await UserRoleAssignmentModel.updateOne({ userId:item._id,roleId:role._id,scopeType:item.scopeType }, { $set:assignmentSet,...(Object.keys(assignmentUnset).length?{$unset:assignmentUnset}:{}) }, { upsert:true });
    if (item.accountType === 'staff') {
      const ownRole = await RoleModel.findOne({ code:'staff',isSystem:true });
      if (!ownRole) throw new Error('Missing base staff role');
      await UserRoleAssignmentModel.updateOne({ userId:item._id,roleId:ownRole._id,scopeType:'own' }, { $set:{ organisationId:id(DEV_IDS.organisationId),schoolId:id(DEV_IDS.schoolId),branchId:id(DEV_IDS.branchId),standardIds:[],classIds:[],divisionIds:[],studentIds:[],isActive:true }, $unset:{ academicYearId:1 } }, { upsert:true });
    }
  }

  const parentPasswordless = { _id:id(DEV_IDS.parentUserId), firstName:'Demo',lastName:'Parent',displayName:'Demo Parent',mobileNumber:DEV_CREDENTIALS.parent.mobileNumber,normalizedMobileNumber:normalizeMobileNumber(DEV_CREDENTIALS.parent.mobileNumber),accountType:'parent',status:'active',preferredLanguage:'hi',mustChangePassword:false,failedLoginAttempts:0,tokenVersion:0,organisationId:id(DEV_IDS.organisationId),schoolId:id(DEV_IDS.schoolId),branchId:id(DEV_IDS.branchId),isDeleted:false };
  await UserModel.updateOne({ _id:parentPasswordless._id }, { $set:parentPasswordless }, { upsert:true });
  const parentRole=await RoleModel.findOne({ code:'parent_guardian',isSystem:true }); if(!parentRole) throw new Error('Missing parent role');
  await UserRoleAssignmentModel.updateOne({ userId:parentPasswordless._id,roleId:parentRole._id,scopeType:'assigned_students' }, { $set:{ organisationId:id(DEV_IDS.organisationId),schoolId:id(DEV_IDS.schoolId),branchId:id(DEV_IDS.branchId),academicYearId:id(DEV_IDS.academicYearId),studentIds:[id(DEV_IDS.studentId)],standardIds:[],classIds:[],divisionIds:[],isActive:true } }, { upsert:true });
  await seedProfiles();
  await seedPhase5();
  await seedPhase6();
  await seedPhase7();
  await seedPhase8();
  await seedPhase9();
  await seedPhase10();
  await seedPhase11();
  logger.info({ credentials: DEV_CREDENTIALS, tenantIds: DEV_IDS }, 'Local development accounts and profiles seeded');
};

if (process.argv[1]?.endsWith('development.seed.ts')) { await connectDatabase(); try { await seedDevelopmentData(); } finally { await disconnectDatabase(); } }
