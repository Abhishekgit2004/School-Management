import { fileTypeFromBuffer } from 'file-type';
import { Types } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { AdmissionApplicationModel } from '../admissions/admission.model.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { ExpenseModel } from '../expenses/expense.model.js';
import { GuardianModel } from '../guardians/guardian.model.js';
import { assertProfileAccess } from '../profiles/profileAccess.service.js';
import { assertMasterAccess } from '../masterData/masterData.access.js';
import { assertActivityAccess, assignedStudentIdsForPermission } from '../phase11/phase11.access.js';
import { WarningModel } from '../warnings/warning.model.js';
import { DisciplineIncidentModel } from '../discipline/discipline.model.js';
import { AchievementModel } from '../achievements/achievement.model.js';
import { EventModel, EventParticipantModel } from '../events/event.model.js';
import { SportModel, SportsParticipationModel } from '../sports/sport.model.js';
import { StudentTransportAssignmentModel, TransportRouteModel, VehicleModel } from '../transport/transport.model.js';
import { StudentModel } from '../students/student.model.js';
import { HomeworkModel } from '../homework/homework.model.js';
import { StudyMaterialModel } from '../studyMaterials/studyMaterial.model.js';
import { assertHomeworkAccess } from '../homework/homework.service.js';
import { assertStudyMaterialAccess } from '../studyMaterials/studyMaterial.service.js';
import { QuestionPaperModel } from '../questionPapers/questionPaper.model.js';
import { assertQuestionPaperAccess } from '../questionPapers/questionPaper.service.js';
import { FileAssetModel, type FileEntityType } from './fileAsset.model.js';
import { getPrivateFileAccess, storePrivateFile } from './storage.service.js';

type UploadFile = {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
};

type FilePolicy = { model: { findOne: (filter: Record<string, unknown>) => any }; view: string; manage: string; student?: boolean; academicResource?: 'homework' | 'study_material' | 'question_paper'; financialResource?: 'expense'; activityResource?: boolean; masterResource?: boolean; catalogueResource?: 'event' | 'sport' | 'vehicle'; };

const policy: Record<FileEntityType, FilePolicy> = {
  student: { model: StudentModel, view: 'student.view', manage: 'student.update', student: true },
  guardian: { model: GuardianModel, view: 'guardian.view', manage: 'guardian.update' },
  employee: { model: EmployeeModel, view: 'employee.view', manage: 'employee.update' },
  admission: { model: AdmissionApplicationModel, view: 'admission.view', manage: 'admission.update' },
  homework: { model: HomeworkModel, view: 'homework.view', manage: 'homework.update', academicResource: 'homework' },
  study_material: { model: StudyMaterialModel, view: 'studyMaterial.view', manage: 'studyMaterial.update', academicResource: 'study_material' },
  question_paper: { model: QuestionPaperModel, view: 'questionPaper.view', manage: 'questionPaper.upload', academicResource: 'question_paper' },
  expense: { model: ExpenseModel, view: 'expenses.view', manage: 'expenses.create', financialResource: 'expense' },
  warning: { model: WarningModel, view: 'warning.view', manage: 'warning.create', activityResource: true },
  discipline: { model: DisciplineIncidentModel, view: 'discipline.view', manage: 'discipline.manage', masterResource: true },
  achievement: { model: AchievementModel, view: 'achievement.view', manage: 'achievement.create', activityResource: true },
  event: { model: EventModel, view: 'event.view', manage: 'event.manage', catalogueResource: 'event' },
  sport: { model: SportModel, view: 'sports.view', manage: 'sports.manage', catalogueResource: 'sport' },
  vehicle: { model: VehicleModel, view: 'transport.view', manage: 'transport.manage', catalogueResource: 'vehicle' },
};

const assertFilePolicyAccess = async (
  userId: string,
  permission: string,
  target: any,
  filePolicy: FilePolicy,
) => {
  if (filePolicy.academicResource === 'homework') {
    await assertHomeworkAccess(userId, target, permission);
    return;
  }
  if (filePolicy.academicResource === 'study_material') {
    await assertStudyMaterialAccess(userId, target, permission);
    return;
  }
  if (filePolicy.academicResource === 'question_paper') {
    await assertQuestionPaperAccess(userId, target, permission);
    return;
  }
  if (filePolicy.financialResource === 'expense') {
    await assertMasterAccess(userId, permission, { organisationId:String(target.organisationId), schoolId:String(target.schoolId), branchId:String(target.branchId), academicYearId:String(target.academicYearId) });
    return;
  }
  if (filePolicy.activityResource) {
    await assertActivityAccess(userId, permission, { organisationId:String(target.organisationId), schoolId:String(target.schoolId), branchId:String(target.branchId), academicYearId:String(target.academicYearId), ...(target.standardId?{standardId:String(target.standardId)}:{}), ...(target.classId?{classId:String(target.classId)}:{}), ...(target.divisionId?{divisionId:String(target.divisionId)}:{}), ...(target.studentId?{studentId:String(target.studentId)}:{}) });
    return;
  }
  if (filePolicy.catalogueResource) {
    const studentIds = await assignedStudentIdsForPermission(userId, permission);
    if (!studentIds.length) {
      await assertMasterAccess(userId, permission, { organisationId:String(target.organisationId), schoolId:String(target.schoolId), branchId:String(target.branchId), ...(target.academicYearId?{academicYearId:String(target.academicYearId)}:{}) });
      return;
    }
    if (filePolicy.catalogueResource === 'event') {
      const students = await StudentModel.find({ _id: { $in: studentIds }, isDeleted: false }).select('currentStandardId currentClassId currentDivisionId');
      const participant = await EventParticipantModel.exists({ eventId: target._id, studentId: { $in: studentIds } });
      const visibleByAcademicScope = students.some((student) =>
        (student.currentStandardId && target.standardIds?.some((value: Types.ObjectId) => value.equals(student.currentStandardId))) ||
        (student.currentClassId && target.classIds?.some((value: Types.ObjectId) => value.equals(student.currentClassId))) ||
        (student.currentDivisionId && target.divisionIds?.some((value: Types.ObjectId) => value.equals(student.currentDivisionId))),
      );
      if (!participant && !visibleByAcademicScope) throw new ApiError(404, 'Linked record was not found');
      if (!['published','in_progress','completed'].includes(target.status)) throw new ApiError(404, 'Linked record was not found');
      return;
    }
    if (filePolicy.catalogueResource === 'sport') {
      if (!await SportsParticipationModel.exists({ sportId: target._id, studentId: { $in: studentIds }, status: 'active' })) throw new ApiError(404, 'Linked record was not found');
      return;
    }
    const assignments = await StudentTransportAssignmentModel.find({ studentId: { $in: studentIds }, status: 'active' }).select('routeId');
    const route = await TransportRouteModel.exists({ _id: { $in: assignments.map((item) => item.routeId) }, vehicleId: target._id, status: 'active' });
    if (!route) throw new ApiError(404, 'Linked record was not found');
    return;
  }
  if (filePolicy.masterResource) {
    await assertMasterAccess(userId, permission, { organisationId:String(target.organisationId), schoolId:String(target.schoolId), branchId:String(target.branchId), ...(target.academicYearId?{academicYearId:String(target.academicYearId)}:{}) });
    return;
  }
  await assertProfileAccess(userId, permission, target as never, filePolicy.student);
};

const loadEntity = async (entityType: FileEntityType, entityId: string) => {
  const filePolicy = policy[entityType];
  const entity = await filePolicy.model.findOne({ _id: entityId, isDeleted: false });
  if (!entity) throw new ApiError(404, 'Linked record was not found');
  return entity;
};

export const uploadEntityFile = async (
  userId: string,
  input: {
    organisationId: string;
    schoolId: string;
    branchId: string;
    entityType: FileEntityType;
    entityId: string;
    documentType: string;
  },
  file: UploadFile,
) => {
  const filePolicy = policy[input.entityType];
  const target = await loadEntity(input.entityType, input.entityId);
  await assertFilePolicyAccess(userId, filePolicy.manage, target, filePolicy);
  if (input.entityType === 'homework' && target.status !== 'draft') {
    throw new ApiError(409, 'Files can only be added to draft homework');
  }
  if (input.entityType === 'study_material' && target.status !== 'draft') {
    throw new ApiError(409, 'Files can only be added to draft study material');
  }
  if (input.entityType === 'question_paper' && target.status !== 'draft') {
    throw new ApiError(409, 'Files can only be added to draft question papers');
  }
  if (input.entityType === 'expense' && !['draft','pending','rejected'].includes(target.status)) {
    throw new ApiError(409, 'Bills can only be added before an expense is approved');
  }

  if (
    String(target.organisationId) !== input.organisationId ||
    String(target.schoolId) !== input.schoolId ||
    String(target.branchId) !== input.branchId
  ) {
    throw new ApiError(404, 'Linked record was not found');
  }

  const detected = await fileTypeFromBuffer(file.buffer);
  if (!detected || detected.mime !== file.mimetype) {
    throw new ApiError(422, 'Uploaded file content does not match its declared type');
  }

  const stored = await storePrivateFile(file.buffer, file.originalname, file.mimetype, input.entityType);
  return FileAssetModel.create({
    ...input,
    entityId: new Types.ObjectId(input.entityId),
    organisationId: new Types.ObjectId(input.organisationId),
    schoolId: new Types.ObjectId(input.schoolId),
    branchId: new Types.ObjectId(input.branchId),
    originalName: file.originalname,
    storageKey: stored.key,
    storageDriver: stored.driver,
    mimeType: file.mimetype,
    size: file.size,
    checksum: stored.checksum,
    status: 'active',
    uploadedBy: new Types.ObjectId(userId),
    isDeleted: false,
  });
};

export const listEntityFiles = async (userId: string, entityType: FileEntityType, entityId: string) => {
  const filePolicy = policy[entityType];
  const target = await loadEntity(entityType, entityId);
  await assertFilePolicyAccess(userId, filePolicy.view, target, filePolicy);
  return FileAssetModel.find({ entityType, entityId, isDeleted: false }).sort({ createdAt: -1 });
};

export const accessEntityFile = async (userId: string, fileId: string) => {
  const file = await FileAssetModel.findOne({ _id: fileId, isDeleted: false });
  if (!file) throw new ApiError(404, 'File was not found');
  const filePolicy = policy[file.entityType as FileEntityType];
  const target = await loadEntity(file.entityType, file.entityId.toString());
  await assertFilePolicyAccess(userId, filePolicy.view, target, filePolicy);
  return { file, access: await getPrivateFileAccess(file.storageKey, file.storageDriver) };
};

export const archiveEntityFile = async (userId: string, fileId: string) => {
  const file = await FileAssetModel.findOne({ _id: fileId, isDeleted: false });
  if (!file) throw new ApiError(404, 'File was not found');
  const filePolicy = policy[file.entityType as FileEntityType];
  const target = await loadEntity(file.entityType, file.entityId.toString());
  await assertFilePolicyAccess(userId, filePolicy.manage, target, filePolicy);
  if (file.entityType === 'homework' && target.status !== 'draft') throw new ApiError(409, 'Published homework files are immutable');
  if (file.entityType === 'study_material' && target.status !== 'draft') throw new ApiError(409, 'Published study-material files are immutable');
  if (file.entityType === 'question_paper' && target.status !== 'draft') throw new ApiError(409, 'Approved or locked question-paper files are immutable');
  if (file.entityType === 'expense' && !['draft','pending','rejected'].includes(target.status)) throw new ApiError(409, 'Approved expense bills are immutable');
  file.set({
    isDeleted: true,
    deletedAt: new Date(),
    deletedBy: new Types.ObjectId(userId),
    status: 'archived',
  });
  return file.save();
};
