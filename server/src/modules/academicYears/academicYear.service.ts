import { Types } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import {
  assertMasterAccess,
  contextFromRecord,
} from '../masterData/masterData.access.js';
import {
  convertObjectIds,
  normaliseCode,
  pickDefined,
} from '../masterData/payload.utils.js';
import { requireBranch } from '../masterData/reference.service.js';
import { createScopedCrudService } from '../masterData/scopedCrud.service.js';
import type {
  ScopedMasterModel,
  ScopedMasterRecord,
} from '../masterData/masterData.types.js';
import { AcademicYearModel } from './academicYear.model.js';

const fields = [
  'organisationId',
  'schoolId',
  'branchId',
  'name',
  'code',
  'startDate',
  'endDate',
  'status',
] as const;

const assertMutable = (item: ScopedMasterRecord) => {
  if (String(item.status) !== 'draft') {
    throw new ApiError(
      409,
      'Only draft academic years can be changed or archived',
    );
  }
};

const validateDateRange = (
  input: Record<string, unknown>,
  existing?: ScopedMasterRecord,
): void => {
  const current = existing as unknown as
    | { startDate?: Date; endDate?: Date }
    | undefined;
  const startDate = new Date(String(input.startDate ?? current?.startDate));
  const endDate = new Date(String(input.endDate ?? current?.endDate));

  if (
    Number.isNaN(startDate.getTime()) ||
    Number.isNaN(endDate.getTime()) ||
    endDate <= startDate
  ) {
    throw new ApiError(400, 'Academic-year dates are invalid');
  }
};

const crud = createScopedCrudService({
  model: AcademicYearModel as unknown as ScopedMasterModel,
  resource: 'academicYear',
  viewPermission: 'academicYear.view',
  managePermission: 'academicYear.manage',
  tenantLevel: 'branch',
  selfContextField: 'academicYearId',
  scopeFields: { academicYear: '_id' },
  searchFields: ['name', 'code'],
  filterFields: ['status', 'organisationId', 'schoolId', 'branchId'],
  prepareCreate: async (input) => {
    await requireBranch(
      String(input.branchId),
      String(input.organisationId),
      String(input.schoolId),
    );
    validateDateRange(input);
    return convertObjectIds(
      {
        ...pickDefined(input, fields),
        code: normaliseCode(input.code),
        status: 'draft',
      },
      ['organisationId', 'schoolId', 'branchId'],
    );
  },
  prepareUpdate: async (input, _actorId, existing) => {
    validateDateRange(input, existing);
    const payload = pickDefined(input, [
      'name',
      'code',
      'startDate',
      'endDate',
    ]);
    if (payload.code) payload.code = normaliseCode(payload.code);
    return payload;
  },
  assertMutable,
});

export const academicYearService = {
  ...crud,

  activate: async (userId: string, id: string, actorId: string) => {
    const item = await AcademicYearModel.findOne({ _id: id, isDeleted: false });
    if (!item) throw new ApiError(404, 'Academic year was not found');

    await assertMasterAccess(
      userId,
      'academicYear.manage',
      contextFromRecord(item as unknown as ScopedMasterRecord),
    );

    if (item.status !== 'draft') {
      throw new ApiError(409, 'Only a draft academic year can be activated');
    }

    const existing = await AcademicYearModel.exists({
      branchId: item.branchId,
      status: 'active',
      isDeleted: false,
      _id: { $ne: item._id },
    });
    if (existing) {
      throw new ApiError(
        409,
        'Another academic year is already active for this branch',
      );
    }

    item.status = 'active';
    item.updatedBy = new Types.ObjectId(actorId);
    return item.save();
  },

  close: async (userId: string, id: string, actorId: string) => {
    const item = await AcademicYearModel.findOne({ _id: id, isDeleted: false });
    if (!item) throw new ApiError(404, 'Academic year was not found');

    await assertMasterAccess(
      userId,
      'academicYear.close',
      contextFromRecord(item as unknown as ScopedMasterRecord),
    );

    if (!['active', 'closing'].includes(item.status)) {
      throw new ApiError(409, 'Only an active academic year can be closed');
    }

    item.status = 'closed';
    item.closedAt = new Date();
    item.closedBy = new Types.ObjectId(actorId);
    item.updatedBy = new Types.ObjectId(actorId);
    return item.save();
  },
};
