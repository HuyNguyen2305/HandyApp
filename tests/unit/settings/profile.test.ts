import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { defaultProfile, exportProfile, importProfile, loadProfile, saveProfile, ProfileImportError } from '../../../src/settings/profile';

const fileOf = (text: string) => new File([text], 'profile.json');

beforeEach(() => { globalThis.indexedDB = new IDBFactory(); });

describe('profile', () => {
  it('has the right defaults', async () => {
    expect(await loadProfile()).toEqual({ version: 1, view: 'desktop', cameraId: null, sidebarOpen: true });
    expect(defaultProfile.view).toBe('desktop');
  });
  it('save then load round-trips', async () => {
    const p = { version: 1 as const, view: 'projector' as const, cameraId: 'cam1', sidebarOpen: false };
    await saveProfile(p);
    expect(await loadProfile()).toEqual(p);
  });
  it('export then import round-trips', async () => {
    const p = { version: 1 as const, view: 'projector' as const, cameraId: 'cam1', sidebarOpen: false };
    await saveProfile(p);
    const blob = await exportProfile();
    await saveProfile(defaultProfile);
    expect(await importProfile(new File([blob], 'p.json'))).toEqual(p);
    expect(await loadProfile()).toEqual(p);
  });
  it.each([['wrong version', '{"version":2}'], ['bad JSON', '{nope'], ['bad field', '{"version":1,"view":"x","cameraId":null,"sidebarOpen":true}']])(
    'import rejects %s and leaves the stored profile unchanged', async (_n, text) => {
      const p = { version: 1 as const, view: 'projector' as const, cameraId: null, sidebarOpen: true };
      await saveProfile(p);
      await expect(importProfile(fileOf(text))).rejects.toBeInstanceOf(ProfileImportError);
      expect(await loadProfile()).toEqual(p);
    });
});
