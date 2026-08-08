import { describe, expect, it } from 'vitest';
import { createSyllabusSchema, createNodeSchema } from '../../modules/syllabus/syllabus.validation.js';
import { createLessonPlanSchema } from '../../modules/lessonPlans/lessonPlan.validation.js';
import { createTeachingLogSchema } from '../../modules/teachingLogs/teachingLog.validation.js';
import { DEV_IDS } from '../../seed/seed.constants.js';
const context={organisationId:DEV_IDS.organisationId,schoolId:DEV_IDS.schoolId,branchId:DEV_IDS.branchId,academicYearId:DEV_IDS.academicYearId};
describe('phase 6 validation',()=>{
 it('accepts a valid syllabus and hierarchy node',()=>{expect(createSyllabusSchema.safeParse({...context,standardId:DEV_IDS.standardId,subjectId:DEV_IDS.subjectId,title:'Mathematics',versionLabel:'1.0'}).success).toBe(true);expect(createNodeSchema.safeParse({nodeType:'topic',title:'Rational numbers',order:1,plannedLectureCount:4,examWeightage:10,learningObjectives:[],isMandatory:true}).success).toBe(true)});
 it('rejects lesson plan dates outside the period',()=>{const result=createLessonPlanSchema.safeParse({...context,teacherAssignmentId:DEV_IDS.teacherAssignmentId,syllabusId:DEV_IDS.syllabusId,nodeIds:[DEV_IDS.syllabusTopicId],planType:'weekly',title:'Plan',periodStart:'2026-08-03',periodEnd:'2026-08-08',plannedTeachingDates:['2026-08-10'],plannedLectures:2,teachingMethod:'Examples',resources:[],expectedLearningOutcome:'Students understand the topic'});expect(result.success).toBe(false)});
 it('rejects duplicate syllabus nodes in a teaching log',()=>{const result=createTeachingLogSchema.safeParse({lectureInstanceId:DEV_IDS.lectureInstanceId,syllabusId:DEV_IDS.syllabusId,nodeProgress:[{syllabusNodeId:DEV_IDS.syllabusTopicId,completionPercentage:50},{syllabusNodeId:DEV_IDS.syllabusTopicId,completionPercentage:100}],chapterSummary:'Rational numbers',topicTaught:'Properties',materialShared:[],studentUnderstandingLevel:'good',topicRepetitionRequired:false,additionalLectureRequired:false,attachmentFileIds:[]});expect(result.success).toBe(false)});
});
