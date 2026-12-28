import { describe, expect, it } from 'vitest';
import { buildUpdates } from '~/features/updates/model';
import { describeNotification } from '~/features/updates/notification-text';
import { searchAsks, searchVentures } from '~/features/search/model';
import {
  canContribute,
  isOpen,
  openAsks,
  slugFor,
  type Ask,
  type Venture,
} from '~/features/ventures/api';
import { receivedRequests } from '~/features/requests/api';
import type { Notification } from '~/types/api';

function ask(over: Partial<Ask> & Pick<Ask, 'id' | 'title'>): Ask {
  return {
    ventureId: 'v1',
    ventureName: 'Washr',
    stageIndex: 1,
    details: { description: '', skills: [], hours: null, role: '', gets: '' },
    status: 'todo',
    createdAt: '2026-12-01T00:00:00Z',
    createdById: 'u1',
    assignees: [],
    ...over,
  };
}

function venture(over: Partial<Venture> & Pick<Venture, 'id' | 'name'>): Venture {
  return {
    projectId: 'p1',
    isPublic: false,
    role: 'member',
    createdAt: '2026-11-01T00:00:00Z',
    createdById: 'u1',
    text: { oneLine: '', problem: '', idea: '', topics: [] },
    stageIndex: 0,
    milestones: [],
    asks: [],
    members: [],
    pageMemberIds: [],
    ...over,
  };
}

const washr = venture({
  id: 'v1',
  name: 'Washr',
  text: { oneLine: 'Laundry slots for hostels', problem: '', idea: '', topics: ['hostel'] },
  asks: [
    ask({
      id: 'a1',
      title: 'Design the booking screen',
      details: { description: '', skills: ['figma'], hours: 4, role: '', gets: '' },
      createdAt: '2026-12-03T00:00:00Z',
    }),
    ask({ id: 'a2', title: 'Old design ask', status: 'done', createdAt: '2026-12-02T00:00:00Z' }),
  ],
});
const bench = venture({
  id: 'v2',
  name: 'Bench',
  createdAt: '2026-12-02T12:00:00Z',
  asks: [
    ask({
      id: 'b1',
      title: 'Solder sensors',
      ventureId: 'v2',
      ventureName: 'Bench',
      status: 'in_review',
    }),
  ],
});

describe('ventures', () => {
  it('knows which asks are open', () => {
    expect(isOpen({ status: 'in_progress' })).toBe(true);
    expect(isOpen({ status: 'cancelled' })).toBe(false);
    expect(openAsks([washr, bench]).map((a) => a.id)).toEqual(['a1', 'b1']);
  });

  it('lets owners, admins and page members contribute, not other members', () => {
    expect(canContribute({ role: 'owner', pageMemberIds: [] }, 'u2')).toBe(true);
    expect(canContribute({ role: 'admin', pageMemberIds: [] }, 'u2')).toBe(true);
    expect(canContribute({ role: 'member', pageMemberIds: ['u2'] }, 'u2')).toBe(true);
    expect(canContribute({ role: 'member', pageMemberIds: [] }, 'u2')).toBe(false);
  });

  it('builds valid unique slugs', () => {
    expect(slugFor('Tiffin Run!')).toMatch(/^tiffin-run-[a-z0-9]{1,6}$/);
    expect(slugFor('?')).toMatch(/^venture-/);
    expect(slugFor('Tiffin Run')).not.toBe(slugFor('Tiffin Run'));
  });
});

describe('search', () => {
  it('matches ventures on name, text and topics', () => {
    expect(searchVentures([washr, bench], 'hostel').map((v) => v.id)).toEqual(['v1']);
    expect(searchVentures([washr, bench], 'BENCH').map((v) => v.id)).toEqual(['v2']);
    expect(searchVentures([washr, bench], '  ')).toEqual([]);
  });

  it('forgives typos and takes words in any order', () => {
    expect(searchVentures([washr, bench], 'hostle').map((v) => v.id)).toEqual(['v1']);
    expect(searchVentures([washr, bench], 'slots landry').map((v) => v.id)).toEqual(['v1']);
    expect(searchAsks([washr, bench], 'sodler').map((a) => a.id)).toEqual(['b1']);
  });

  it('matches only open asks', () => {
    expect(searchAsks([washr, bench], 'design').map((a) => a.id)).toEqual(['a1']);
    expect(searchAsks([washr, bench], 'figma').map((a) => a.id)).toEqual(['a1']);
  });
});

describe('updates feed', () => {
  it('lists new pages and asks, newest first', () => {
    const items = buildUpdates([washr, bench]);
    expect(items.map((i) => i.id)).toEqual([
      'ask:a1',
      'venture:v2',
      'ask:a2',
      'ask:b1',
      'venture:v1',
    ]);
    expect(items[0]).toMatchObject({
      title: 'Washr needs help: Design the booking screen',
      meta: '4 hours a week',
      askId: 'a1',
    });
    expect(items[1]).toMatchObject({ title: 'Bench started a page', meta: null });
  });
});

describe('notification text', () => {
  const n = (type: string, title: string, data: Record<string, string> | null = null) =>
    ({ type, title, data }) as Pick<Notification, 'type' | 'title' | 'data'>;

  it("uses Begin's words and links to where it is handled", () => {
    expect(describeNotification(n('workspace_invitation', 'Invited'))).toEqual({
      text: 'You were invited to join a venture',
      href: '/app/requests',
    });
    expect(describeNotification(n('workspace_member_added', 'x', { workspaceId: 'w1' })).href).toBe(
      '/app/ventures?v=w1',
    );
    expect(describeNotification(n('workspace_member_added', 'x')).href).toBe('/app/ventures');
    expect(
      describeNotification(
        n('project_member_added', 'You were added to Washr', { workspaceId: 'w1' }),
      ),
    ).toEqual({ text: 'You were added to Washr', href: '/app/ventures?v=w1' });
    expect(describeNotification(n('project_member_added', 'Other')).text).toBe(
      'You were added to a venture page',
    );
    expect(
      describeNotification(n('task_assigned', 'You were assigned: Logo', { taskId: 't1' })),
    ).toEqual({ text: 'You are helping with: Logo', href: '/app/open-calls?ask=t1' });
    expect(describeNotification(n('task_assigned', '?')).href).toBe('/app/open-calls');
    expect(
      describeNotification(n('task_commented', 'New comment on Logo', { taskId: 't1' })),
    ).toEqual({ text: 'New message on Logo', href: '/app/messages?thread=t1' });
    expect(describeNotification(n('task_commented', '?')).text).toBe('New message on an open call');
    expect(
      describeNotification(
        n('post_liked', 'Dev liked your ask: Logo', {
          kind: 'ask',
          targetId: 't1',
          workspaceId: 'w1',
        }),
      ),
    ).toEqual({ text: 'Dev liked your ask: Logo', href: '/app/open-calls?ask=t1' });
    expect(
      describeNotification(
        n('post_liked', 'Dev liked Washr', { kind: 'venture', targetId: 'p1', workspaceId: 'w1' }),
      ).href,
    ).toBe('/app/ventures?v=w1');
    expect(describeNotification(n('something_else', 'Raw title'))).toEqual({
      text: 'Raw title',
      href: null,
    });
  });

  it('treats venture invitations as received requests', () => {
    const list = [n('workspace_invitation', 'a'), n('task_assigned', 'b')] as Notification[];
    expect(receivedRequests(list)).toHaveLength(1);
  });
});
