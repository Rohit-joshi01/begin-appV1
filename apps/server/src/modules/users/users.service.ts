import type { Database } from '@begin/db';
import type { UpdateUserInput } from '@begin/validators';
import { notFound } from '../../lib/errors';
import * as repo from './users.repository';
import type { PublicUser, UserRow } from './users.types';

export async function getCurrentUser(db: Database, userId: string): Promise<UserRow> {
  const row = await repo.findUserById(db, userId);
  if (!row) throw notFound('User');
  return row;
}

export async function getUserById(db: Database, userId: string): Promise<PublicUser> {
  const row = await repo.findPublicUserById(db, userId);
  if (!row) throw notFound('User');
  return row;
}

export async function updateCurrentUser(
  db: Database,
  userId: string,
  input: UpdateUserInput,
): Promise<UserRow> {
  const row = await repo.updateUser(db, userId, input);
  if (!row) throw notFound('User');
  return row;
}
