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

type InvitationRow = typeof workspaceInvitation.$inferSelect;
export type InvitationView = Omit<InvitationRow, 'tokenHash' | 'acceptedAt' | 'updatedAt'>;

/** What the invited person sees. */
export interface ReceivedInvitationView {
  id: string;
  workspaceId: string;
  workspaceName: string;
  /** Null when that account no longer exists. */
  invitedBy: { userId: string; name: string } | null;
  role: WorkspaceRole;
  expiresAt: Date;
  createdAt: Date;
}
