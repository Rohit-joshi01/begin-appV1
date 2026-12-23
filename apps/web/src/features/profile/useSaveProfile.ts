import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '~/app/providers/ApiProvider';
import { qk } from '~/lib/query-keys';
import { useLocal } from '~/stores/StoresProvider';
import type { Profile } from '~/types/api';
import { saveProfile, type ProfileDraft } from './api';

/** Saves the editor and keeps device-only details (privacy, hidden year/branch) in sync. */
export function useSaveProfile(userId: string) {
  const api = useApi();
  const qc = useQueryClient();
  const setExtras = useLocal((s) => s.setExtras);
  return useMutation({
    mutationFn: (input: { draft: ProfileDraft; user: { name: string }; profile: Profile | null }) =>
      saveProfile(api, input.draft, { user: input.user, profile: input.profile }),
    onSuccess: async (profile, { draft }) => {
      setExtras(userId, {
        year: draft.year,
        branch: draft.branch,
        hideYear: draft.hideYear,
        hideBranch: draft.hideBranch,
      });
      qc.setQueryData(qk.myProfile, profile);
      await qc.invalidateQueries({ queryKey: ['people'] });
      await qc.invalidateQueries({ queryKey: qk.person(userId) });
    },
  });
}
