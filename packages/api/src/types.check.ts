/**
 * Compile-time checks that request and response types flow from the server routes.
 * `pnpm typecheck` fails if a route's contract drifts from what clients rely on.
 */
import type { InferRequestType, InferResponseType } from 'hono/client';
import type { ApiClient } from './index';

type Expect<T extends true> = T;
// Standard exact-type-equality idiom; the generic parameter is intentionally used once.
/* eslint-disable @typescript-eslint/no-unnecessary-type-parameters */
type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
/* eslint-enable @typescript-eslint/no-unnecessary-type-parameters */

type CreateTask = ApiClient['api']['v1']['projects'][':projectId']['tasks']['$post'];
type CreateTaskBody = InferRequestType<CreateTask>['json'];
type CreateTaskOk = InferResponseType<CreateTask, 201>;

type WorkspaceList = InferResponseType<ApiClient['api']['v1']['workspaces']['$get'], 200>;

export type Checks = [
  Expect<Equal<CreateTaskBody['title'], string>>,
  Expect<Equal<CreateTaskOk['success'], true>>,
  Expect<
    Equal<
      CreateTaskOk['data']['status'],
      'todo' | 'in_progress' | 'in_review' | 'done' | 'cancelled'
    >
  >,
  Expect<Equal<CreateTaskOk['data']['dueDate'], string | null>>,
  Expect<Equal<WorkspaceList['meta']['totalPages'], number>>,
  Expect<Equal<WorkspaceList['data'][number]['role'], 'owner' | 'admin' | 'member'>>,
];
