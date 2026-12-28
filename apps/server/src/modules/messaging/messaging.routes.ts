import { createRoute } from '@hono/zod-openapi';
import {
  createRouter,
  cursorEnvelope,
  envelope,
  errorResponses,
  jsonBody,
  jsonResponse,
} from '../../lib/openapi';
import * as controller from './messaging.controller';
import {
  AddMembersBodySchema,
  ConversationIdParamsSchema,
  ConversationSchema,
  CreateDirectBodySchema,
  CreateGroupBodySchema,
  DirectLookupSchema,
  DirectWithParamsSchema,
  ListConversationsQuery,
  ListMessagesQuery,
  MarkReadBodySchema,
  MemberParamsSchema,
  MessageSchema,
  ReadStateSchema,
  RemovedMemberSchema,
  SearchMessagesQuery,
} from './messaging.schema';

const tags = ['Messaging'];

export const listConversationsRoute = createRoute({
  method: 'get',
  path: '/conversations',
  tags,
  summary: "List the caller's conversations, most recent activity first",
  request: { query: ListConversationsQuery },
  responses: {
    200: jsonResponse(cursorEnvelope(ConversationSchema), 'Conversations'),
    ...errorResponses(),
  },
});

export const findDirectRoute = createRoute({
  method: 'get',
  path: '/conversations/direct/{userId}',
  tags,
  summary: 'Look up the direct conversation with a person, without creating one',
  request: { params: DirectWithParamsSchema },
  responses: {
    200: jsonResponse(envelope(DirectLookupSchema), 'The person, and the conversation if any'),
    ...errorResponses(403, 404),
  },
});

export const createDirectRoute = createRoute({
  method: 'post',
  path: '/conversations/direct',
  tags,
  summary: 'Open the direct conversation with a person (created on first use)',
  request: jsonBody(CreateDirectBodySchema),
  responses: {
    200: jsonResponse(envelope(ConversationSchema), 'The existing conversation'),
    201: jsonResponse(envelope(ConversationSchema), 'A new conversation'),
    ...errorResponses(404),
  },
});

export const createGroupRoute = createRoute({
  method: 'post',
  path: '/conversations/groups',
  tags,
  summary: 'Create a group conversation; the caller becomes its owner',
  request: jsonBody(CreateGroupBodySchema),
  responses: {
    201: jsonResponse(envelope(ConversationSchema), 'The new group'),
    ...errorResponses(),
  },
});

export const getConversationRoute = createRoute({
  method: 'get',
  path: '/conversations/{conversationId}',
  tags,
  summary: 'Get one conversation with its members and the caller’s unread count',
  request: { params: ConversationIdParamsSchema },
  responses: {
    200: jsonResponse(envelope(ConversationSchema), 'Conversation'),
    ...errorResponses(404),
  },
});

export const listMessagesRoute = createRoute({
  method: 'get',
  path: '/conversations/{conversationId}/messages',
  tags,
  summary: 'Message history, newest first. Pass meta.nextCursor as cursor for older messages',
  request: { params: ConversationIdParamsSchema, query: ListMessagesQuery },
  responses: {
    200: jsonResponse(cursorEnvelope(MessageSchema), 'Messages'),
    ...errorResponses(404),
  },
});

export const markReadRoute = createRoute({
  method: 'post',
  path: '/conversations/{conversationId}/read',
  tags,
  summary: 'Mark the conversation read up to a message (default: the newest)',
  request: { params: ConversationIdParamsSchema, ...jsonBody(MarkReadBodySchema) },
  responses: {
    200: jsonResponse(envelope(ReadStateSchema), 'The caller’s read mark'),
    ...errorResponses(404),
  },
});

export const acceptRequestRoute = createRoute({
  method: 'post',
  path: '/conversations/{conversationId}/accept',
  tags,
  summary: 'Accept a message request sent to you; it moves to Direct for both people',
  request: { params: ConversationIdParamsSchema },
  responses: {
    200: jsonResponse(envelope(ConversationSchema), 'The accepted conversation'),
    ...errorResponses(403, 404, 409),
  },
});

export const declineRequestRoute = createRoute({
  method: 'post',
  path: '/conversations/{conversationId}/decline',
  tags,
  summary: 'Decline a message request sent to you; its sender is not told',
  request: { params: ConversationIdParamsSchema },
  responses: {
    200: jsonResponse(envelope(ConversationSchema), 'The declined request'),
    ...errorResponses(403, 404, 409),
  },
});

export const addMembersRoute = createRoute({
  method: 'post',
  path: '/conversations/{conversationId}/members',
  tags,
  summary: 'Add people to a group (owner only)',
  request: { params: ConversationIdParamsSchema, ...jsonBody(AddMembersBodySchema) },
  responses: {
    200: jsonResponse(envelope(ConversationSchema), 'The updated group'),
    ...errorResponses(403, 404),
  },
});

export const removeMemberRoute = createRoute({
  method: 'delete',
  path: '/conversations/{conversationId}/members/{userId}',
  tags,
  summary: 'Remove someone from a group (owner), or leave it (yourself)',
  request: { params: MemberParamsSchema },
  responses: {
    200: jsonResponse(envelope(RemovedMemberSchema), 'Removed'),
    ...errorResponses(403, 404),
  },
});

export const searchMessagesRoute = createRoute({
  method: 'get',
  path: '/messages/search',
  tags,
  summary: 'Search message text across the caller’s conversations',
  request: { query: SearchMessagesQuery },
  responses: {
    200: jsonResponse(cursorEnvelope(MessageSchema), 'Matching messages, newest first'),
    ...errorResponses(404),
  },
});

export const messagingRouter = createRouter()
  .openapi(listConversationsRoute, controller.listConversations)
  .openapi(findDirectRoute, controller.findDirect)
  .openapi(createDirectRoute, controller.createDirect)
  .openapi(createGroupRoute, controller.createGroup)
  .openapi(getConversationRoute, controller.getConversation)
  .openapi(listMessagesRoute, controller.listMessages)
  .openapi(markReadRoute, controller.markRead)
  .openapi(acceptRequestRoute, controller.acceptRequest)
  .openapi(declineRequestRoute, controller.declineRequest)
  .openapi(addMembersRoute, controller.addMembers)
  .openapi(removeMemberRoute, controller.removeMember)
  .openapi(searchMessagesRoute, controller.searchMessages);
