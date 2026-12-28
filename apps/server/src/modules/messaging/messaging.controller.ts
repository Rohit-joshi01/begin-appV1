import type { RouteHandler } from '@hono/zod-openapi';
import { announceAcceptedRequests, broadcast } from '../../lib/broadcast';
import { currentUser, type AppEnv } from '../../lib/context';
import { cursorPaged, ok } from '../../lib/openapi';
import type {
  acceptRequestRoute,
  addMembersRoute,
  createDirectRoute,
  createGroupRoute,
  declineRequestRoute,
  findDirectRoute,
  getConversationRoute,
  listConversationsRoute,
  listMessagesRoute,
  markReadRoute,
  removeMemberRoute,
  searchMessagesRoute,
} from './messaging.routes';
import * as service from './messaging.service';

export const listConversations: RouteHandler<typeof listConversationsRoute, AppEnv> = async (c) => {
  const page = await service.listConversations(c.var.db, currentUser(c).id, c.req.valid('query'));
  return c.json(cursorPaged(page), 200);
};

export const findDirect: RouteHandler<typeof findDirectRoute, AppEnv> = async (c) => {
  const { userId } = c.req.valid('param');
  return c.json(ok(await service.findDirect(c.var.db, currentUser(c).id, userId)), 200);
};

export const createDirect: RouteHandler<typeof createDirectRoute, AppEnv> = async (c) => {
  const { userId } = c.req.valid('json');
  const me = currentUser(c).id;
  const { conversation, created, accepted } = await service.getOrCreateDirect(c.var.db, me, userId);
  const memberIds = conversation.members.map((m) => m.userId);
  if (accepted) await announceAcceptedRequests(c, [{ id: conversation.id, memberIds }]);
  if (created) {
    // An empty chat stays with whoever opened it until the first message is sent.
    await broadcast(c, [me], {
      type: 'conversation:updated',
      data: { conversationId: conversation.id, reason: 'created' },
    });
    return c.json(ok(conversation), 201);
  }
  return c.json(ok(conversation), 200);
};

export const createGroup: RouteHandler<typeof createGroupRoute, AppEnv> = async (c) => {
  const conversation = await service.createGroup(c.var.db, currentUser(c).id, c.req.valid('json'));
  await broadcast(
    c,
    conversation.members.map((m) => m.userId),
    { type: 'conversation:updated', data: { conversationId: conversation.id, reason: 'created' } },
  );
  return c.json(ok(conversation), 201);
};

export const getConversation: RouteHandler<typeof getConversationRoute, AppEnv> = async (c) => {
  const { conversationId } = c.req.valid('param');
  return c.json(
    ok(await service.getConversation(c.var.db, currentUser(c).id, conversationId)),
    200,
  );
};

export const listMessages: RouteHandler<typeof listMessagesRoute, AppEnv> = async (c) => {
  const { conversationId } = c.req.valid('param');
  const page = await service.listMessages(
    c.var.db,
    currentUser(c).id,
    conversationId,
    c.req.valid('query'),
  );
  return c.json(cursorPaged(page), 200);
};

export const markRead: RouteHandler<typeof markReadRoute, AppEnv> = async (c) => {
  const { conversationId } = c.req.valid('param');
  const userId = currentUser(c).id;
  const result = await service.markRead(
    c.var.db,
    userId,
    conversationId,
    c.req.valid('json').messageId,
  );
  if (result.changed && result.lastReadAt) {
    await broadcast(c, result.memberIds, {
      type: 'message:read',
      data: { conversationId, userId, lastReadAt: result.lastReadAt },
    });
  }
  return c.json(ok({ conversationId, lastReadAt: result.lastReadAt }), 200);
};

export const addMembers: RouteHandler<typeof addMembersRoute, AppEnv> = async (c) => {
  const { conversationId } = c.req.valid('param');
  const result = await service.addMembers(
    c.var.db,
    currentUser(c).id,
    conversationId,
    c.req.valid('json').userIds,
  );
  if (result.added.length > 0) {
    await broadcast(c, result.memberIds, {
      type: 'conversation:updated',
      data: { conversationId, reason: 'members_added' },
    });
  }
  return c.json(ok(result.conversation), 200);
};

export const removeMember: RouteHandler<typeof removeMemberRoute, AppEnv> = async (c) => {
  const { conversationId, userId: target } = c.req.valid('param');
  const result = await service.removeMember(c.var.db, currentUser(c).id, conversationId, target);
  await broadcast(c, [target], {
    type: 'conversation:updated',
    data: { conversationId, reason: 'removed' },
  });
  await broadcast(c, result.remaining, {
    type: 'conversation:updated',
    data: { conversationId, reason: 'member_removed' },
  });
  return c.json(ok({ removed: true as const, conversationDeleted: result.deleted }), 200);
};

export const searchMessages: RouteHandler<typeof searchMessagesRoute, AppEnv> = async (c) => {
  const page = await service.searchMessages(c.var.db, currentUser(c).id, c.req.valid('query'));
  return c.json(cursorPaged(page), 200);
};

export const acceptRequest: RouteHandler<typeof acceptRequestRoute, AppEnv> = async (c) => {
  const { conversationId } = c.req.valid('param');
  const result = await service.answerRequest(c.var.db, currentUser(c).id, conversationId, 'accept');
  if (result.changed) {
    await announceAcceptedRequests(c, [{ id: conversationId, memberIds: result.memberIds }]);
  }
  return c.json(ok(result.conversation), 200);
};

export const declineRequest: RouteHandler<typeof declineRequestRoute, AppEnv> = async (c) => {
  const me = currentUser(c).id;
  const { conversationId } = c.req.valid('param');
  const result = await service.answerRequest(c.var.db, me, conversationId, 'decline');
  // Only the recipient's other tabs hear about it: the sender is not told.
  if (result.changed) {
    await broadcast(c, [me], {
      type: 'conversation:updated',
      data: { conversationId, reason: 'request_declined' },
    });
  }
  return c.json(ok(result.conversation), 200);
};
