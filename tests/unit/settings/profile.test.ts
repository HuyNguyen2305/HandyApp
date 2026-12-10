import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { defaultProfile, exportProfile, importProfile, loadProfile, saveProfile, ProfileImportError } from '../../../src/settings/profile';

const fileOf = (text: string) => new File([text], 'profile.json');

beforeEach(() => { globalThis.indexedDB = new IDBFactory(); });

describe('profile', () => {
  it('has the right defaults', async () => {
    expect(await loadProfile()).toEqual({ version: 1, view: 'desktop', cameraId: null, sidebarOpen: true, reach: { desktop: 0.75, projector: 0.9 }, gestures: false });
    expect(defaultProfile.view).toBe('desktop');
  });
  it('save then load round-trips', async () => {
    const p = { ...defaultProfile, view: 'projector' as const, cameraId: 'cam1', sidebarOpen: false };
    await saveProfile(p);
    expect(await loadProfile()).toEqual(p);
  });
  it('export then import round-trips', async () => {
    const p = { ...defaultProfile, view: 'projector' as const, cameraId: 'cam1', sidebarOpen: false };
    await saveProfile(p);
    const blob = await exportProfile();
    await saveProfile(defaultProfile);
    expect(await importProfile(new File([blob], 'p.json'))).toEqual(p);
    expect(await loadProfile()).toEqual(p);
  });
  it.each([['wrong version', '{"version":2}'], ['bad JSON', '{nope'], ['bad field', '{"version":1,"view":"x","cameraId":null,"sidebarOpen":true}']])(
    'import rejects %s and leaves the stored profile unchanged', async (_n, text) => {
      const p = { ...defaultProfile, view: 'projector' as const, cameraId: null, sidebarOpen: true };
      await saveProfile(p);
      await expect(importProfile(fileOf(text))).rejects.toBeInstanceOf(ProfileImportError);
      expect(await loadProfile()).toEqual(p);
    });

  it('gestures is off by default, stored profiles without it load as off, and it round-trips', async () => {
    expect(defaultProfile.gestures).toBe(false);
    const { openDB } = await import('idb');
    const d = await openDB('hand-remote', 1, { upgrade: (u) => { u.createObjectStore('profile'); } });
    await d.put('profile', { version: 1, view: 'desktop', cameraId: null, sidebarOpen: true, reach: { desktop: 0.5, projector: 0.5 } }, 'current');
    d.close();
    expect((await loadProfile()).gestures).toBe(false);
    await saveProfile({ ...defaultProfile, gestures: true });
    expect((await loadProfile()).gestures).toBe(true);
  });
  it('import rejects gestures that is not a boolean', async () => {
    await expect(importProfile(fileOf('{"version":1,"view":"desktop","cameraId":null,"sidebarOpen":true,"gestures":"yes"}'))).rejects.toBeInstanceOf(ProfileImportError);
  });
  it('a stored profile without reach loads with the default reach', async () => {
    const { openDB } = await import('idb');
    const d = await openDB('hand-remote', 1, { upgrade: (u) => { u.createObjectStore('profile'); } });
    await d.put('profile', { version: 1, view: 'projector', cameraId: null, sidebarOpen: false }, 'current');
    d.close();
    expect(await loadProfile()).toEqual({ ...defaultProfile, view: 'projector', sidebarOpen: false });
  });
  it('import accepts a version 1 file without reach', async () => {
    const p = await importProfile(fileOf('{"version":1,"view":"desktop","cameraId":null,"sidebarOpen":true}'));
    expect(p.reach).toEqual({ desktop: 0.75, projector: 0.9 });
  });
  it.each([['out of range', '{"desktop":2,"projector":0.5}'], ['not a number', '{"desktop":"far","projector":0.5}'], ['missing a mode', '{"desktop":0.5}']])(
    'import rejects reach that is %s and leaves the stored profile unchanged', async (_n, reach) => {
      const p = { ...defaultProfile, view: 'projector' as const };
      await saveProfile(p);
      await expect(importProfile(fileOf(`{"version":1,"view":"desktop","cameraId":null,"sidebarOpen":true,"reach":${reach}}`))).rejects.toBeInstanceOf(ProfileImportError);
      expect(await loadProfile()).toEqual(p);
    });
});
