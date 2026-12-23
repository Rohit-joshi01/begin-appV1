import type { milestone } from '@begin/db';

export type MilestoneRow = typeof milestone.$inferSelect;

export interface MilestoneProgress {
  totalTasks: number;
  completedTasks: number;
  percentComplete: number;
}

export type MilestoneView = MilestoneRow & { progress: MilestoneProgress };
export type MilestoneDetail = MilestoneView & { taskIds: string[] };
