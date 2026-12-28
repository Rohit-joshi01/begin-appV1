import { z } from '@hono/zod-openapi';
import {
  addConversationMembersSchema,
  conversationMemberViewSchema,
  conversationViewSchema,
  createDirectConversationSchema,
  createGroupConversationSchema,
  directLookupViewSchema,
  listConversationsQuerySchema,
  listMessagesQuerySchema,
  markConversationReadSchema,
  messageViewSchema,
  searchMessagesQuerySchema,
  userIdSchema,
} from '@begin/validators';
import { uuidParam } from '../../lib/openapi';

export const MessageSchema = messageViewSchema.openapi('Message');
export const ConversationMemberSchema = conversationMemberViewSchema.openapi('ConversationMember');
export const ConversationSchema = conversationViewSchema.openapi('Conversation');
export const DirectLookupSchema = directLookupViewSchema
  .extend({ conversation: ConversationSchema.nullable() })
  .openapi('DirectConversationLookup');

export const CreateDirectBodySchema = createDirectConversationSchema.openapi(
  'CreateDirectConversationBody',
);
export const CreateGroupBodySchema = createGroupConversationSchema.openapi(
  'CreateGroupConversationBody',
);
export const AddMembersBodySchema = addConversationMembersSchema.openapi(
  'AddConversationMembersBody',
);
export const MarkReadBodySchema = markConversationReadSchema.openapi('MarkConversationReadBody');

export const ListConversationsQuery = listConversationsQuerySchema;
export const ListMessagesQuery = listMessagesQuerySchema;
export const SearchMessagesQuery = searchMessagesQuerySchema;

export const ConversationIdParamsSchema = z.object({
  conversationId: uuidParam('conversationId'),
});
export const DirectWithParamsSchema = z.object({
  userId: userIdSchema.openapi({ param: { name: 'userId', in: 'path' } }),
});
export const MemberParamsSchema = z.object({
  conversationId: uuidParam('conversationId'),
  userId: userIdSchema.openapi({ param: { name: 'userId', in: 'path' } }),
});

export const ReadStateSchema = z
  .object({ conversationId: z.string(), lastReadAt: z.string().nullable() })
  .openapi('ConversationReadState');
export const RemovedMemberSchema = z
  .object({ removed: z.literal(true), conversationDeleted: z.boolean() })
  .openapi('RemovedConversationMember');
