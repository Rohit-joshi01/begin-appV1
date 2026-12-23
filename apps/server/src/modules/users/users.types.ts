import type { user } from '@begin/db';

export type UserRow = typeof user.$inferSelect;
export type PublicUser = Pick<UserRow, 'id' | 'name' | 'image' | 'createdAt'>;
