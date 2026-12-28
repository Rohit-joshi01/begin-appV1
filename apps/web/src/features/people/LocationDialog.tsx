import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LocateFixed, MapPin } from 'lucide-react';
import { useState } from 'react';
import { useApi } from '~/app/providers/ApiProvider';
import { Button } from '~/components/ui/Button';
import { Dialog } from '~/components/ui/Dialog';
import { Notice } from '~/components/ui/Feedback';
import { Toggle } from '~/components/ui/Toggle';
import { describeError } from '~/lib/api-error';
import { qk } from '~/lib/query-keys';
import { useUi } from '~/stores/StoresProvider';
import { discoveryQueries, updateDiscoveryPreferences, updateMyLocation } from './discovery';
import {
  browserGeolocation,
  GEO_MESSAGES,
  GeoFailure,
  readPosition,
  type GeoStatus,
} from './geolocation';
import styles from './LocationDialog.module.css';

/**
 * Optional location onboarding: one-time browser location, with permission, every failure
 * explained and retryable. Begin works without it; this only unlocks "nearby".
 */
export function LocationDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Find people around you"
      icon={<MapPin size={20} aria-hidden="true" />}
      className={styles.dialog}
    >
      <LocationForm onDone={onClose} />
    </Dialog>
  );
}

function useAfterSave() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: qk.myLocation }),
      qc.invalidateQueries({ queryKey: qk.discoveryPreferences }),
      qc.invalidateQueries({ queryKey: qk.discoverAll }),
    ]);
}

function LocationForm({ onDone }: { onDone: () => void }) {
  const api = useApi();
  const toast = useUi((s) => s.toast);
  const afterSave = useAfterSave();
  const location = useQuery(discoveryQueries.myLocation(api));
  const [shareDistance, setShareDistance] = useState(true);
  const [status, setStatus] = useState<GeoStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  async function locate() {
    setStatus('asking');
    setSaveError(null);
    let reading;
    try {
      reading = await readPosition(browserGeolocation());
    } catch (error) {
      setStatus(error instanceof GeoFailure ? error.status : 'unavailable');
      return;
    }
    setStatus('granted');
    try {
      await updateMyLocation(api, { coordinates: reading });
      await updateDiscoveryPreferences(api, {
        locationVisibility: shareDistance ? 'distance' : 'area',
      });
      await afterSave();
      toast('Location saved. Showing people around you.');
      onDone();
    } catch (error) {
      setSaveError(describeError(error));
    }
  }

  const failed =
    status === 'denied' ||
    status === 'unavailable' ||
    status === 'timeout' ||
    status === 'unsupported';
  const remaining = location.data?.changesRemainingToday;

  return (
    <div className={styles.tab}>
      <p className={styles.lead}>
        Begin reads your location once, when you press the button, to find people around you. Nobody
        sees where you are: others only see a rough distance such as “about 3 km”, and only if you
        allow it below. You can remove it any time in Settings.
      </p>
      <Toggle
        label="Show my approximate distance to people nearby"
        description="Off: nobody sees how far away you are."
        checked={shareDistance}
        onChange={setShareDistance}
      />
      {location.data?.stale && (
        <Notice tone="info">
          Your saved location is over 30 days old. Update it to keep seeing people nearby.
        </Notice>
      )}
      {failed && (
        <Notice tone="error" title="Couldn’t get your location">
          {GEO_MESSAGES[status]}
        </Notice>
      )}
      {saveError && (
        <Notice tone="error" title="Your location wasn’t saved">
          {saveError}
        </Notice>
      )}
      {remaining !== undefined && remaining <= 3 && (
        <p className={styles.muted}>
          {remaining === 0
            ? 'You have moved your location too often today. Try again tomorrow.'
            : `You can change your location ${remaining} more ${remaining === 1 ? 'time' : 'times'} today.`}
        </p>
      )}
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button
          icon={<LocateFixed size={16} aria-hidden="true" />}
          onClick={() => void locate()}
          disabled={status === 'asking' || remaining === 0}
        >
          {status === 'asking' ? 'Finding you…' : failed ? 'Try again' : 'Use my location'}
        </Button>
      </div>
    </div>
  );
}
