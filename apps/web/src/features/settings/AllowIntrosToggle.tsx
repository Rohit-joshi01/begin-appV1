import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '~/app/providers/ApiProvider';
import { Toggle } from '~/components/ui/Toggle';
import { describeError } from '~/lib/api-error';
import { useUi } from '~/stores/StoresProvider';
import { discoveryQueries, updateDiscoveryPreferences } from '../people/discovery';

/** "Allow intro requests", saved to the account as soon as it is switched. */
export function AllowIntrosToggle() {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useUi((s) => s.toast);
  const prefs = useQuery(discoveryQueries.preferences(api));
  const save = useMutation({
    mutationFn: (allowIntros: boolean) => updateDiscoveryPreferences(api, { allowIntros }),
    onSuccess: (next) => {
      qc.setQueryData(discoveryQueries.preferences(api).queryKey, next);
    },
    onError: (error) => {
      toast(describeError(error), 'error');
    },
  });
  return (
    <Toggle
      label="Allow intro requests"
      description="Other students can say hello and ask to connect. When off, they can’t send you new requests."
      checked={save.isPending ? save.variables : (prefs.data?.allowIntros ?? true)}
      onChange={(on) => {
        save.mutate(on);
      }}
      disabled={!prefs.data || save.isPending}
    />
  );
}
