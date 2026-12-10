import { openDB, type IDBPDatabase } from 'idb';

// reach: how far away a hand may be and still count, 0..1 per mode (higher sees smaller, farther hands).
export type Reach = { desktop: number; projector: number };
export type Profile = { version: 1; view: 'desktop' | 'projector'; cameraId: string | null; sidebarOpen: boolean; reach: Reach; gestures: boolean };

export const defaultProfile: Profile = { version: 1, view: 'desktop', cameraId: null, sidebarOpen: true, reach: { desktop: 0.75, projector: 0.9 }, gestures: false };

export class ProfileImportError extends Error {}

async function withDb<T>(use: (d: IDBPDatabase) => Promise<T>): Promise<T> {
  const d = await openDB('hand-remote', 1, { upgrade: (u) => { u.createObjectStore('profile'); } });
  try { return await use(d); } finally { d.close(); }
}

// Returns the cleaned profile, or null when the shape or version is wrong.
const inRange = (n: unknown) => typeof n === 'number' && n >= 0 && n <= 1;

function parse(x: any): Profile | null {
  if (x?.version !== 1 || (x.view !== 'desktop' && x.view !== 'projector') || typeof x.sidebarOpen !== 'boolean'
    || !(x.cameraId === null || typeof x.cameraId === 'string')) return null;
  // Profiles saved before reach existed have none: they get the default.
  if (x.reach !== undefined && !(inRange(x.reach?.desktop) && inRange(x.reach?.projector))) return null;
  // gestures is opt-in: it starts off, and the camera runs only after the user turned it on (a saved or imported profile keeps that choice). Profiles saved before it existed load as off.
  if (x.gestures !== undefined && typeof x.gestures !== 'boolean') return null;
  return { version: 1, view: x.view, cameraId: x.cameraId, sidebarOpen: x.sidebarOpen, reach: x.reach ? { desktop: x.reach.desktop, projector: x.reach.projector } : defaultProfile.reach, gestures: x.gestures ?? false };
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
