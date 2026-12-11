import { describe, expect, it } from 'vitest';
import { SEED_ROOMS, SHIFT_NOW, type Room } from './data';
import { orderQueue, snoozeUntil } from './queue';
import { at, formatDuration, formatTime } from './time';

// Expected values in this file are written out by hand (room numbers, clock
// times) and never computed with the code under test.

const numbers = (rooms: Room[]) => rooms.map((room) => room.number);

function checkout(number: number, arrival?: number, extra: Partial<Room> = {}): Room {
  return { number, type: 'checkout', bed: 'King', plannedMin: 35, arrival, status: 'todo', ...extra };
}

function stayover(number: number, extra: Partial<Room> = {}): Room {
  return { number, type: 'stayover', bed: 'King', plannedMin: 20, status: 'todo', ...extra };
}

describe('orderQueue on the seed shift at 10:52 AM', () => {
  const queue = orderQueue(SEED_ROOMS, SHIFT_NOW);

  it('puts 101 up next: the checkout with the earliest arrival', () => {
    expect(queue.current).toBeNull();
    expect(queue.upNext?.number).toBe(101);
  });

  it('orders the rest: checkouts by arrival, the guest-out stayover, other stayovers', () => {
    expect(numbers(queue.then)).toEqual([106, 104, 110, 105, 107, 108]);
  });

  it('lists finished rooms most recent first and has nothing snoozed', () => {
    expect(numbers(queue.done)).toEqual([103, 102]);
    expect(queue.later).toEqual([]);
  });

  it('accounts for all 9 rooms exactly once', () => {
    const all = [queue.upNext!, ...queue.then, ...queue.later, ...queue.done];
    expect(numbers(all).sort()).toEqual([101, 102, 103, 104, 105, 106, 107, 108, 110]);
  });
});

describe('checkouts', () => {
  it('sorts by arrival time, not by room number', () => {
    // Room numbers run opposite to arrivals, so the two rules disagree.
    const rooms = [checkout(101, at(15, 0)), checkout(102, at(14, 0)), checkout(103, at(12, 30))];
    const queue = orderQueue(rooms, at(10, 52));
    expect(queue.upNext?.number).toBe(103);
    expect(numbers(queue.then)).toEqual([102, 101]);
  });

  it('treats a checkout with no arrival as needed by 5 PM', () => {
    // 4:59 PM arrival goes before it, 5:01 PM arrival goes after it.
    const rooms = [checkout(101, at(17, 1)), checkout(102), checkout(103, at(16, 59))];
    const queue = orderQueue(rooms, at(10, 52));
    expect(numbers([queue.upNext!, ...queue.then])).toEqual([103, 102, 101]);
  });

  it('come before every stayover, even one whose guest is out', () => {
    const rooms = [stayover(101, { guestOutUntil: at(13, 0) }), stayover(102), checkout(103)];
    const queue = orderQueue(rooms, at(10, 52));
    expect(numbers([queue.upNext!, ...queue.then])).toEqual([103, 101, 102]);
  });

  it('break ties on the lower room number, whatever order they arrive in', () => {
    const rooms = [checkout(110), checkout(104), checkout(107)];
    const queue = orderQueue(rooms, at(10, 52));
    expect(numbers([queue.upNext!, ...queue.then])).toEqual([104, 107, 110]);
  });
});

describe('stayovers', () => {
  // 108 has the higher number, so it only goes first because the guest is out.
  const rooms = [stayover(107), stayover(108, { guestOutUntil: at(13, 0) })];

  it('puts a stayover whose guest is out ahead of the others', () => {
    const queue = orderQueue(rooms, at(12, 59));
    expect(numbers([queue.upNext!, ...queue.then])).toEqual([108, 107]);
  });

  it('drops that head start the minute the guest is due back', () => {
    const queue = orderQueue(rooms, at(13, 0));
    expect(numbers([queue.upNext!, ...queue.then])).toEqual([107, 108]);
  });
});

describe('snoozed rooms', () => {
  const rooms = [
    checkout(104, at(15, 0)),
    checkout(106, at(14, 0), { status: 'snoozed', snoozeUntil: at(11, 22), snoozeReason: 'dnd' }),
    stayover(107),
  ];

  it('stay out of the queue until their time is up', () => {
    const queue = orderQueue(rooms, at(11, 22) - 1);
    expect(queue.upNext?.number).toBe(104);
    expect(numbers(queue.then)).toEqual([107]);
    expect(numbers(queue.later)).toEqual([106]);
  });

  it('come back on their own at the return time, in their normal place', () => {
    // 106 arrives before 104, so it returns to the front, not to the end.
    const queue = orderQueue(rooms, at(11, 22));
    expect(queue.upNext?.number).toBe(106);
    expect(numbers(queue.then)).toEqual([104, 107]);
    expect(queue.later).toEqual([]);
  });

  it('are listed soonest return first', () => {
    const snoozed = [
      stayover(105, { status: 'snoozed', snoozeUntil: at(12, 30) }),
      stayover(107, { status: 'snoozed', snoozeUntil: at(11, 22) }),
      stayover(108, { status: 'snoozed', snoozeUntil: at(11, 52) }),
    ];
    const queue = orderQueue(snoozed, at(10, 52));
    expect(queue.upNext).toBeNull();
    expect(numbers(queue.later)).toEqual([107, 108, 105]);
  });

  it('never hide a room that was snoozed without a return time', () => {
    const queue = orderQueue([stayover(107, { status: 'snoozed' })], at(10, 52));
    expect(queue.upNext?.number).toBe(107);
    expect(queue.later).toEqual([]);
  });
});

describe('a room being cleaned', () => {
  const rooms = [
    checkout(101, at(12, 30), { status: 'cleaning', startedAt: at(10, 52) }),
    checkout(104, at(15, 0)),
    checkout(106, at(14, 0)),
  ];
  const queue = orderQueue(rooms, at(10, 55));

  it('is the current room, and nothing else is offered as up next', () => {
    expect(queue.current?.number).toBe(101);
    expect(queue.upNext).toBeNull();
  });

  it('leaves every waiting room in the Then list', () => {
    expect(numbers(queue.then)).toEqual([106, 104]);
  });
});

describe('edge cases', () => {
  it('returns empty sections when every room is done', () => {
    const rooms = [
      checkout(101, undefined, { status: 'done', doneAt: at(11, 0), doneKind: 'clean' }),
      stayover(102, { status: 'done', doneAt: at(11, 30), doneKind: 'declined' }),
    ];
    const queue = orderQueue(rooms, at(12, 0));
    expect(queue.current).toBeNull();
    expect(queue.upNext).toBeNull();
    expect(queue.then).toEqual([]);
    expect(queue.later).toEqual([]);
    expect(numbers(queue.done)).toEqual([102, 101]);
  });

  it('does not reorder the array it was given', () => {
    const rooms = [checkout(110), checkout(104)];
    orderQueue(rooms, at(10, 52));
    expect(numbers(rooms)).toEqual([110, 104]);
  });
});

describe('snoozeUntil', () => {
  it('adds 30 minutes', () => {
    expect(formatTime(snoozeUntil('30min', at(10, 52)))).toBe('11:22 AM');
  });

  it('adds an hour', () => {
    expect(formatTime(snoozeUntil('1hour', at(10, 52)))).toBe('11:52 AM');
  });

  it('uses 12:30 PM for "last thing before I leave", whatever the time is now', () => {
    expect(formatTime(snoozeUntil('last', at(10, 52)))).toBe('12:30 PM');
    expect(formatTime(snoozeUntil('last', at(11, 40)))).toBe('12:30 PM');
  });
});

describe('time formatting', () => {
  it('formats clock times in 12-hour form', () => {
    expect(formatTime(at(10, 5))).toBe('10:05 AM');
    expect(formatTime(at(12, 30))).toBe('12:30 PM');
    expect(formatTime(at(13, 0))).toBe('1:00 PM');
    expect(formatTime(at(0, 7))).toBe('12:07 AM');
  });

  it('formats the timer as minutes and seconds', () => {
    expect(formatDuration(6)).toBe('0:06');
    expect(formatDuration(125)).toBe('2:05');
    expect(formatDuration(35 * 60)).toBe('35:00');
  });
});
