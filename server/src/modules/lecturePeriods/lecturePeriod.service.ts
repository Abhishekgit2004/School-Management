import { ApiError } from '../../utils/apiError.js';
import {
  convertObjectIds,
  normaliseCode,
  pickDefined,
} from '../masterData/payload.utils.js';
import {
  requireAcademicYear,
  requireShift,
} from '../masterData/reference.service.js';
import { createScopedCrudService } from '../masterData/scopedCrud.service.js';
import type {
  ScopedMasterModel,
  ScopedMasterRecord,
} from '../masterData/masterData.types.js';
import { LecturePeriodModel } from './lecturePeriod.model.js';

const fields = [
  'organisationId',
  'schoolId',
  'branchId',
  'academicYearId',
  'shiftId',
  'name',
  'code',
  'periodNumber',
  'startTime',
  'endTime',
  'isBreak',
  'status',
] as const;

const validate = async (
  input: Record<string, unknown>,
  existing?: ScopedMasterRecord,
): Promise<void> => {
  const current = existing as unknown as
    | {
        shiftId?: unknown;
        startTime?: string;
        endTime?: string;
      }
    | undefined;
  const organisationId = String(input.organisationId ?? existing?.organisationId);
  const schoolId = String(input.schoolId ?? existing?.schoolId);
  const branchId = String(input.branchId ?? existing?.branchId);
  const academicYearId = String(
    input.academicYearId ?? existing?.academicYearId,
  );
  const shiftId = String(input.shiftId ?? current?.shiftId);
  const startTime = String(input.startTime ?? current?.startTime ?? '');
  const endTime = String(input.endTime ?? current?.endTime ?? '');

  await requireAcademicYear(
    academicYearId,
    organisationId,
    schoolId,
    branchId,
  );
  const shift = await requireShift(
    shiftId,
    organisationId,
    schoolId,
    branchId,
    academicYearId,
  );

  if (!startTime || !endTime || endTime <= startTime) {
    throw new ApiError(
      400,
      'Lecture-period end time must be after start time',
    );
  }
  if (startTime < shift.startTime || endTime > shift.endTime) {
    throw new ApiError(400, 'Lecture period must remain inside shift timing');
  }

  const overlap = await LecturePeriodModel.exists({
    shiftId,
    isDeleted: false,
    ...(existing ? { _id: { $ne: existing._id } } : {}),
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  });
  if (overlap) {
    throw new ApiError(409, 'Lecture period overlaps an existing period');
  }
};

export const lecturePeriodService = createScopedCrudService({
  model: LecturePeriodModel as unknown as ScopedMasterModel,
  resource: 'lecturePeriod',
  viewPermission: 'lecturePeriod.view',
  managePermission: 'lecturePeriod.manage',
  tenantLevel: 'branch',
  searchFields: ['name', 'code'],
  filterFields: [
    'status',
    'organisationId',
    'schoolId',
    'branchId',
    'academicYearId',
    'shiftId',
  ],
  prepareCreate: async (input) => {
    await validate(input);
    return convertObjectIds(
      {
        ...pickDefined(input, fields),
        code: normaliseCode(input.code),
      },
      [
        'organisationId',
        'schoolId',
        'branchId',
        'academicYearId',
        'shiftId',
      ],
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
            'shiftId',
          ].includes(field),
      ),
    );
    if (payload.code) payload.code = normaliseCode(payload.code);
    return payload;
  },
});
