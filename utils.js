// Turn milliseconds into "mm:ss".
export function formatCountdown(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Turn a timestamp into "9:40 am".
export function formatClock(ts) {
  const d = new Date(ts);
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const ampm = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}

// Spoken form of the time left, e.g. "12 minutes".
export function spokenMinutes(ms) {
  const mins = Math.max(1, Math.ceil(ms / 60000));
  return `${mins} min`;
}
