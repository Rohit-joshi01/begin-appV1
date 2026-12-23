import { z } from 'zod';
import {
  idSchema,
  isoDateTimeSchema,
  paginationQuerySchema,
  requireAtLeastOneField,
  searchQuerySchema,
  sortOrderSchema,
} from './common';
import { TASK_PRIORITIES, TASK_STATUSES } from './enums';

const titleSchema = z.string().trim().min(1).max(200);
const taskDescriptionSchema = z.string().trim().max(10_000);

export const createTaskSchema = z.object({
  title: titleSchema,
  description: taskDescriptionSchema.nullable().optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  dueDate: isoDateTimeSchema.nullable().optional(),
  assigneeIds: z.array(idSchema).max(20).optional(),
});
export type CreateTaskInput = z.infer<typeof createTaskSchema>;

export const updateTaskSchema = requireAtLeastOneField(
  z.object({
    title: titleSchema.optional(),
    description: taskDescriptionSchema.nullable().optional(),
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    dueDate: isoDateTimeSchema.nullable().optional(),
  }),
);
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export const listTasksQuerySchema = paginationQuerySchema.extend({
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assigneeId: idSchema.optional(),
  q: searchQuerySchema.optional(),
  sort: z.enum(['createdAt', 'updatedAt', 'dueDate', 'priority']).default('createdAt'),
  order: sortOrderSchema,
});
export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;

export const assignTaskSchema = z.object({ userId: idSchema });
export type AssignTaskInput = z.infer<typeof assignTaskSchema>;

export const createCommentSchema = z.object({ body: z.string().trim().min(1).max(5000) });
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
