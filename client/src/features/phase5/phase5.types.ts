export interface ListMeta {
    page: number;
    limit: number;
    total: number;
    pages?: number;
}
export interface ScopedRecord {
    _id: string;
    organisationId: string;
    schoolId: string;
    branchId: string;
    academicYearId: string;
    standardId: string;
    classId: string;
    divisionId: string;
    createdAt: string;
    updatedAt: string;
    version: number;
}
export interface TimetableSlot extends ScopedRecord {
    subjectId: string;
    lecturePeriodId: string;
    teacherAssignmentId: string;
    teacherEmployeeId: string;
    dayOfWeek: number;
    roomLabel?: string;
    effectiveFrom: string;
    effectiveUntil?: string;
    status: 'draft' | 'published' | 'archived';
}
export interface LectureInstance extends ScopedRecord {
    timetableSlotId?: string;
    date: string;
    subjectId: string;
    lecturePeriodId: string;
    scheduledTeacherEmployeeId: string;
    actualTeacherEmployeeId?: string;
    startTime: string;
    endTime: string;
    roomLabel?: string;
    status: 'scheduled' | 'conducted' | 'cancelled' | 'missed' | 'substituted' | 'extra_lecture';
    attendanceSessionId?: string;
    remarks?: string;
}
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'half_day' | 'approved_leave' | 'medical_leave' | 'school_activity' | 'holiday';
export interface AttendanceSession extends ScopedRecord {
    type: 'daily' | 'lecture';
    date: string;
    subjectId?: string;
    lecturePeriodId?: string;
    lectureInstanceId?: string;
    teacherEmployeeId?: string;
    status: 'draft' | 'submitted' | 'locked';
    totalStudents: number;
    presentCount: number;
    absentCount: number;
    lateCount: number;
    halfDayCount: number;
    leaveCount: number;
    activityCount: number;
    remarks?: string;
}
export interface AttendanceEntry extends ScopedRecord {
    attendanceSessionId: string;
    studentId: string | {
        _id: string;
        displayName: string;
        enrollmentNumber: string;
        currentRollNumber?: string;
    };
    studentEnrollmentId: string;
    date: string;
    subjectId?: string;
    status: AttendanceStatus;
    remarks?: string;
    isLocked: boolean;
}
export interface AttendanceSessionDetails {
    session: AttendanceSession;
    entries: AttendanceEntry[];
}
export interface AttendanceSummaryRow {
    studentId: string;
    student?: {
        _id: string;
        displayName: string;
        enrollmentNumber: string;
        currentRollNumber?: string;
    };
    total: number;
    attended: number;
    present: number;
    absent: number;
    late: number;
    halfDay: number;
    approvedLeave: number;
    medicalLeave: number;
    activity: number;
    percentage: number;
    severity?: 'warning' | 'critical';
}
export interface AttendanceCorrection extends ScopedRecord {
    attendanceSessionId: string;
    attendanceEntryId: string;
    studentId: string | {
        _id: string;
        displayName: string;
        enrollmentNumber: string;
    };
    oldStatus: AttendanceStatus;
    newStatus: AttendanceStatus;
    reason: string;
    status: 'pending' | 'approved' | 'rejected' | 'cancelled';
    requestedAt: string;
    reviewComment?: string;
}
export interface Substitution extends ScopedRecord {
    lectureInstanceId: string;
    date: string;
    subjectId: string;
    lecturePeriodId: string;
    originalTeacherEmployeeId: string | {
        _id: string;
        displayName: string;
        employeeId: string;
    };
    substituteTeacherEmployeeId: string | {
        _id: string;
        displayName: string;
        employeeId: string;
    };
    subjectMatch: boolean;
    reason: string;
    status: 'assigned' | 'conducted' | 'not_conducted' | 'cancelled';
    remarks?: string;
}
export interface AvailableSubstitute {
    teacher: {
        _id: string;
        displayName: string;
        employeeId: string;
        department: string;
    };
    subjectMatch: boolean;
}
