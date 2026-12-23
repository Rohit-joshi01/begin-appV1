import type { project, projectCategory } from '@begin/db';
import type { ProjectRole } from '@begin/validators';

export type ProjectRow = typeof project.$inferSelect;
export type CategoryRow = typeof projectCategory.$inferSelect;

export interface ProjectMemberView {
  userId: string;
  name: string;
  image: string | null;
  role: ProjectRole;
  addedAt: Date;
}
