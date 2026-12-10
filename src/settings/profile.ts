import { openDB, type IDBPDatabase } from 'idb';

export type Profile = { version: 1; view: 'desktop' | 'projector'; cameraId: string | null; sidebarOpen: boolean };

export const defaultProfile: Profile = { version: 1, view: 'desktop', cameraId: null, sidebarOpen: true };

export class ProfileImportError extends Error {}

async function withDb<T>(use: (d: IDBPDatabase) => Promise<T>): Promise<T> {
  const d = await openDB('hand-remote', 1, { upgrade: (u) => { u.createObjectStore('profile'); } });
  try { return await use(d); } finally { d.close(); }
}

// Returns the cleaned profile, or null when the shape or version is wrong.
function parse(x: any): Profile | null {
  if (x?.version !== 1 || (x.view !== 'desktop' && x.view !== 'projector') || typeof x.sidebarOpen !== 'boolean'
    || !(x.cameraId === null || typeof x.cameraId === 'string')) return null;
  return { version: 1, view: x.view, cameraId: x.cameraId, sidebarOpen: x.sidebarOpen };
}

export async function loadProfile(): Promise<Profile> {
  return parse(await withDb((d) => d.get('profile', 'current'))) ?? defaultProfile;
}

export async function saveProfile(p: Profile): Promise<void> {
  await withDb((d) => d.put('profile', p, 'current'));
}

export async function exportProfile(): Promise<Blob> {
  return new Blob([JSON.stringify(await loadProfile(), null, 2)], { type: 'application/json' });
}

export async function importProfile(file: File): Promise<Profile> {
  let p: Profile | null = null;
  try { p = parse(JSON.parse(await file.text())); } catch { /* falls through to the error below */ }
  if (!p) throw new ProfileImportError('Not a Hand Remote profile (version 1)');
  await saveProfile(p);
  return p;
}
