import { Types, type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { AcademicYearModel } from '../academicYears/academicYear.model.js';
import { ClassModel } from '../classes/class.model.js';
import { DivisionModel } from '../divisions/division.model.js';
import { LecturePeriodModel } from '../lecturePeriods/lecturePeriod.model.js';
import { assertMasterAccess, buildMasterAccessFilter } from '../masterData/masterData.access.js';
import { SubjectModel } from '../subjects/subject.model.js';
import { TeacherAssignmentModel } from '../teacherAssignments/teacherAssignment.model.js';
import { TimetableSlotModel, type TimetableSlotRecord } from './timetable.model.js';
interface Query {
    page: number;
    limit: number;
    organisationId?: string;
    schoolId?: string;
    branchId?: string;
    academicYearId?: string;
    standardId?: string;
    classId?: string;
    divisionId?: string;
    subjectId?: string;
    teacherEmployeeId?: string;
    dayOfWeek?: number;
    status?: string;
}
;
const overlaps = (a: Date, ae: Date | undefined, b: Date, be: Date | undefined) => a <= (be ?? new Date('9999-12-31')) && b <= (ae ?? new Date('9999-12-31'));
const refs = async (i: Record<string, any>) => { const [y, c, d, s, p, a] = await Promise.all([AcademicYearModel.findOne({ _id: i.academicYearId, organisationId: i.organisationId, schoolId: i.schoolId, branchId: i.branchId, status: { $in: ['draft', 'active'] }, isDeleted: false }), ClassModel.findOne({ _id: i.classId, branchId: i.branchId, academicYearId: i.academicYearId, standardId: i.standardId, status: 'active', isDeleted: false }), DivisionModel.findOne({ _id: i.divisionId, branchId: i.branchId, academicYearId: i.academicYearId, classId: i.classId, standardId: i.standardId, status: 'active', isDeleted: false }), SubjectModel.findOne({ _id: i.subjectId, branchId: i.branchId, academicYearId: i.academicYearId, standardId: i.standardId, classIds: i.classId, status: 'active', isDeleted: false }), LecturePeriodModel.findOne({ _id: i.lecturePeriodId, branchId: i.branchId, academicYearId: i.academicYearId, isBreak: false, status: 'active', isDeleted: false }), TeacherAssignmentModel.findOne({ _id: i.teacherAssignmentId, branchId: i.branchId, academicYearId: i.academicYearId, standardId: i.standardId, classId: i.classId, divisionId: i.divisionId, subjectId: i.subjectId, status: 'active', isDeleted: false })]); if (!y || !c || !d || !s || !p || !a)
    throw new ApiError(422, 'Timetable references are invalid or inactive'); if (new Date(i.effectiveFrom) < y.startDate || new Date(i.effectiveFrom) > y.endDate)
    throw new ApiError(422, 'Effective date must be inside the academic year'); return a; };
const conflicts = async (i: Record<string, any>, teacher: Types.ObjectId, ignore?: string) => { const assignment = await TeacherAssignmentModel.findById(i.teacherAssignmentId); if (!assignment)
    throw new ApiError(422, 'Teacher assignment is invalid'); const assignedCount = await TimetableSlotModel.countDocuments({ teacherAssignmentId: i.teacherAssignmentId, status: { $in: ['draft', 'published'] }, isDeleted: false, ...(ignore ? { _id: { $ne: ignore } } : {}) }); if (assignedCount >= assignment.weeklyLectureCount)
    throw new ApiError(409, 'Required weekly lecture count for this teacher assignment is already fully scheduled'); const list = await TimetableSlotModel.find({ branchId: i.branchId, academicYearId: i.academicYearId, dayOfWeek: i.dayOfWeek, lecturePeriodId: i.lecturePeriodId, status: { $in: ['draft', 'published'] }, isDeleted: false, ...(ignore ? { _id: { $ne: ignore } } : {}) }); for (const x of list) {
    if (!overlaps(new Date(i.effectiveFrom), i.effectiveUntil ? new Date(i.effectiveUntil) : undefined, x.effectiveFrom, x.effectiveUntil))
        continue;
    if (String(x.divisionId) === String(i.divisionId))
        throw new ApiError(409, 'The division already has a lecture in this period');
    if (String(x.teacherEmployeeId) === String(teacher))
        throw new ApiError(409, 'The teacher is already assigned in this period');
    if (i.roomLabel && x.roomLabel && x.roomLabel.toLowerCase() === i.roomLabel.toLowerCase())
        throw new ApiError(409, 'The selected room is already occupied in this period');
} };
export const listTimetable = async (userId: string, q: Query) => { const access = await buildMasterAccessFilter(userId, 'timetable.view', q, {}, 'branch'); const f: FilterQuery<TimetableSlotRecord> = { $and: [access as FilterQuery<TimetableSlotRecord>, { isDeleted: false }] }; if (q.subjectId)
    f.subjectId = new Types.ObjectId(q.subjectId); if (q.teacherEmployeeId)
    f.teacherEmployeeId = new Types.ObjectId(q.teacherEmployeeId); if (q.dayOfWeek)
    f.dayOfWeek = q.dayOfWeek; if (q.status)
    f.status = q.status as never; const [items, total] = await Promise.all([TimetableSlotModel.find(f).sort({ dayOfWeek: 1, lecturePeriodId: 1 }).skip((q.page - 1) * q.limit).limit(q.limit), TimetableSlotModel.countDocuments(f)]); return { items, total, page: q.page, limit: q.limit, pages: Math.ceil(total / q.limit) }; };
export const createTimetableSlot = async (userId: string, i: Record<string, any>) => { await assertMasterAccess(userId, 'timetable.manage', i); const a = await refs(i); await conflicts(i, a.teacherEmployeeId); return TimetableSlotModel.create({ ...i, teacherEmployeeId: a.teacherEmployeeId, createdBy: new Types.ObjectId(userId), isDeleted: false, status: 'draft' }); };
export const updateTimetableSlot = async (userId: string, id: string, i: Record<string, any>) => { const x = await TimetableSlotModel.findOne({ _id: id, isDeleted: false }); if (!x)
    throw new ApiError(404, 'Timetable slot was not found'); await assertMasterAccess(userId, 'timetable.manage', { organisationId: String(x.organisationId), schoolId: String(x.schoolId), branchId: String(x.branchId), academicYearId: String(x.academicYearId), standardId: String(x.standardId), classId: String(x.classId), divisionId: String(x.divisionId) }); if (x.status === 'archived')
    throw new ApiError(409, 'Archived timetable slots cannot be changed'); if (i.version !== undefined && x.version !== i.version)
    throw new ApiError(409, 'Timetable slot was updated by another user'); const m = { ...x.toObject(), ...i }, a = await refs(m); await conflicts(m, a.teacherEmployeeId, id); x.set({ ...i, teacherEmployeeId: a.teacherEmployeeId, updatedBy: new Types.ObjectId(userId) }); await x.save(); return x; };
export const publishTimetableSlot = async (userId: string, id: string) => { const x = await TimetableSlotModel.findOne({ _id: id, isDeleted: false }); if (!x)
    throw new ApiError(404, 'Timetable slot was not found'); await assertMasterAccess(userId, 'timetable.manage', { organisationId: String(x.organisationId), schoolId: String(x.schoolId), branchId: String(x.branchId), academicYearId: String(x.academicYearId) }); if (x.status !== 'draft')
    throw new ApiError(409, 'Only draft timetable slots can be published'); x.status = 'published'; x.updatedBy = new Types.ObjectId(userId); await x.save(); return x; };
export const archiveTimetableSlot = async (userId: string, id: string) => { const x = await TimetableSlotModel.findOne({ _id: id, isDeleted: false }); if (!x)
    throw new ApiError(404, 'Timetable slot was not found'); await assertMasterAccess(userId, 'timetable.manage', { organisationId: String(x.organisationId), schoolId: String(x.schoolId), branchId: String(x.branchId), academicYearId: String(x.academicYearId) }); x.set({ status: 'archived', isDeleted: true, deletedAt: new Date(), deletedBy: new Types.ObjectId(userId) }); await x.save(); return x; };
export const timetableCoverage = async (userId: string, c: Record<string, string>) => { const access = await buildMasterAccessFilter(userId, 'timetable.view', c, {}, 'branch'); const slots = await TimetableSlotModel.find({ $and: [access, { status: 'published', isDeleted: false }] }); const g = new Map<string, {
    subjectId: string;
    divisionId: string;
    assigned: number;
}>(); for (const x of slots) {
    const k = `${x.subjectId}:${x.divisionId}`, v = g.get(k) ?? { subjectId: String(x.subjectId), divisionId: String(x.divisionId), assigned: 0 };
    v.assigned++;
    g.set(k, v);
} const subjects = await SubjectModel.find({ _id: { $in: [...new Set(slots.map(x => String(x.subjectId)))] }, isDeleted: false }); const t = new Map<string, number>(subjects.map(x => [String(x._id), Number(x.weeklyLectureTarget)])); return [...g.values()].map(x => ({ ...x, required: t.get(x.subjectId) ?? 0, shortfall: Math.max(0, (t.get(x.subjectId) ?? 0) - x.assigned) })); };
