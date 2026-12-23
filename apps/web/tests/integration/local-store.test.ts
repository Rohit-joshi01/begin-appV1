/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import { createLocalStore, DEFAULT_EXTRAS } from '~/stores/local';

describe('device-only store', () => {
  it('toggles saves and relate marks', () => {
    const s = createLocalStore();
    expect(s.getState().toggleSaved('person:u1')).toBe(true);
    expect(s.getState().toggleRelated('ask:a1')).toBe(true);
    expect(s.getState().saved).toEqual({ 'person:u1': true });
    expect(s.getState().toggleSaved('person:u1')).toBe(false);
    expect(s.getState().toggleRelated('ask:a1')).toBe(false);
    expect(s.getState()).toMatchObject({ saved: {}, related: {} });
  });

  it('merges profile extras per user over the defaults', () => {
    const s = createLocalStore();
    s.getState().setExtras('u1', { year: '2nd' });
    s.getState().setExtras('u1', { hideYear: true });
    expect(s.getState().extras.u1).toEqual({ ...DEFAULT_EXTRAS, year: '2nd', hideYear: true });
  });

  it('persists to this browser and restores after hydration', async () => {
    const a = createLocalStore();
    a.getState().toggleSaved('ask:a9');
    a.getState().setExtras('u2', { desktopAlerts: true });
    const b = createLocalStore();
    expect(b.getState().saved).toEqual({});
    await b.persist.rehydrate();
    expect(b.getState().saved).toEqual({ 'ask:a9': true });
    expect(b.getState().extras.u2?.desktopAlerts).toBe(true);
    expect(JSON.parse(localStorage.getItem('begin-local') ?? '{}')).toMatchObject({ version: 1 });
  });
});
