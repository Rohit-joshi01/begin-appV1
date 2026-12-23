import { milestone, milestoneTask, task, type Executor } from '@begin/db';
import type { MilestoneStatus, TaskStatus } from '@begin/validators';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { MilestoneRow } from './milestones.types';

export function listInProject(db: Executor, projectId: string): Promise<MilestoneRow[]> {
  return db
    .select()
    .from(milestone)
    .where(eq(milestone.projectId, projectId))
    .orderBy(asc(milestone.dueDate), asc(milestone.createdAt));
}

export async function insert(
  db: Executor,
  values: {
    projectId: string;
    title: string;
    description: string | null;
    dueDate: Date | null;
  },
): Promise<MilestoneRow> {
  const [row] = await db.insert(milestone).values(values).returning();
  if (!row) throw new Error('Milestone insert returned no row');
  return row;
}

export async function update(
  db: Executor,
  id: string,
  values: Partial<{
    title: string;
    description: string | null;
    dueDate: Date | null;
    status: MilestoneStatus;
  }>,
): Promise<MilestoneRow | undefined> {
  const [row] = await db.update(milestone).set(values).where(eq(milestone.id, id)).returning();
  return row;
}

export async function remove(db: Executor, id: string): Promise<void> {
  await db.delete(milestone).where(eq(milestone.id, id));
}

/** Task statuses grouped by milestone, for progress calculation. */
export async function taskStatusesFor(
  db: Executor,
  milestoneIds: string[],
): Promise<Map<string, { taskId: string; status: TaskStatus }[]>> {
  const result = new Map<string, { taskId: string; status: TaskStatus }[]>(
    milestoneIds.map((id) => [id, []]),
  );
  if (milestoneIds.length === 0) return result;
  const rows = await db
    .select({ milestoneId: milestoneTask.milestoneId, taskId: task.id, status: task.status })
    .from(milestoneTask)
    .innerJoin(task, eq(task.id, milestoneTask.taskId))
    .where(inArray(milestoneTask.milestoneId, milestoneIds))
    .orderBy(asc(milestoneTask.addedAt));
  for (const { milestoneId, ...rest } of rows) result.get(milestoneId)?.push(rest);
  return result;
}

export async function findTaskInProject(db: Executor, projectId: string, taskId: string) {
  const [row] = await db
    .select({ id: task.id })
    .from(task)
    .where(and(eq(task.id, taskId), eq(task.projectId, projectId)))
    .limit(1);
  return row;
}

export async function linkTask(db: Executor, milestoneId: string, taskId: string): Promise<void> {
  await db.insert(milestoneTask).values({ milestoneId, taskId });
}

export async function unlinkTask(db: Executor, milestoneId: string, taskId: string) {
  const rows = await db
    .delete(milestoneTask)
    .where(and(eq(milestoneTask.milestoneId, milestoneId), eq(milestoneTask.taskId, taskId)))
    .returning({ taskId: milestoneTask.taskId });
  return rows.length > 0;
}
