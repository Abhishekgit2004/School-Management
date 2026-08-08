import { AchievementsPage, DisciplinePage, EventsPage, SportsPage, TransportPage, WarningsPage } from '@/pages/Phase11Pages';
import { CertificatesPage,HelpdeskPage,InventoryPage,LeavesPage,ParentMeetingsPage,PayrollPage,StaffAttendancePage } from '@/pages/Phase10Pages';
import { createBrowserRouter } from 'react-router-dom';
import { AuthenticatedLayout } from '@/layouts/AuthenticatedLayout';
import { AccessControlPage } from '@/pages/AccessControlPage';
import { ChangePasswordPage } from '@/pages/ChangePasswordPage';
import { AcademicYearsPage,BranchesPage,ClassesPage,DivisionsPage,HolidaysPage,LecturePeriodsPage,OrganisationsPage,SchoolsPage,ShiftsPage,StandardsPage,SubjectsPage,TermsPage } from '@/pages/ConfigurationPages';
import { DashboardPage } from '@/pages/DashboardPage';
import { ForbiddenPage } from '@/pages/ForbiddenPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { LoginPage } from '@/pages/LoginPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AttendanceCorrectionsPage,AttendancePage,AttendanceReportsPage,LectureInstancesPage,SubstitutionsPage,TimetablePage } from '@/pages/Phase5Pages';
import { AcademicProgressPage,LessonPlansPage,SyllabiPage,TeachingLogsPage } from '@/pages/Phase6Pages';
import { HomeworkPage,NotificationsPage,NoticesPage,StudyMaterialsPage } from '@/pages/Phase7Pages';
import { ExaminationsPage,MarksPage,QuestionPapersPage,ResultAnalyticsPage,ResultsPage } from '@/pages/Phase8Pages';
import { ExpensesPage,FeeDefaultersPage,FeesPage,FinancialReportsPage } from '@/pages/Phase9Pages';
import { AdvancedReportsPage,ApprovalDashboardPage,AuditViewerPage } from '@/pages/Phase12Pages';
import { AdmissionsPage,GuardiansPage,StaffPage,StudentEnrollmentsPage,StudentsPage,TeacherAssignmentsPage,TeachersPage } from '@/pages/Phase4Pages';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { SessionsPage } from '@/pages/SessionsPage';
import { SystemStatusPage } from '@/pages/SystemStatusPage';
import { UsersPage } from '@/pages/UsersPage';
import { PermissionRoute } from '@/routes/PermissionRoute';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
export const router=createBrowserRouter([
 {path:'/login',element:<LoginPage/>},{path:'/forgot-password',element:<ForgotPasswordPage/>},{path:'/reset-password',element:<ResetPasswordPage/>},
 {element:<ProtectedRoute/>,children:[{element:<AuthenticatedLayout/>,children:[
  {index:true,element:<DashboardPage/>},{path:'change-password',element:<ChangePasswordPage/>},{path:'sessions',element:<SessionsPage/>},{path:'system-status',element:<SystemStatusPage/>},{path:'forbidden',element:<ForbiddenPage/>},
  {element:<PermissionRoute permission="role.view"/>,children:[{path:'access-control',element:<AccessControlPage/>}]},
  {element:<PermissionRoute permission="organisation.view"/>,children:[{path:'organisations',element:<OrganisationsPage/>}]},
  {element:<PermissionRoute permission="school.view"/>,children:[{path:'schools',element:<SchoolsPage/>}]},
  {element:<PermissionRoute permission="branch.view"/>,children:[{path:'branches',element:<BranchesPage/>}]},
  {element:<PermissionRoute permission="academicYear.view"/>,children:[{path:'academic-years',element:<AcademicYearsPage/>}]},
  {element:<PermissionRoute permission="standard.view"/>,children:[{path:'standards',element:<StandardsPage/>}]},
  {element:<PermissionRoute permission="class.view"/>,children:[{path:'classes',element:<ClassesPage/>}]},
  {element:<PermissionRoute permission="division.view"/>,children:[{path:'divisions',element:<DivisionsPage/>}]},
  {element:<PermissionRoute permission="subject.view"/>,children:[{path:'subjects',element:<SubjectsPage/>}]},
  {element:<PermissionRoute permission="shift.view"/>,children:[{path:'shifts',element:<ShiftsPage/>}]},
  {element:<PermissionRoute permission="lecturePeriod.view"/>,children:[{path:'lecture-periods',element:<LecturePeriodsPage/>}]},
  {element:<PermissionRoute permission="term.view"/>,children:[{path:'terms',element:<TermsPage/>}]},
  {element:<PermissionRoute permission="holiday.view"/>,children:[{path:'holidays',element:<HolidaysPage/>}]},

  {element:<PermissionRoute permission="user.view"/>,children:[{path:'users',element:<UsersPage/>}]},
  {element:<PermissionRoute permission="admission.view"/>,children:[{path:'admissions',element:<AdmissionsPage/>}]},
  {element:<PermissionRoute permission="student.view"/>,children:[{path:'students',element:<StudentsPage/>}]},
  {element:<PermissionRoute permission="studentEnrollment.view"/>,children:[{path:'student-enrollments',element:<StudentEnrollmentsPage/>}]},
  {element:<PermissionRoute permission="guardian.view"/>,children:[{path:'guardians',element:<GuardiansPage/>}]},
  {element:<PermissionRoute permission="employee.view"/>,children:[{path:'teachers',element:<TeachersPage/>},{path:'staff',element:<StaffPage/>}]},
  {element:<PermissionRoute permission="teacherAssignment.view"/>,children:[{path:'teacher-assignments',element:<TeacherAssignmentsPage/>}]},
  {element:<PermissionRoute permission="attendance.view"/>,children:[{path:'attendance',element:<AttendancePage/>}]},
  {element:<PermissionRoute permission="reports.export"/>,children:[{path:'attendance-reports',element:<AttendanceReportsPage/>}]},
  {element:<PermissionRoute permission="attendance.correction.request"/>,children:[{path:'attendance-corrections',element:<AttendanceCorrectionsPage/>}]},
  {element:<PermissionRoute permission="timetable.view"/>,children:[{path:'timetable',element:<TimetablePage/>}]},
  {element:<PermissionRoute permission="lecture.view"/>,children:[{path:'lecture-instances',element:<LectureInstancesPage/>}]},
  {element:<PermissionRoute permission="substitution.view"/>,children:[{path:'substitutions',element:<SubstitutionsPage/>}]},
  {element:<PermissionRoute permission="syllabus.monitor"/>,children:[{path:'syllabi',element:<SyllabiPage/>},{path:'academic-progress',element:<AcademicProgressPage/>}]},
  {element:<PermissionRoute permission="lessonPlan.view"/>,children:[{path:'lesson-plans',element:<LessonPlansPage/>}]},
  {element:<PermissionRoute permission="teachingLog.view"/>,children:[{path:'teaching-logs',element:<TeachingLogsPage/>}]},
  {element:<PermissionRoute permission="exam.view"/>,children:[{path:'examinations',element:<ExaminationsPage/>}]},
  {element:<PermissionRoute permission="questionPaper.view"/>,children:[{path:'question-papers',element:<QuestionPapersPage/>}]},
  {element:<PermissionRoute permission="marks.view"/>,children:[{path:'marks',element:<MarksPage/>}]},
  {element:<PermissionRoute permission="result.view"/>,children:[{path:'results',element:<ResultsPage/>}]},
  {element:<PermissionRoute permission="result.analytics"/>,children:[{path:'result-analytics',element:<ResultAnalyticsPage/>}]},
  {element:<PermissionRoute permission="homework.view"/>,children:[{path:'homework',element:<HomeworkPage/>}]},
  {element:<PermissionRoute permission="studyMaterial.view"/>,children:[{path:'study-materials',element:<StudyMaterialsPage/>}]},
  {element:<PermissionRoute permission="notification.view"/>,children:[{path:'notices',element:<NoticesPage/>}]},
  {path:'notifications',element:<NotificationsPage/>},
  {element:<PermissionRoute permission="fees.view"/>,children:[{path:'fees',element:<FeesPage/>},{path:'fee-defaulters',element:<FeeDefaultersPage/>}]},
  {element:<PermissionRoute permission="expenses.view"/>,children:[{path:'expenses',element:<ExpensesPage/>}]},
  {element:<PermissionRoute permission="financialReports.view"/>,children:[{path:'financial-reports',element:<FinancialReportsPage/>}]},
  {element:<PermissionRoute permission="reports.export"/>,children:[{path:'reports',element:<AdvancedReportsPage/>}]},
  {element:<PermissionRoute permission="approval.view"/>,children:[{path:'approvals',element:<ApprovalDashboardPage/>}]},
  {element:<PermissionRoute permission="audit.view"/>,children:[{path:'audit',element:<AuditViewerPage/>}]},
  {element:<PermissionRoute permission="staffAttendance.view"/>,children:[{path:'staff-attendance',element:<StaffAttendancePage/>}]},
  {element:<PermissionRoute permission="leave.view"/>,children:[{path:'leaves',element:<LeavesPage/>}]},
  {element:<PermissionRoute permission="payroll.view"/>,children:[{path:'payroll',element:<PayrollPage/>}]},
  {element:<PermissionRoute permission="certificate.view"/>,children:[{path:'certificates',element:<CertificatesPage/>}]},
  {element:<PermissionRoute permission="inventory.view"/>,children:[{path:'inventory',element:<InventoryPage/>}]},
  {element:<PermissionRoute permission="parentMeeting.view"/>,children:[{path:'parent-meetings',element:<ParentMeetingsPage/>}]},
  {element:<PermissionRoute permission="helpdesk.view"/>,children:[{path:'helpdesk',element:<HelpdeskPage/>}]},
  {element:<PermissionRoute permission="warning.view"/>,children:[{path:'warnings',element:<WarningsPage/>}]},
  {element:<PermissionRoute permission="discipline.view"/>,children:[{path:'discipline',element:<DisciplinePage/>}]},
  {element:<PermissionRoute permission="achievement.view"/>,children:[{path:'achievements',element:<AchievementsPage/>}]},
  {element:<PermissionRoute permission="event.view"/>,children:[{path:'events',element:<EventsPage/>}]},
  {element:<PermissionRoute permission="sports.view"/>,children:[{path:'sports',element:<SportsPage/>}]},
  {element:<PermissionRoute permission="transport.view"/>,children:[{path:'transport',element:<TransportPage/>}]},
  {path:'*',element:<NotFoundPage/>},
 ]}]},
]);
