// Every time in the app is a number of seconds since midnight on the shift day.
// One unit everywhere means the mm:ss timer and the "arrives 12:30 PM" chips
// can be compared and subtracted without converting.

export const MIN = 60;
export const HOUR = 60 * MIN;

/** at(12, 30) is 12:30 PM. Hours are 24-hour. */
export function at(hour: number, minute = 0): number {
  return hour * HOUR + minute * MIN;
}

/** 45000 -> "12:30 PM" */
export function formatTime(seconds: number): string {
  const totalMinutes = Math.floor(seconds / MIN);
  const hour24 = Math.floor(totalMinutes / 60) % 24;
  const minute = totalMinutes % 60;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const suffix = hour24 < 12 ? 'AM' : 'PM';
  return `${hour12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

/** 125 -> "2:05". Used by the cleaning timer. */
export function formatDuration(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / MIN);
  return `${minutes}:${String(whole % MIN).padStart(2, '0')}`;
}
