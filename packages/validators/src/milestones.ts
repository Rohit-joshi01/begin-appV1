import { z } from 'zod';
import { idSchema, isoDateTimeSchema, requireAtLeastOneField } from './common';
import { MILESTONE_STATUSES } from './enums';

const titleSchema = z.string().trim().min(1).max(200);
const milestoneDescriptionSchema = z.string().trim().max(5000);

export const createMilestoneSchema = z.object({
  title: titleSchema,
  description: milestoneDescriptionSchema.nullable().optional(),
  dueDate: isoDateTimeSchema.nullable().optional(),
});
export type CreateMilestoneInput = z.infer<typeof createMilestoneSchema>;

export const updateMilestoneSchema = requireAtLeastOneField(
  z.object({
    title: titleSchema.optional(),
    description: milestoneDescriptionSchema.nullable().optional(),
    dueDate: isoDateTimeSchema.nullable().optional(),
    status: z.enum(MILESTONE_STATUSES).optional(),
  }),
);
export type UpdateMilestoneInput = z.infer<typeof updateMilestoneSchema>;

export const addMilestoneTaskSchema = z.object({ taskId: idSchema });
export type AddMilestoneTaskInput = z.infer<typeof addMilestoneTaskSchema>;
