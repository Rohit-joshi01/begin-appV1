import type { Notification } from '~/types/api';

/**
 * The API words notifications in its own terms ("workspace", "task", "assigned"). This maps
 * them to Begin's words and to the screen where each one is handled.
 */
export function describeNotification(n: Pick<Notification, 'type' | 'title' | 'data'>): {
  text: string;
  href: string | null;
} {
  const data = n.data ?? {};
  const after = (prefix: string) =>
    n.title.startsWith(prefix) ? n.title.slice(prefix.length).trim() : null;
  switch (n.type) {
    case 'workspace_invitation':
      // "Priya Menon invited you to join Washr"; older ones don't say who or what.
      return {
        text: n.title.includes(' invited you to join ')
          ? n.title
          : 'You were invited to join a venture',
        href: '/app/requests',
      };
    case 'workspace_member_added':
      return {
        text: 'You were added to a venture team',
        href: data.workspaceId ? `/app/ventures?v=${data.workspaceId}` : '/app/ventures',
      };
    case 'project_member_added': {
      const name = after('You were added to');
      return {
        text: name ? `You were added to ${name}` : 'You were added to a venture page',
        href: data.workspaceId ? `/app/ventures?v=${data.workspaceId}` : '/app/ventures',
      };
    }
    case 'task_assigned': {
      const title = after('You were assigned:');
      return {
        text: title ? `You are helping with: ${title}` : 'You are helping with an open call',
        href: data.taskId ? `/app/open-calls?ask=${data.taskId}` : '/app/open-calls',
      };
    }
    case 'task_commented': {
      const title = after('New comment on');
      return {
        text: title ? `New message on ${title}` : 'New message on an open call',
        href: data.taskId ? `/app/messages?thread=${data.taskId}` : '/app/messages',
      };
    }
    case 'connection_request':
      return { text: n.title, href: '/app/requests' };
    case 'connection_accepted':
      return {
        text: n.title,
        href: data.userId
          ? `/app/messages?with=${encodeURIComponent(data.userId)}`
          : '/app/messages',
      };
    case 'post_liked':
      // "Priya Menon liked your ask: …" / "Priya Menon liked Washr", worded by the API.
      return {
        text: n.title,
        href:
          data.kind === 'ask' && data.targetId
            ? `/app/open-calls?ask=${data.targetId}`
            : data.workspaceId
              ? `/app/ventures?v=${data.workspaceId}`
              : '/app/ventures',
      };
    default:
      return { text: n.title, href: null };
  }
}
