/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import { createLocalStore, DEFAULT_EXTRAS } from '~/stores/local';

describe('device-only store', () => {
  it('forgets moved saves', () => {
    const s = createLocalStore();
    s.setState({ saved: { 'ask:a1': true, 'ask:a2': true } });
    s.getState().forgetSaved(['ask:a1']);
    expect(s.getState().saved).toEqual({ 'ask:a2': true });
  });

  it('merges profile extras per user over the defaults', () => {
    const s = createLocalStore();
    s.getState().setExtras('u1', { year: '2nd' });
    s.getState().setExtras('u1', { hideYear: true });
    expect(s.getState().extras.u1).toEqual({ ...DEFAULT_EXTRAS, year: '2nd', hideYear: true });
  });

  it('persists to this browser and restores after hydration', async () => {
    const a = createLocalStore();
    a.setState({ saved: { 'ask:a9': true } });
    a.getState().setExtras('u2', { desktopAlerts: true });
    const b = createLocalStore();
    expect(b.getState().saved).toEqual({});
    await b.persist.rehydrate();
    expect(b.getState().saved).toEqual({ 'ask:a9': true });
    expect(b.getState().extras.u2?.desktopAlerts).toBe(true);
    expect(JSON.parse(localStorage.getItem('begin-local') ?? '{}')).toMatchObject({ version: 1 });
  });
});
