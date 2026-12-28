import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useApi } from '~/app/providers/ApiProvider';
import { Button } from '~/components/ui/Button';
import { Dialog } from '~/components/ui/Dialog';
import { describeError } from '~/lib/api-error';
import { qk } from '~/lib/query-keys';
import { useUi } from '~/stores/StoresProvider';
import { deleteAsk, deleteVenture, type Venture } from './api';

/** What a Delete action removes: a whole venture, or one ask. */
export type DeleteTarget =
  { kind: 'venture'; id: string; name: string } | { kind: 'ask'; id: string; title: string };

const COPY = {
  venture: {
    body: 'This deletes the venture for everyone: its page, every ask and its thread, and the team. It comes off Explore and out of everyone’s Saved. You can’t undo this.',
    confirm: 'Delete venture',
    pending: 'Deleting',
    done: 'Venture deleted.',
  },
  ask: {
    body: 'It comes off the feed, Open calls and everyone’s Saved, and its thread goes with it. To stop taking help but keep it, close it instead. You can’t undo this.',
    confirm: 'Delete ask',
    pending: 'Deleting',
    done: 'Ask deleted.',
  },
} as const;

/**
 * Delete a venture or an ask, after a confirm dialog. `request` opens the dialog; render
 * `dialog` once, outside any clickable card, so clicks in it never reach the card.
 */
export function useDeletePost(onDeleted?: (target: DeleteTarget) => void) {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useUi((s) => s.toast);
  const [target, setTarget] = useState<DeleteTarget | null>(null);

  const mutation = useMutation({
    mutationFn: (t: DeleteTarget) =>
      t.kind === 'venture' ? deleteVenture(api, t.id) : deleteAsk(api, t.id),
    onSuccess: async (_, t) => {
      setTarget(null);
      // Take it off screen now; the refetches below catch everything else it touched.
      qc.setQueryData<Venture[]>(qk.ventures, (list) =>
        t.kind === 'venture'
          ? list?.filter((v) => v.id !== t.id)
          : list?.map((v) => ({ ...v, asks: v.asks.filter((a) => a.id !== t.id) })),
      );
      toast(COPY[t.kind].done);
      onDeleted?.(t);
      await Promise.all([
        qc.invalidateQueries({ queryKey: qk.ventures }),
        qc.invalidateQueries({ queryKey: qk.publicVenturesAll }),
        qc.invalidateQueries({ queryKey: qk.saved }),
        qc.invalidateQueries({ queryKey: qk.threads }),
      ]);
    },
    onError: (error) => toast(describeError(error), 'error'),
  });

  const copy = target ? COPY[target.kind] : null;
  const close = () => {
    if (!mutation.isPending) setTarget(null);
  };

  const dialog =
    target && copy ? (
      <Dialog
        open
        onClose={close}
        title={target.kind === 'venture' ? `Delete ${target.name}?` : 'Delete this ask?'}
        icon={<Trash2 aria-hidden="true" size={20} />}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={close}
              disabled={mutation.isPending}
              data-autofocus
            >
              Cancel
            </Button>
            <Button
              variant="coral"
              onClick={() => {
                mutation.mutate(target);
              }}
              loading={mutation.isPending}
              loadingLabel={copy.pending}
            >
              {copy.confirm}
            </Button>
          </>
        }
      >
        <p>
          {target.kind === 'ask' && (
            <>
              <strong>{target.title}</strong>.{' '}
            </>
          )}
          {copy.body}
        </p>
      </Dialog>
    ) : null;

  return { request: setTarget, dialog };
}
