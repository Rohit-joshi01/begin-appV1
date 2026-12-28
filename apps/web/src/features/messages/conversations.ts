/**
 * Direct and group conversations: REST calls (initial and historical data) and the pure
 * helpers the Messages screens use. Live updates arrive over the realtime socket and are
 * applied to the same query cache (see realtime/cache.ts).
 */
import type {
  ConversationBox,
  ConversationView,
  DirectLookupView,
  MessageView,
} from '@begin/validators';
import { infiniteQueryOptions } from '@tanstack/react-query';
import type { DesktopAlert } from '~/hooks/useDesktopAlerts';
import type { ApiClient } from '~/lib/api';
import { unwrap, unwrapCursorPage } from '~/lib/api-error';
import { qk } from '~/lib/query-keys';

export type { ConversationBox, ConversationView, DirectLookupView, MessageView };

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export const CONVERSATION_PAGE_SIZE = 30;
export const MESSAGE_PAGE_SIZE = 40;

export async function fetchConversations(
  api: ApiClient,
  cursor?: string,
  box: ConversationBox = 'direct',
): Promise<Page<ConversationView>> {
  return unwrapCursorPage(
    api.api.v1.conversations.$get({
      query: { box, limit: String(CONVERSATION_PAGE_SIZE), ...(cursor ? { cursor } : {}) },
    }),
  );
}

/**
 * A conversation list, shared by the Messages page and the nav badge: `direct` (accepted
 * conversations) or `requests` (message requests sent or received).
 */
export const conversationsQuery = (api: ApiClient, box: ConversationBox = 'direct') =>
  infiniteQueryOptions({
    queryKey: box === 'direct' ? qk.conversations : qk.conversationRequests,
    queryFn: ({ pageParam }) => fetchConversations(api, pageParam, box),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

/** Conversations with something unread, for the nav badge. */
export function unreadConversationCount(pages: readonly Page<ConversationView>[] | undefined) {
  return (pages ?? []).reduce(
    (n, page) => n + page.items.filter((c) => c.unreadCount > 0 && !c.mutedAt).length,
    0,
  );
}

/** Message requests waiting for `meId` to answer, for the nav badge and the Requests tab. */
export function incomingRequestCount(
  pages: readonly Page<ConversationView>[] | undefined,
  meId: string,
) {
  return (pages ?? []).reduce(
    (n, page) => n + page.items.filter((c) => isIncomingRequest(c, meId)).length,
    0,
  );
}

/** A message request someone sent to `meId` that is still waiting for an answer. */
export function isIncomingRequest(c: ConversationView, meId: string) {
  return c.request.status === 'pending' && c.request.requestedById !== meId;
}

/** Accepts (it moves to Direct for both people) or declines a message request sent to you. */
export async function answerRequest(
  api: ApiClient,
  conversationId: string,
  answer: 'accept' | 'decline',
): Promise<ConversationView> {
  const param = { param: { conversationId } };
  const conversation = api.api.v1.conversations[':conversationId'];
  return unwrap(
    answer === 'accept' ? conversation.accept.$post(param) : conversation.decline.$post(param),
  );
}

export async function fetchConversation(api: ApiClient, id: string): Promise<ConversationView> {
  return unwrap(
    api.api.v1.conversations[':conversationId'].$get({ param: { conversationId: id } }),
  );
}

/** Newest first; pass the previous page's `nextCursor` for older messages. */
export async function fetchMessages(
  api: ApiClient,
  conversationId: string,
  cursor?: string,
): Promise<Page<MessageView>> {
  return unwrapCursorPage(
    api.api.v1.conversations[':conversationId'].messages.$get({
      param: { conversationId },
      query: { limit: String(MESSAGE_PAGE_SIZE), ...(cursor ? { cursor } : {}) },
    }),
  );
}

/** The chat with someone, if there is one yet, and who they are. Creates nothing. */
export async function findDirectConversation(
  api: ApiClient,
  userId: string,
): Promise<DirectLookupView> {
  const found = await unwrap(
    api.api.v1.conversations.direct[':userId'].$get({ param: { userId } }),
  );
  // A request between people who have connected since: opening it accepts it.
  if (found.conversation && found.trusted && found.conversation.request.status !== 'accepted') {
    return { ...found, conversation: await openDirectConversation(api, userId) };
  }
  return found;
}

/** Creates the chat with someone (or returns the one there is), for its first message. */
export async function openDirectConversation(
  api: ApiClient,
  userId: string,
): Promise<ConversationView> {
  return unwrap(api.api.v1.conversations.direct.$post({ json: { userId } }));
}

/** REST fallback for read receipts while the socket is down. */
export async function markConversationRead(api: ApiClient, conversationId: string) {
  return unwrap(
    api.api.v1.conversations[':conversationId'].read.$post({
      param: { conversationId },
      json: {},
    }),
  );
}

/** The people in a conversation other than the viewer. */
export function others(conversation: ConversationView, meId: string) {
  return conversation.members.filter((m) => m.userId !== meId);
}

export function conversationTitle(conversation: ConversationView, meId: string): string {
  if (conversation.type === 'group') return conversation.name ?? 'Group';
  return others(conversation, meId)[0]?.name ?? 'Conversation';
}

/** The person whose avatar and presence represent a direct conversation. */
export function counterpart(conversation: ConversationView, meId: string) {
  return conversation.type === 'direct' ? (others(conversation, meId)[0] ?? null) : null;
}

/** Unread latest messages from others, for desktop alerts; undefined until the list loaded. */
export function messageAlerts(
  pages: readonly Page<ConversationView>[] | undefined,
  meId: string,
): DesktopAlert[] | undefined {
  return pages
    ?.flatMap((page) => page.items)
    .flatMap((c) => {
      const last = c.lastMessage;
      if (!last || last.deletedAt || last.senderId === meId || c.mutedAt) return [];
      if (c.lastReadAt && c.lastReadAt >= last.createdAt) return [];
      const person = counterpart(c, meId);
      const name = conversationTitle(c, meId);
      return {
        id: c.id,
        at: last.createdAt,
        text: !person
          ? `New message in ${name}`
          : isIncomingRequest(c, meId)
            ? `${name} wants to message you`
            : `${name} sent you a message`,
        href: person ? `/app/messages?with=${person.userId}` : `/app/messages?c=${c.id}`,
      };
    });
}

export function previewText(conversation: ConversationView, meId: string): string {
  const last = conversation.lastMessage;
  if (!last) return 'No messages yet';
  const prefix =
    last.senderId === meId
      ? 'You: '
      : conversation.type === 'group'
        ? `${conversation.members.find((m) => m.userId === last.senderId)?.name.split(' ')[0] ?? 'Someone'}: `
        : '';
  return prefix + (last.content ?? 'Message deleted');
}

/** Read and delivery state of one of my messages, from the other members' marks. */
export function receiptFor(
  message: MessageView,
  conversation: ConversationView,
  meId: string,
): 'read' | 'delivered' | 'sent' {
  const members = others(conversation, meId);
  if (members.length === 0) return 'sent';
  const at = message.createdAt;
  if (members.every((m) => m.lastReadAt !== null && m.lastReadAt >= at)) return 'read';
  if (members.every((m) => m.lastDeliveredAt !== null && m.lastDeliveredAt >= at)) {
    return 'delivered';
  }
  return 'sent';
}

/** Compact time for lists: "14:05" today, else "20 Dec". UTC-free: uses the viewer's zone. */
export function listTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const sameDay = date.toDateString() === now.toDateString();
  return new Intl.DateTimeFormat(
    'en-GB',
    sameDay ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' },
  ).format(date);
}

export function bubbleTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso),
  );
}

/** A client-side id that makes a send idempotent across retries. */
export function newClientMessageId(): string {
  return `c_${crypto.randomUUID().replace(/-/g, '')}`;
}
