import type { task, taskActivity, taskComment } from '@begin/db';

export type TaskRow = typeof task.$inferSelect;
export type TaskActivityRow = typeof taskActivity.$inferSelect;
export type TaskCommentRow = typeof taskComment.$inferSelect;

export interface TaskAssigneeView {
  userId: string;
  name: string;
  image: string | null;
}

export type TaskView = TaskRow & { assignees: TaskAssigneeView[] };
export type TaskCommentView = TaskCommentRow & { authorName: string | null };
