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

/** One post in the public timeline: a venture's page going up, or one of its open calls. */
export interface VentureFeedItem {
  kind: 'venture' | 'open_call';
  /** The project id for `venture`, the task id for `open_call`. */
  id: string;
  createdAt: Date;
  venture: VentureSummary;
  openCall: VentureOpenCall | null;
}

export interface VentureDetail extends VentureSummary {
  openCalls: VentureOpenCall[];
}
