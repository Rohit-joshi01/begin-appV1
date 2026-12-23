import type { workspace } from '@begin/db';
import type { WorkspaceRole } from '@begin/validators';

export type WorkspaceRow = typeof workspace.$inferSelect;
export type WorkspaceWithRole = WorkspaceRow & { role: WorkspaceRole };
