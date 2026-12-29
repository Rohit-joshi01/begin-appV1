import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { fetchLikes } from '~/features/likes/api';
import { fetchMe, fetchMyProfile } from '~/features/profile/api';
import { fetchPeople, fetchPerson } from '~/features/people/api';
import { fetchNotifications, fetchReceivedInvitations } from '~/features/requests/api';
import { fetchSaved } from '~/features/saved/api';
import { fetchSearchTerms } from '~/features/search/api';
import { fetchVentures } from '~/features/ventures/api';
import {
  fetchPublicVenture,
  fetchPublicVentures,
  fetchVentureFeed,
} from '~/features/ventures/public-ventures';
import type { ApiClient } from './api';
import { qk } from './query-keys';

/**
 * Query definitions shared by route loaders (server API client, for SSR prefetching) and
 * components (browser API client). The same key means hydrated data is reused, not refetched.
 */
export const queries = {
  me: (api: ApiClient) => queryOptions({ queryKey: qk.me, queryFn: () => fetchMe(api) }),
  myProfile: (api: ApiClient) =>
    queryOptions({ queryKey: qk.myProfile, queryFn: () => fetchMyProfile(api) }),
  people: (api: ApiClient, q = '') =>
    queryOptions({ queryKey: qk.people(q), queryFn: () => fetchPeople(api, q) }),
  person: (api: ApiClient, userId: string) =>
    queryOptions({ queryKey: qk.person(userId), queryFn: () => fetchPerson(api, userId) }),
  ventures: (api: ApiClient) =>
    queryOptions({ queryKey: qk.ventures, queryFn: () => fetchVentures(api) }),
  searchTerms: (api: ApiClient) =>
    queryOptions({ queryKey: qk.searchTerms, queryFn: () => fetchSearchTerms(api) }),
  publicVentures: (api: ApiClient, q = '') =>
    infiniteQueryOptions({
      queryKey: qk.publicVentures(q),
      queryFn: ({ pageParam }) => fetchPublicVentures(api, q, pageParam),
      initialPageParam: 1,
      getNextPageParam: ({ meta }) => (meta.page < meta.totalPages ? meta.page + 1 : undefined),
    }),
  publicVenture: (api: ApiClient, id: string) =>
    queryOptions({ queryKey: qk.publicVenture(id), queryFn: () => fetchPublicVenture(api, id) }),
  /** The timeline of public ventures and their open calls, newest first, a cursor page at a time. */
  ventureFeed: (api: ApiClient) =>
    infiniteQueryOptions({
      queryKey: qk.ventureFeed,
      queryFn: ({ pageParam }) => fetchVentureFeed(api, pageParam),
      initialPageParam: null as string | null,
      getNextPageParam: (page) => page.nextCursor ?? undefined,
    }),
  notifications: (api: ApiClient) =>
    queryOptions({
      queryKey: qk.notifications,
      queryFn: () => fetchNotifications(api),
      refetchInterval: 60_000,
    }),
  receivedInvitations: (api: ApiClient) =>
    queryOptions({
      queryKey: qk.receivedInvitations,
      queryFn: () => fetchReceivedInvitations(api),
      // As often as notifications, so the badge and the list keep up with new requests.
      refetchInterval: 60_000,
    }),
  saved: (api: ApiClient) => queryOptions({ queryKey: qk.saved, queryFn: () => fetchSaved(api) }),
  likes: (api: ApiClient) => queryOptions({ queryKey: qk.likes, queryFn: () => fetchLikes(api) }),
};
