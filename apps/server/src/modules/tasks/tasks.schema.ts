import { z } from '@hono/zod-openapi';
import {
  assignTaskSchema,
  createCommentSchema,
  createTaskSchema,
  listTasksQuerySchema,
  paginationQuerySchema,
  TASK_ACTIVITY_TYPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  updateTaskSchema,
} from '@begin/validators';
import { uuidParam } from '../../lib/openapi';

export const TaskAssigneeSchema = z
  .object({ userId: z.string(), name: z.string(), image: z.string().nullable() })
  .openapi('TaskAssignee');

export const TaskSchema = z
  .object({
    id: z.string(),
    projectId: z.string(),
    title: z.string(),
    description: z.string().nullable(),
    status: z.enum(TASK_STATUSES),
    priority: z.enum(TASK_PRIORITIES),
    dueDate: z.string().nullable(),
    completedAt: z.string().nullable(),
    createdById: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
    assignees: z.array(TaskAssigneeSchema),
  })
  .openapi('Task');

export const TaskCommentSchema = z
  .object({
    id: z.string(),
    taskId: z.string(),
    authorId: z.string().nullable(),
    authorName: z.string().nullable(),
    body: z.string(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi('TaskComment');

export const TaskActivitySchema = z
  .object({
    id: z.string(),
    taskId: z.string(),
    actorId: z.string().nullable(),
    type: z.enum(TASK_ACTIVITY_TYPES),
    data: z.record(z.string(), z.unknown()).nullable(),
    createdAt: z.string(),
  })
  .openapi('TaskActivity');

export const CreateTaskBodySchema = createTaskSchema.openapi('CreateTaskBody');
export const UpdateTaskBodySchema = updateTaskSchema.openapi('UpdateTaskBody');
export const AssignTaskBodySchema = assignTaskSchema.openapi('AssignTaskBody');
export const CreateCommentBodySchema = createCommentSchema.openapi('CreateCommentBody');
export const ListTasksQuery = listTasksQuerySchema;
export const PaginationQuery = paginationQuerySchema;

export const ProjectParamsSchema = z.object({ projectId: uuidParam('projectId') });
export const TaskParamsSchema = z.object({ taskId: uuidParam('taskId') });
export const AssigneeParamsSchema = TaskParamsSchema.extend({ userId: uuidParam('userId') });
export const CommentParamsSchema = TaskParamsSchema.extend({ commentId: uuidParam('commentId') });
