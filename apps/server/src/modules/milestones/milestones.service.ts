import type { Database } from '@begin/db';
import type { CreateMilestoneInput, TaskStatus, UpdateMilestoneInput } from '@begin/validators';
import { requireMilestoneAccess, requireProjectAccess } from '../../lib/access';
import { toDate } from '../../lib/dates';
import { duplicateSince } from '../../lib/duplicates';
import { conflict, notFound, withUniqueConflict } from '../../lib/errors';
import * as repo from './milestones.repository';
import type {
  MilestoneDetail,
  MilestoneProgress,
  MilestoneRow,
  MilestoneView,
} from './milestones.types';

/** Cancelled tasks do not count toward the total; `done` tasks count as completed. */
export function computeProgress(statuses: TaskStatus[]): MilestoneProgress {
  const relevant = statuses.filter((s) => s !== 'cancelled');
  const completedTasks = relevant.filter((s) => s === 'done').length;
  const totalTasks = relevant.length;
  return {
    totalTasks,
    completedTasks,
    percentComplete: totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100),
  };
}

async function detail(db: Database, row: MilestoneRow): Promise<MilestoneDetail> {
  const tasks = (await repo.taskStatusesFor(db, [row.id])).get(row.id) ?? [];
  return {
    ...row,
    progress: computeProgress(tasks.map((t) => t.status)),
    taskIds: tasks.map((t) => t.taskId),
  };
}

export async function listMilestones(
  db: Database,
  userId: string,
  projectId: string,
): Promise<MilestoneView[]> {
  await requireProjectAccess(db, projectId, userId, 'view');
  const rows = await repo.listInProject(db, projectId);
  const statuses = await repo.taskStatusesFor(
    db,
    rows.map((m) => m.id),
  );
  return rows.map((m) => ({
    ...m,
    progress: computeProgress((statuses.get(m.id) ?? []).map((t) => t.status)),
  }));
}

export async function createMilestone(
  db: Database,
  userId: string,
  projectId: string,
  input: CreateMilestoneInput,
): Promise<MilestoneDetail> {
  await requireProjectAccess(db, projectId, userId, 'contribute');
  const row = await repo.insertUnlessRecent(
    db,
    {
      projectId,
      title: input.title,
      description: input.description ?? null,
      dueDate: toDate(input.dueDate) ?? null,
    },
    duplicateSince(),
  );
  if (!row) throw conflict('This project got a milestone with this title a moment ago.');
  return detail(db, row);
}

export async function getMilestone(db: Database, userId: string, milestoneId: string) {
  const { milestone } = await requireMilestoneAccess(db, milestoneId, userId, 'view');
  return detail(db, milestone);
}

export async function updateMilestone(
  db: Database,
  userId: string,
  milestoneId: string,
  input: UpdateMilestoneInput,
): Promise<MilestoneDetail> {
  await requireMilestoneAccess(db, milestoneId, userId, 'contribute');
  const row = await repo.update(db, milestoneId, {
    title: input.title,
    description: input.description,
    status: input.status,
    dueDate: toDate(input.dueDate),
  });
  if (!row) throw notFound('Milestone');
  return detail(db, row);
}

export async function deleteMilestone(db: Database, userId: string, milestoneId: string) {
  await requireMilestoneAccess(db, milestoneId, userId, 'manage');
  await repo.remove(db, milestoneId);
}

/** Links a task from the same project; a task can belong to only one milestone. */
export async function addTask(
  db: Database,
  userId: string,
  milestoneId: string,
  taskId: string,
): Promise<MilestoneDetail> {
  const { milestone } = await requireMilestoneAccess(db, milestoneId, userId, 'contribute');
  if (!(await repo.findTaskInProject(db, milestone.projectId, taskId))) throw notFound('Task');
  await withUniqueConflict('Task already belongs to a milestone', () =>
    repo.linkTask(db, milestoneId, taskId),
  );
  return detail(db, milestone);
}

export async function removeTask(
  db: Database,
  userId: string,
  milestoneId: string,
  taskId: string,
): Promise<MilestoneDetail> {
  const { milestone } = await requireMilestoneAccess(db, milestoneId, userId, 'contribute');
  if (!(await repo.unlinkTask(db, milestoneId, taskId))) throw notFound('Task');
  return detail(db, milestone);
}
