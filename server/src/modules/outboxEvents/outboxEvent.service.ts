import type { ClientSession, Types } from 'mongoose';
import { OutboxEventModel } from './outboxEvent.model.js';
interface EventInput {
    organisationId?: Types.ObjectId;
    schoolId?: Types.ObjectId;
    branchId?: Types.ObjectId;
    academicYearId?: Types.ObjectId;
    eventType: string;
    aggregateType: string;
    aggregateId: Types.ObjectId;
    payload: Record<string, unknown>;
}
;
export const enqueueOutboxEvent = async (input: EventInput, session?: ClientSession) => { const [event] = await OutboxEventModel.create([{ ...input, status: 'pending', attempts: 0, availableAt: new Date() }], { session }); return event!; };
