import { ApiError } from '../../utils/apiError.js';
import { LecturePeriodModel } from '../lecturePeriods/lecturePeriod.model.js';
import {
  convertObjectIds,
  normaliseCode,
  pickDefined,
} from '../masterData/payload.utils.js';
import { requireAcademicYear } from '../masterData/reference.service.js';
import { createScopedCrudService } from '../masterData/scopedCrud.service.js';
import type {
  ScopedMasterModel,
  ScopedMasterRecord,
} from '../masterData/masterData.types.js';
import { ShiftModel } from './shift.model.js';

const fields = [
  'organisationId',
  'schoolId',
  'branchId',
  'academicYearId',
  'name',
  'code',
  'startTime',
  'endTime',
  'workingDays',
  'status',
] as const;

const validate = async (
  input: Record<string, unknown>,
  existing?: ScopedMasterRecord,
): Promise<void> => {
  const current = existing as unknown as
    | { startTime?: string; endTime?: string }
    | undefined;
  const organisationId = String(input.organisationId ?? existing?.organisationId);
  const schoolId = String(input.schoolId ?? existing?.schoolId);
  const branchId = String(input.branchId ?? existing?.branchId);
  const academicYearId = String(
    input.academicYearId ?? existing?.academicYearId,
  );
  const startTime = String(input.startTime ?? current?.startTime ?? '');
  const endTime = String(input.endTime ?? current?.endTime ?? '');

  await requireAcademicYear(
    academicYearId,
    organisationId,
    schoolId,
    branchId,
  );

  if (!startTime || !endTime || endTime <= startTime) {
    throw new ApiError(400, 'Shift end time must be after start time');
  }

  if (existing) {
    const outsidePeriod = await LecturePeriodModel.exists({
      shiftId: existing._id,
      isDeleted: false,
      $or: [
        { startTime: { $lt: startTime } },
        { endTime: { $gt: endTime } },
      ],
    });
    if (outsidePeriod) {
      throw new ApiError(
        409,
        'The new shift timing would exclude an existing lecture period',
      );
    }
  }
};

export const shiftService = createScopedCrudService({
  model: ShiftModel as unknown as ScopedMasterModel,
  resource: 'shift',
  viewPermission: 'shift.view',
  managePermission: 'shift.manage',
  tenantLevel: 'branch',
  searchFields: ['name', 'code'],
  filterFields: [
    'status',
    'organisationId',
    'schoolId',
    'branchId',
    'academicYearId',
  ],
  prepareCreate: async (input) => {
    await validate(input);
    return convertObjectIds(
      {
        ...pickDefined(input, fields),
        code: normaliseCode(input.code),
      },
      ['organisationId', 'schoolId', 'branchId', 'academicYearId'],
    );
  },
  prepareUpdate: async (input, _actorId, existing) => {
    await validate(input, existing);
    const payload = pickDefined(
      input,
      fields.filter(
        (field) =>
          ![
            'organisationId',
            'schoolId',
            'branchId',
            'academicYearId',
          ].includes(field),
      ),
    );
    if (payload.code) payload.code = normaliseCode(payload.code);
    return payload;
  },
});
