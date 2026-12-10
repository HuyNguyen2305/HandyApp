import { useEffect, useRef, useState } from 'react';
import { exportProfile, importProfile, type Profile } from '../settings/profile';
import type { Tracker } from '../hands/tracker';
import { HandDebugView } from './HandDebugView';

type Props = { profile: Profile; onChange: (p: Profile) => void; onClose: () => void; tracker?: Tracker };

export function SettingsPanel({ profile, onChange, onClose, tracker }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  // Only asked for once the panel is open. Camera ids stay empty until permission is granted, so those are skipped.
  useEffect(() => {
    navigator.mediaDevices?.enumerateDevices().then((d) => setCameras(d.filter((x) => x.kind === 'videoinput' && x.deviceId))).catch(() => {});
  }, []);

  const download = async () => {
    const url = URL.createObjectURL(await exportProfile());
    const a = Object.assign(document.createElement('a'), { href: url, download: 'hand-remote-profile.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); // some browsers read the blob after click() returns
  };
  const upload = async (f?: File) => {
    if (!f) return;
    try { onChange(await importProfile(f)); setError(null); } catch (e) { setError((e as Error).message); }
  };
  const seg = (view: Profile['view'], label: string) => (
    <button className={`btn ${profile.view === view ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={profile.view === view} onClick={() => onChange({ ...profile, view })}>{label}</button>
  );

  return (
    <dialog ref={ref} onClose={onClose} aria-label="Settings" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius)', padding: 24, width: 480 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>Settings</h2>
        <div style={{ display: 'flex', gap: 12 }}>{seg('desktop', 'Desktop')}{seg('projector', 'Projector')}</div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 15, minHeight: 'var(--touch)' }}>
          <input type="checkbox" aria-label="Gestures" checked={profile.gestures} onChange={(e) => onChange({ ...profile, gestures: e.target.checked })} />
          Control with hand gestures (uses the camera)
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 15 }}>
          Range
          <input type="range" aria-label="Range" min={0} max={1} step={0.05} value={profile.reach[profile.view]}
            onChange={(e) => onChange({ ...profile, reach: { ...profile.reach, [profile.view]: Number(e.target.value) } })} />
          <span style={{ color: 'var(--muted)', fontSize: 14 }}>Higher sees smaller, farther hands.</span>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 15 }}>
          Camera
          <select value={profile.cameraId ?? ''} onChange={(e) => onChange({ ...profile, cameraId: e.target.value || null })}
            style={{ height: 'var(--touch)', borderRadius: 'var(--radius)', background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border-strong)', padding: '0 12px' }}>
            <option value="">Default</option>
            {profile.cameraId && !cameras.some((c) => c.deviceId === profile.cameraId) && <option value={profile.cameraId}>Saved camera</option>}
            {cameras.map((c, i) => <option key={c.deviceId} value={c.deviceId}>{c.label || `Camera ${i + 1}`}</option>)}
          </select>
        </label>
        {tracker && <HandDebugView tracker={tracker} profile={profile} />}
        <div style={{ display: 'flex', gap: 12 }}>
          <button className="btn btn-secondary" onClick={download}>Export profile</button>
          <button className="btn btn-secondary" onClick={() => picker.current?.click()}>Import profile</button>
          <input ref={picker} type="file" accept="application/json" hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
        {error && <span role="alert" style={{ color: 'var(--muted)', fontSize: 14 }}>{error}</span>}
        <button className="btn btn-primary" data-gesture-default style={{ alignSelf: 'flex-end' }} onClick={onClose}>Done</button>
      </div>
    </dialog>
  );
}
