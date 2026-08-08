export type MasterResource =
  | 'organisations'
  | 'schools'
  | 'branches'
  | 'academic-years'
  | 'standards'
  | 'classes'
  | 'divisions'
  | 'subjects'
  | 'shifts'
  | 'lecture-periods'
  | 'terms'
  | 'holidays';

export interface MasterRecord {
  _id: string;
  name?: string;
  code?: string;
  legalName?: string;
  registrationNumber?: string;
  timezone?: string;
  contactEmail?: string;
  contactPhone?: string;
  status?: string;
  organisationId?: string;
  schoolId?: string;
  branchId?: string;
  academicYearId?: string;
  standardId?: string;
  classId?: string;
  shiftId?: string;
  title?: { en: string; hi?: string; mr?: string };
  address?: {
    line1?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  startDate?: string;
  endDate?: string;
  numericLevel?: number;
  order?: number;
  capacity?: number;
  periodNumber?: number;
  sequence?: number;
  startTime?: string;
  endTime?: string;
  subjectType?: string;
  termType?: string;
  holidayType?: string;
  weeklyLectureTarget?: number;
  shortName?: string;
  roomLabel?: string;
  isBreak?: boolean;
  workingDays?: number[];
  classIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface MasterListParams {
  resource: MasterResource;
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  organisationId?: string;
  schoolId?: string;
  branchId?: string;
  academicYearId?: string;
  standardId?: string;
  classId?: string;
  divisionId?: string;
  shiftId?: string;
  subjectType?: string;
  holidayType?: string;
}
