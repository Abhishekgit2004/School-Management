import { ApiError } from '../../utils/apiError.js';
import { AcademicYearModel } from '../academicYears/academicYear.model.js';
import { BranchModel } from '../branches/branch.model.js';
import { ClassModel } from '../classes/class.model.js';
import { OrganisationModel } from '../organisations/organisation.model.js';
import { SchoolModel } from '../schools/school.model.js';
import { ShiftModel } from '../shifts/shift.model.js';
import { StandardModel } from '../standards/standard.model.js';

export const requireOrganisation = async (organisationId: string) => {
  const item = await OrganisationModel.findOne({ _id: organisationId, isDeleted: false });
  if (!item) throw new ApiError(400, 'Organisation does not exist');
  return item;
};
export const requireSchool = async (schoolId: string, organisationId: string) => {
  const item = await SchoolModel.findOne({ _id: schoolId, organisationId, isDeleted: false });
  if (!item) throw new ApiError(400, 'School does not belong to the selected organisation');
  return item;
};
export const requireBranch = async (branchId: string, organisationId: string, schoolId: string) => {
  const item = await BranchModel.findOne({ _id: branchId, organisationId, schoolId, isDeleted: false });
  if (!item) throw new ApiError(400, 'Branch does not belong to the selected school');
  return item;
};
export const requireAcademicYear = async (academicYearId: string, organisationId: string, schoolId: string, branchId: string, allowClosed = false) => {
  const item = await AcademicYearModel.findOne({ _id: academicYearId, organisationId, schoolId, branchId, isDeleted: false });
  if (!item) throw new ApiError(400, 'Academic year does not belong to the selected branch');
  if (!allowClosed && ['closed','archived'].includes(item.status)) throw new ApiError(409, 'The selected academic year is read-only');
  return item;
};
export const requireStandard = async (standardId: string, organisationId: string, schoolId: string, branchId: string, academicYearId: string) => {
  const item = await StandardModel.findOne({ _id: standardId, organisationId, schoolId, branchId, academicYearId, isDeleted: false });
  if (!item) throw new ApiError(400, 'Standard does not belong to the selected academic year');
  return item;
};
export const requireShift = async (shiftId: string, organisationId: string, schoolId: string, branchId: string, academicYearId: string) => {
  const item = await ShiftModel.findOne({ _id: shiftId, organisationId, schoolId, branchId, academicYearId, isDeleted: false });
  if (!item) throw new ApiError(400, 'Shift does not belong to the selected academic year');
  return item;
};
export const requireClass = async (classId: string, organisationId: string, schoolId: string, branchId: string, academicYearId: string) => {
  const item = await ClassModel.findOne({ _id: classId, organisationId, schoolId, branchId, academicYearId, isDeleted: false });
  if (!item) throw new ApiError(400, 'Class does not belong to the selected academic year');
  return item;
};
