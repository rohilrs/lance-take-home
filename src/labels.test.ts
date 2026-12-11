import { describe, expect, it } from 'vitest';
import type { Room } from './data';
import { chipsFor, jobLabel } from './labels';
import { at } from './time';

const checkout: Room = {
  number: 101,
  type: 'checkout',
  bed: 'King',
  plannedMin: 35,
  arrival: at(12, 30),
  status: 'todo',
};
const stayover: Room = { number: 105, type: 'stayover', bed: 'Queen', plannedMin: 20, status: 'todo' };

describe('jobLabel', () => {
  it('uses plain words for both kinds of clean', () => {
    expect(jobLabel(checkout)).toBe('Checkout clean · King · ~35 min');
    expect(jobLabel(stayover)).toBe('Stayover refresh · Queen · ~20 min');
  });
});

describe('arrival chip', () => {
  it('is red when the guest arrives in under 2 hours', () => {
    // 12:30 PM arrival, one second inside the 2-hour window.
    expect(chipsFor(checkout, at(10, 30) + 1)).toEqual([
      { tone: 'red', icon: 'clock', text: 'Guest arrives 12:30 PM' },
    ]);
  });

  it('is amber when the arrival is exactly 2 hours away or more', () => {
    expect(chipsFor(checkout, at(10, 30))[0]).toMatchObject({
      tone: 'amber',
      text: 'Guest arrives 12:30 PM',
    });
  });

  it('marks an early check-in in words', () => {
    const chips = chipsFor({ ...checkout, earlyCheckIn: true }, at(10, 52));
    expect(chips[0]?.text).toBe('Guest arrives 12:30 PM (early)');
  });

  it('says the guest was due once the arrival time has passed', () => {
    expect(chipsFor(checkout, at(12, 30))[0]).toMatchObject({
      tone: 'red',
      text: 'Guest was due 12:30 PM',
    });
  });

  it('says so when a checkout has no arrival', () => {
    expect(chipsFor({ ...checkout, arrival: undefined }, at(10, 52))).toEqual([
      { tone: 'neutral', icon: 'clock', text: 'No arrival today' },
    ]);
  });
});

describe('other chips', () => {
  it('adds a blue VIP chip after the arrival chip', () => {
    const chips = chipsFor({ ...checkout, arrival: at(14, 0), vip: true }, at(10, 52));
    expect(chips.map((chip) => [chip.tone, chip.text])).toEqual([
      ['amber', 'Guest arrives 2:00 PM'],
      ['blue', 'VIP'],
    ]);
  });

  it('shows a green chip while a stayover guest is out', () => {
    const room = { ...stayover, guestOutUntil: at(13, 0) };
    expect(chipsFor(room, at(12, 59))[0]).toMatchObject({
      tone: 'green',
      text: 'Guest out till 1:00 PM',
    });
  });

  it('falls back to "Guest staying" once the guest is due back', () => {
    const room = { ...stayover, guestOutUntil: at(13, 0) };
    expect(chipsFor(room, at(13, 0))).toEqual([
      { tone: 'neutral', icon: 'bed', text: 'Guest staying' },
    ]);
  });

  it('tells her why a returned room was skipped earlier', () => {
    const room: Room = {
      ...stayover,
      status: 'snoozed',
      snoozeUntil: at(11, 22),
      snoozeReason: 'dnd',
    };
    expect(chipsFor(room, at(11, 22)).map((chip) => chip.text)).toEqual([
      'Guest staying',
      'Was: Do Not Disturb',
    ]);
  });
});

describe('wrench chip', () => {
  const workOrder = { id: 'WO-1042', issue: 'ac' as const, photo: false, blocksRoom: false };

  it('is added to a room with a reported problem', () => {
    const chips = chipsFor({ ...stayover, workOrder }, at(10, 52));
    expect(chips.at(-1)).toEqual({ tone: 'neutral', icon: 'wrench', text: 'AC/heat reported' });
  });

  it('reads "Problem reported" for something else', () => {
    const chips = chipsFor({ ...stayover, workOrder: { ...workOrder, issue: 'other' } }, at(10, 52));
    expect(chips.at(-1)?.text).toBe('Problem reported');
  });

  it('is absent when nothing was reported', () => {
    expect(chipsFor(stayover, at(10, 52)).some((chip) => chip.icon === 'wrench')).toBe(false);
  });
});
