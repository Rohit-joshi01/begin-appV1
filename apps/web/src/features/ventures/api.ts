import type { ApiClient } from '~/lib/api';
import { unwrap, unwrapPage } from '~/lib/api-error';
import { composeAskDescription, parseAskDescription, type AskDetails } from '~/lib/ask-format';
import {
  composeVentureDescription,
  currentStageIndex,
  parseVentureDescription,
  STAGES,
  type VentureText,
} from '~/lib/venture-format';
import type { Milestone, Task, Workspace, WorkspaceMember } from '~/types/api';

/**
 * A venture is a workspace (its team, roles and invitations) holding one project (its page).
 * The four stages are the project's milestones and open calls are its open tasks.
 * See docs/frontend-integration.md, "Ventures".
 */
export interface Venture {
  id: string;
  projectId: string | null;
  /** On Explore: everyone on Begin can see the read-only page. */
  isPublic: boolean;
  name: string;
  role: Workspace['role'];
  createdAt: string;
  createdById: string | null;
  text: VentureText;
  stageIndex: number;
  milestones: Milestone[];
  asks: Ask[];
  members: WorkspaceMember[];
  /** Who is on the venture's page (project). Only they, owners and admins can take asks or post messages. */
  pageMemberIds: string[];
}

export interface Ask {
  id: string;
  ventureId: string;
  ventureName: string;
  stageIndex: number;
  title: string;
  details: AskDetails;
  status: Task['status'];
  createdAt: string;
  createdById: string | null;
  assignees: Task['assignees'];
}

const OPEN_STATUSES: readonly Task['status'][] = ['todo', 'in_progress', 'in_review'];

export function isOpen(ask: Pick<Ask, 'status'>) {
  return OPEN_STATUSES.includes(ask.status);
}

async function loadVenture(api: ApiClient, ws: Workspace): Promise<Venture> {
  const [projects, members] = await Promise.all([
    unwrapPage(
      api.api.v1.workspaces[':workspaceId'].projects.$get({
        param: { workspaceId: ws.id },
        query: { pageSize: '1', sort: 'createdAt', order: 'asc' },
      }),
    ),
    unwrap(api.api.v1.workspaces[':workspaceId'].members.$get({ param: { workspaceId: ws.id } })),
  ]);
  const project = projects.items[0];
  if (!project) {
    return {
      id: ws.id,
      projectId: null,
      isPublic: false,
      name: ws.name,
      role: ws.role,
      createdAt: ws.createdAt,
      createdById: ws.createdById,
      text: { oneLine: ws.description ?? '', problem: '', idea: '', topics: [] },
      stageIndex: 0,
      milestones: [],
      asks: [],
      members,
      pageMemberIds: [],
    };
  }
  const [milestones, tasks, pageMembers] = await Promise.all([
    unwrap(api.api.v1.projects[':projectId'].milestones.$get({ param: { projectId: project.id } })),
    unwrapPage(
      api.api.v1.projects[':projectId'].tasks.$get({
        param: { projectId: project.id },
        query: { pageSize: '100', sort: 'createdAt', order: 'desc' },
      }),
    ),
    unwrap(api.api.v1.projects[':projectId'].members.$get({ param: { projectId: project.id } })),
  ]);
  const stageIndex = currentStageIndex(milestones);
  return {
    id: ws.id,
    projectId: project.id,
    isPublic: project.visibility === 'public',
    name: ws.name,
    role: ws.role,
    createdAt: project.createdAt,
    createdById: project.createdById,
    text: parseVentureDescription(project.description),
    stageIndex,
    milestones,
    members,
    pageMemberIds: pageMembers.map((m) => m.userId),
    asks: tasks.items.map((t) => toAsk(t, ws, stageIndex)),
  };
}

function toAsk(t: Task, ws: Pick<Workspace, 'id' | 'name'>, stageIndex: number): Ask {
  return {
    id: t.id,
    ventureId: ws.id,
    ventureName: ws.name,
    stageIndex,
    title: t.title,
    details: parseAskDescription(t.description),
    status: t.status,
    createdAt: t.createdAt,
    createdById: t.createdById,
    assignees: t.assignees,
  };
}

/** Every venture the caller belongs to, newest first, with page, stage, asks and team. */
export async function fetchVentures(api: ApiClient): Promise<Venture[]> {
  const { items } = await unwrapPage(api.api.v1.workspaces.$get({ query: { pageSize: '100' } }));
  const ventures = await Promise.all(items.map((ws) => loadVenture(api, ws)));
  return ventures.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function openAsks(ventures: readonly Venture[]): Ask[] {
  return ventures
    .flatMap((v) => v.asks)
    .filter(isOpen)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export interface VentureDraft extends VentureText {
  name: string;
  stageIndex: number;
  /** Show it on Explore from the start. Off unless the person asks for it. */
  isPublic?: boolean;
}

export function slugFor(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${base.length >= 2 ? base : 'venture'}-${suffix}`;
}

/**
 * Creates the workspace, its page (project), and the four stage milestones, marking stages
 * before the chosen one complete. If a later step fails the workspace is deleted again, so a
 * half-made venture is never left behind.
 */
export async function createVenture(api: ApiClient, draft: VentureDraft): Promise<string> {
  const name = draft.name.trim();
  const ws = await unwrap(
    api.api.v1.workspaces.$post({
      json: { name, slug: slugFor(name), description: draft.oneLine.trim() || null },
    }),
  );
  try {
    await setUpPage(api, ws.id, name, draft);
  } catch (error) {
    await unwrap(
      api.api.v1.workspaces[':workspaceId'].$delete({ param: { workspaceId: ws.id } }),
    ).catch(() => undefined);
    throw error;
  }
  return ws.id;
}

async function setUpPage(
  api: ApiClient,
  workspaceId: string,
  name: string,
  draft: VentureText & { stageIndex: number; isPublic?: boolean },
) {
  const project = await unwrap(
    api.api.v1.workspaces[':workspaceId'].projects.$post({
      param: { workspaceId },
      json: {
        name,
        description: composeVentureDescription(draft),
        visibility: draft.isPublic ? 'public' : 'workspace',
      },
    }),
  );
  for (const [i, title] of STAGES.entries()) {
    const m = await unwrap(
      api.api.v1.projects[':projectId'].milestones.$post({
        param: { projectId: project.id },
        json: { title },
      }),
    );
    if (i < draft.stageIndex) {
      await unwrap(
        api.api.v1.milestones[':milestoneId'].$patch({
          param: { milestoneId: m.id },
          json: { status: 'completed' },
        }),
      );
    }
  }
  return project.id;
}

/** Workspaces made outside this app have no page yet; create it on first use. */
export async function ensurePage(api: ApiClient, venture: Venture): Promise<string> {
  if (venture.projectId) return venture.projectId;
  return setUpPage(api, venture.id, venture.name, { ...venture.text, stageIndex: 0 });
}

/** Puts a venture on Explore or takes it off. The API allows only owners and admins to add one. */
export async function setPublic(
  api: ApiClient,
  venture: Venture,
  isPublic: boolean,
): Promise<void> {
  const projectId = await ensurePage(api, venture);
  await unwrap(
    api.api.v1.projects[':projectId'].$patch({
      param: { projectId },
      json: { visibility: isPublic ? 'public' : 'workspace' },
    }),
  );
}

/** Moves a venture to a stage by completing/reopening its stage milestones. */
export async function setStage(api: ApiClient, venture: Venture, index: number): Promise<void> {
  const projectId = await ensurePage(api, venture);
  const milestones =
    venture.projectId === null
      ? await unwrap(api.api.v1.projects[':projectId'].milestones.$get({ param: { projectId } }))
      : venture.milestones;
  for (const [i, title] of STAGES.entries()) {
    let m = milestones.find((x) => x.title === title);
    m ??= await unwrap(
      api.api.v1.projects[':projectId'].milestones.$post({ param: { projectId }, json: { title } }),
    );
    const status = i < index ? 'completed' : 'open';
    if (m.status !== status) {
      await unwrap(
        api.api.v1.milestones[':milestoneId'].$patch({
          param: { milestoneId: m.id },
          json: { status },
        }),
      );
    }
  }
}

export interface AskDraft extends AskDetails {
  title: string;
}

/** "Post an ask": an open call is a task on the venture's page. */
export async function createAsk(
  api: ApiClient,
  venture: Venture,
  draft: AskDraft,
): Promise<string> {
  const projectId = await ensurePage(api, venture);
  const task = await unwrap(
    api.api.v1.projects[':projectId'].tasks.$post({
      param: { projectId },
      json: {
        title: draft.title.trim(),
        description: composeAskDescription(draft),
        status: 'todo',
      },
    }),
  );
  return task.id;
}

/** "I can help": take the open call (assign yourself), which only team members can do. */
export async function helpWithAsk(api: ApiClient, askId: string, userId: string): Promise<void> {
  await unwrap(
    api.api.v1.tasks[':taskId'].assignees.$post({ param: { taskId: askId }, json: { userId } }),
  );
}

/** Undoes "I can help": takes you off the open call again. */
export async function stopHelping(api: ApiClient, askId: string, userId: string): Promise<void> {
  await unwrap(
    api.api.v1.tasks[':taskId'].assignees[':userId'].$delete({ param: { taskId: askId, userId } }),
  );
}

export async function closeAsk(api: ApiClient, askId: string): Promise<void> {
  await unwrap(
    api.api.v1.tasks[':taskId'].$patch({ param: { taskId: askId }, json: { status: 'done' } }),
  );
}

/** Deletes the venture with its page, asks, ask threads and team. Only its owner can. */
export async function deleteVenture(api: ApiClient, ventureId: string): Promise<void> {
  await unwrap(
    api.api.v1.workspaces[':workspaceId'].$delete({ param: { workspaceId: ventureId } }),
  );
}

/** Deletes an ask and its thread. Its author, or a venture owner or admin, can. */
export async function deleteAsk(api: ApiClient, askId: string): Promise<void> {
  await unwrap(api.api.v1.tasks[':taskId'].$delete({ param: { taskId: askId } }));
}

/** Whether you may close or delete this ask: you posted it, or you run its venture. */
export function canManageAsk(
  ask: Pick<Ask, 'createdById'>,
  venture: Pick<Venture, 'role'> | undefined,
  selfId: string,
): boolean {
  return ask.createdById === selfId || venture?.role === 'owner' || venture?.role === 'admin';
}

/** Asks someone on Begin to join the team; answers with the id of the request they received. */
export async function inviteToVenture(
  api: ApiClient,
  ventureId: string,
  email: string,
): Promise<string> {
  const created = await unwrap(
    api.api.v1.workspaces[':workspaceId'].invitations.$post({
      param: { workspaceId: ventureId },
      json: { email, role: 'member' },
    }),
  );
  return created.id;
}

/** Owners and admins can always contribute; members need to be on the venture's page. */
export function canContribute(
  venture: Pick<Venture, 'role' | 'pageMemberIds'>,
  userId: string,
): boolean {
  return (
    venture.role === 'owner' || venture.role === 'admin' || venture.pageMemberIds.includes(userId)
  );
}

/** Puts a team member on the venture's page so they can take asks and join conversations. */
export async function addToPage(api: ApiClient, venture: Venture, userId: string): Promise<void> {
  const projectId = await ensurePage(api, venture);
  await unwrap(
    api.api.v1.projects[':projectId'].members.$post({
      param: { projectId },
      json: { userId, role: 'member' },
    }),
  );
}
