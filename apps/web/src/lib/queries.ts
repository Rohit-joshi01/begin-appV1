import { queryOptions } from '@tanstack/react-query';
import { fetchMe, fetchMyProfile } from '~/features/profile/api';
import { fetchPeople, fetchPerson } from '~/features/people/api';
import { fetchNotifications } from '~/features/requests/api';
import { fetchVentures } from '~/features/ventures/api';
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
  notifications: (api: ApiClient) =>
    queryOptions({
      queryKey: qk.notifications,
      queryFn: () => fetchNotifications(api),
      refetchInterval: 60_000,
    }),
};
