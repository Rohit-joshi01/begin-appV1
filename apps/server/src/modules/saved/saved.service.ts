/**
 * Saved posts, kept per account so they follow a person across devices. A save points at a
 * venture (project) or an ask (task); listing it re-checks that the person can still see it,
 * as a teammate or because the venture is on Explore, and leaves out anything they can't (or
 * that was deleted).
 */
import type { Database } from '@begin/db';
import type { SavedKind, SaveItemInput } from '@begin/validators';
import { notFound } from '../../lib/errors';
import { canViewProject } from '../../lib/permissions';
import { OPEN_CALL_STATUSES } from '../ventures/ventures.repository';
import * as repo from './saved.repository';

export interface SavedItemView {
  kind: SavedKind;
  targetId: string;
  savedAt: string;
  /** The ask's title, or the venture's name. */
  title: string;
  description: string | null;
  /** The venture (project) it belongs to. */
  ventureId: string;
  ventureName: string;
  /** Set only when the caller is on the team: opens the team's own pages. */
  workspaceId: string | null;
  /** Asks only: still taking help. */
  open: boolean | null;
}

interface VisibleProject {
  name: string;
  description: string | null;
  workspaceId: string | null;
  createdById: string | null;
  teamId: string;
}

/** A post the caller can see, with who made it and its team (never sent to clients). */
export type PostView = SavedItemView & { ownerId: string | null; teamId: string };

/** The projects among `ids` the caller may see, as a teammate or from Explore. */
async function visibleProjects(
  db: Database,
  userId: string,
  ids: readonly string[],
): Promise<Map<string, VisibleProject>> {
  const unique = [...new Set(ids)];
  const [rows, onExplore] = await Promise.all([
    repo.projectsWithRoles(db, userId, unique),
    repo.publicProjectIds(db, userId, unique),
  ]);
  const visible = new Map<string, VisibleProject>();
  for (const { project, workspaceRole, projectRole } of rows) {
    const teammate =
      workspaceRole !== null &&
      canViewProject({ workspaceRole, projectRole, visibility: project.visibility });
    if (!teammate && !onExplore.has(project.id)) continue;
    visible.set(project.id, {
      name: project.name,
      description: project.description,
      workspaceId: teammate ? project.workspaceId : null,
      createdById: project.createdById,
      teamId: project.workspaceId,
    });
  }
  return visible;
}

const isOpen = (status: string) => (OPEN_CALL_STATUSES as string[]).includes(status);

/** Builds the views for `rows`, dropping what the caller can no longer see. */
async function toViews(
  db: Database,
  userId: string,
  rows: { kind: SavedKind; targetId: string; createdAt: Date }[],
): Promise<PostView[]> {
  const tasks = await repo.tasksByIds(
    db,
    rows.filter((r) => r.kind === 'ask').map((r) => r.targetId),
  );
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const projects = await visibleProjects(db, userId, [
    ...rows.filter((r) => r.kind === 'venture').map((r) => r.targetId),
    ...tasks.map((t) => t.projectId),
  ]);

  return rows.flatMap((r): PostView[] => {
    const savedAt = r.createdAt.toISOString();
    if (r.kind === 'venture') {
      const venture = projects.get(r.targetId);
      if (!venture) return [];
      return [
        {
          kind: 'venture',
          targetId: r.targetId,
          savedAt,
          title: venture.name,
          description: venture.description,
          ventureId: r.targetId,
          ventureName: venture.name,
          workspaceId: venture.workspaceId,
          open: null,
          ownerId: venture.createdById,
          teamId: venture.teamId,
        },
      ];
    }
    const ask = taskById.get(r.targetId);
    const venture = ask ? projects.get(ask.projectId) : undefined;
    if (!ask || !venture) return [];
    const open = isOpen(ask.status);
    // Outside the team only open calls are shown, as on Explore.
    if (!open && !venture.workspaceId) return [];
    return [
      {
        kind: 'ask',
        targetId: r.targetId,
        savedAt,
        title: ask.title,
        description: ask.description,
        ventureId: ask.projectId,
        ventureName: venture.name,
        workspaceId: venture.workspaceId,
        open,
        ownerId: ask.createdById,
        teamId: venture.teamId,
      },
    ];
  });
}

const publicView = ({ ownerId: _o, teamId: _t, ...view }: PostView): SavedItemView => view;

/** The post `target` points at, if the caller can see it (as a teammate or on Explore). */
export async function findVisiblePost(
  db: Database,
  userId: string,
  target: SaveItemInput,
): Promise<PostView | null> {
  const [view] = await toViews(db, userId, [{ ...target, createdAt: new Date() }]);
  return view ?? null;
}

export async function listSaved(db: Database, userId: string): Promise<SavedItemView[]> {
  return (await toViews(db, userId, await repo.listForUser(db, userId))).map(publicView);
}

/** Saves a post you can see; anything else is a 404, so ids cannot be probed. */
export async function saveItem(
  db: Database,
  userId: string,
  input: SaveItemInput,
): Promise<SavedItemView> {
  if (!(await findVisiblePost(db, userId, input))) {
    throw notFound(input.kind === 'ask' ? 'Ask' : 'Venture');
  }
  await repo.insert(db, userId, input.kind, input.targetId);
  const row = await repo.find(db, userId, input.kind, input.targetId);
  const [view] = row ? await toViews(db, userId, [row]) : [];
  if (!view) throw notFound(input.kind === 'ask' ? 'Ask' : 'Venture');
  return publicView(view);
}

/** Removes a save. Idempotent: removing what isn't saved succeeds too. */
export async function unsaveItem(db: Database, userId: string, input: SaveItemInput) {
  await repo.remove(db, userId, input.kind, input.targetId);
}
