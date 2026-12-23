import { z } from '@hono/zod-openapi';
import {
  addMilestoneTaskSchema,
  createMilestoneSchema,
  MILESTONE_STATUSES,
  updateMilestoneSchema,
} from '@begin/validators';
import { uuidParam } from '../../lib/openapi';

export const MilestoneProgressSchema = z
  .object({
    totalTasks: z.number().int().openapi({ description: 'Linked tasks, excluding cancelled' }),
    completedTasks: z.number().int(),
    percentComplete: z.number().int().min(0).max(100),
  })
  .openapi('MilestoneProgress');

export const MilestoneSchema = z
  .object({
    id: z.string(),
    projectId: z.string(),
    title: z.string(),
    description: z.string().nullable(),
    status: z.enum(MILESTONE_STATUSES),
    dueDate: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
    progress: MilestoneProgressSchema,
  })
  .openapi('Milestone');

export const MilestoneDetailSchema = MilestoneSchema.extend({
  taskIds: z.array(z.string()),
}).openapi('MilestoneDetail');

export const CreateMilestoneBodySchema = createMilestoneSchema.openapi('CreateMilestoneBody');
export const UpdateMilestoneBodySchema = updateMilestoneSchema.openapi('UpdateMilestoneBody');
export const AddMilestoneTaskBodySchema = addMilestoneTaskSchema.openapi('AddMilestoneTaskBody');

export const ProjectParamsSchema = z.object({ projectId: uuidParam('projectId') });
export const MilestoneParamsSchema = z.object({ milestoneId: uuidParam('milestoneId') });
export const MilestoneTaskParamsSchema = MilestoneParamsSchema.extend({
  taskId: uuidParam('taskId'),
});
