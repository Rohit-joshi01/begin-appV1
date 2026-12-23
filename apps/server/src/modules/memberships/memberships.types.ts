import type { workspaceInvitation } from '@begin/db';
import type { WorkspaceRole } from '@begin/validators';

export interface MemberView {
  userId: string;
  name: string;
  email: string;
  image: string | null;
  role: WorkspaceRole;
  joinedAt: Date;
}

export type InvitationRow = typeof workspaceInvitation.$inferSelect;
export type InvitationView = Omit<InvitationRow, 'tokenHash' | 'acceptedAt' | 'updatedAt'>;
