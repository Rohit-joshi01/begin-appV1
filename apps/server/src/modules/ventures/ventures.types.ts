import type { VentureStage } from '@begin/validators';

/** An owner or admin of the venture's workspace whose profile is public. */
export interface VentureLead {
  userId: string;
  name: string;
  image: string | null;
}

export interface VentureSummary {
  /** The public project's id. */
  id: string;
  /** Set only when the caller is on the venture's team. */
  workspaceId: string | null;
  name: string;
  description: string | null;
  stage: VentureStage;
  openCallCount: number;
  leads: VentureLead[];
  createdAt: Date;
}

export interface VentureOpenCall {
  id: string;
  title: string;
  description: string | null;
  createdAt: Date;
}

export interface VentureDetail extends VentureSummary {
  openCalls: VentureOpenCall[];
}
