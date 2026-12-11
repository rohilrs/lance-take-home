import { describe, expect, it } from 'vitest';
import { SEED_ROOMS } from './data';
import { orderQueue } from './queue';
import { initialState, reducer, type Action, type State } from './state';
import { at } from './time';

function run(state: State, ...actions: Action[]): State {
  return actions.reduce(reducer, state);
}

const room = (state: State, number: number) => state.rooms.find((r) => r.number === number)!;

describe('start', () => {
  const started = run(initialState(), { type: 'start', room: 101 });

  it('marks the room as being cleaned from the current time', () => {
    expect(room(started, 101)).toMatchObject({ status: 'cleaning', startedAt: at(10, 52) });
  });

  it('shows a toast that can be undone', () => {
    expect(started.toast).toMatchObject({ title: '101 started' });
    expect(started.toast?.undo).toBe(SEED_ROOMS);
  });

  it('refuses a second room while one is being cleaned', () => {
    expect(run(started, { type: 'start', room: 106 })).toBe(started);
  });

  it('refuses a room that is already done', () => {
    const state = initialState();
    expect(run(state, { type: 'start', room: 102 })).toBe(state);
  });

  it('closes the sheet it was started from', () => {
    const state = run(
      initialState(),
      { type: 'openSheet', sheet: { kind: 'room', room: 104 } },
      { type: 'start', room: 104 },
    );
    expect(state.sheet).toBeNull();
    expect(room(state, 104).status).toBe('cleaning');
  });
});

describe('done', () => {
  // Start at 10:52:00, work for 20 minutes and 5 seconds, then finish.
  const finished = run(
    initialState(),
    { type: 'start', room: 101 },
    { type: 'tick', seconds: 1205 },
    { type: 'done', room: 101 },
  );

  it('moves the room to done with the finish time and time spent', () => {
    expect(room(finished, 101)).toMatchObject({
      status: 'done',
      doneKind: 'clean',
      doneAt: at(11, 12) + 5,
      elapsedBefore: 1205,
    });
  });

  it('makes 106 the next room and says so in the toast', () => {
    expect(orderQueue(finished.rooms, finished.now).upNext?.number).toBe(106);
    expect(finished.toast).toMatchObject({ title: '101 is clean', detail: 'Up next: 106' });
  });

  it('does nothing for a room that is not being cleaned', () => {
    const state = initialState();
    expect(run(state, { type: 'done', room: 101 })).toBe(state);
  });

  it('says "All rooms done" after the last room', () => {
    const lastRoom = SEED_ROOMS.map((r) =>
      r.number === 101 || r.status === 'done'
        ? r
        : { ...r, status: 'done' as const, doneAt: at(10, 50), doneKind: 'clean' as const },
    );
    const state = run(initialState(lastRoom), { type: 'start', room: 101 }, { type: 'done', room: 101 });
    expect(state.toast?.detail).toBe('All rooms done');
  });
});

describe('undo', () => {
  it('after Start, puts back the exact rooms from before', () => {
    const state = run(initialState(), { type: 'start', room: 101 }, { type: 'undo' });
    expect(state.rooms).toBe(SEED_ROOMS);
  });

  it('after Done, the room is being cleaned again with its original start time', () => {
    const state = run(
      initialState(),
      { type: 'start', room: 101 },
      { type: 'tick', seconds: 600 },
      { type: 'done', room: 101 },
      { type: 'tick', seconds: 3 },
      { type: 'undo' },
    );
    expect(room(state, 101)).toMatchObject({ status: 'cleaning', startedAt: at(10, 52) });
    expect(room(state, 101).doneAt).toBeUndefined();
  });

  it('never rewinds the clock', () => {
    const state = run(
      initialState(),
      { type: 'start', room: 101 },
      { type: 'tick', seconds: 4 },
      { type: 'undo' },
    );
    expect(state.now).toBe(at(10, 52) + 4);
  });

  it('can only be used once per change', () => {
    const undone = run(initialState(), { type: 'start', room: 101 }, { type: 'undo' });
    expect(undone.toast).toMatchObject({ title: 'Undone' });
    expect(undone.toast?.undo).toBeUndefined();
    expect(run(undone, { type: 'undo' })).toBe(undone);
  });

  it('does nothing when there is no toast', () => {
    const state = initialState();
    expect(run(state, { type: 'undo' })).toBe(state);
  });
});

describe('toast', () => {
  it('is dismissed by its own id', () => {
    const started = run(initialState(), { type: 'start', room: 101 });
    expect(run(started, { type: 'dismissToast', id: started.toast!.id }).toast).toBeNull();
  });

  it('is not dismissed by the timer of an older toast', () => {
    const started = run(initialState(), { type: 'start', room: 101 });
    const finished = run(started, { type: 'done', room: 101 });
    const stale = run(finished, { type: 'dismissToast', id: started.toast!.id });
    expect(stale.toast?.title).toBe('101 is clean');
  });

  it('keeps the rooms as they are when it times out', () => {
    const started = run(initialState(), { type: 'start', room: 101 });
    const dismissed = run(started, { type: 'dismissToast', id: started.toast!.id });
    expect(dismissed.rooms).toBe(started.rooms);
  });
});

describe('snooze (Do Not Disturb)', () => {
  const snoozed = run(initialState(), { type: 'snooze', room: 106, reason: 'dnd', option: '30min' });

  it('moves the room to later for 30 minutes', () => {
    expect(room(snoozed, 106)).toMatchObject({
      status: 'snoozed',
      snoozeReason: 'dnd',
      snoozeUntil: at(11, 22),
    });
    const queue = orderQueue(snoozed.rooms, snoozed.now);
    expect(queue.later.map((r) => r.number)).toEqual([106]);
    expect(queue.then.map((r) => r.number)).toEqual([104, 110, 105, 107, 108]);
  });

  it('says when it comes back and who was told', () => {
    expect(snoozed.toast).toMatchObject({
      title: '106 moved to later',
      detail: 'Back at 11:22 AM · Jordan notified',
    });
  });

  it('brings the room back by itself once 30 minutes have passed', () => {
    const before = run(snoozed, { type: 'tick', seconds: 30 * 60 - 1 });
    expect(orderQueue(before.rooms, before.now).later.map((r) => r.number)).toEqual([106]);
    const after = run(before, { type: 'tick', seconds: 1 });
    const queue = orderQueue(after.rooms, after.now);
    expect(queue.later).toEqual([]);
    // 101 is still first; 106 is back in second place, ahead of 104.
    expect([queue.upNext!, ...queue.then].map((r) => r.number).slice(0, 3)).toEqual([101, 106, 104]);
  });

  it('is undone exactly', () => {
    expect(run(snoozed, { type: 'undo' }).rooms).toBe(SEED_ROOMS);
  });

  it('can be started straight from later ("Try now")', () => {
    const started = run(snoozed, { type: 'start', room: 106 });
    expect(room(started, 106)).toMatchObject({ status: 'cleaning', startedAt: at(10, 52) });
    expect(room(started, 106).snoozeUntil).toBeUndefined();
  });

  it('does nothing for a finished room', () => {
    const state = initialState();
    expect(run(state, { type: 'snooze', room: 102, reason: 'dnd', option: '30min' })).toBe(state);
  });
});

describe('snooze (guest is inside)', () => {
  it('comes back in an hour', () => {
    const state = run(initialState(), {
      type: 'snooze',
      room: 107,
      reason: 'guest-inside',
      option: '1hour',
    });
    expect(room(state, 107)).toMatchObject({ snoozeReason: 'guest-inside', snoozeUntil: at(11, 52) });
    expect(state.toast?.detail).toBe('Back at 11:52 AM · Jordan notified');
  });

  it('comes back at 12:30 PM for "last thing before I leave"', () => {
    const state = run(initialState(), {
      type: 'snooze',
      room: 107,
      reason: 'guest-inside',
      option: 'last',
    });
    expect(room(state, 107).snoozeUntil).toBe(at(12, 30));
    expect(state.toast?.detail).toBe('Back at 12:30 PM · Jordan notified');
  });
});

describe('snoozing a room that is being cleaned', () => {
  // 4 minutes in, the guest comes back; she returns later and works 6 more.
  const paused = run(
    initialState(),
    { type: 'start', room: 105 },
    { type: 'tick', seconds: 240 },
    { type: 'snooze', room: 105, reason: 'guest-back', option: '30min' },
  );

  it('stops the timer and keeps the time already spent', () => {
    expect(room(paused, 105)).toMatchObject({ status: 'snoozed', elapsedBefore: 240 });
    expect(room(paused, 105).startedAt).toBeUndefined();
    expect(paused.rooms.some((r) => r.status === 'cleaning')).toBe(false);
  });

  it('adds the earlier time to the total when she finishes', () => {
    const finished = run(
      paused,
      { type: 'tick', seconds: 1800 },
      { type: 'start', room: 105 },
      { type: 'tick', seconds: 360 },
      { type: 'done', room: 105 },
    );
    expect(room(finished, 105)).toMatchObject({ status: 'done', elapsedBefore: 600 });
  });
});

describe('decline (guest said no)', () => {
  const declined = run(initialState(), { type: 'decline', room: 108 });

  it('moves the room to done as no service today', () => {
    expect(room(declined, 108)).toMatchObject({
      status: 'done',
      doneKind: 'declined',
      doneAt: at(10, 52),
    });
    expect(orderQueue(declined.rooms, declined.now).done.map((r) => r.number)).toEqual([108, 103, 102]);
  });

  it('says so, and what is next', () => {
    expect(declined.toast).toMatchObject({ title: '108: no service today', detail: 'Up next: 101' });
  });

  it('is undone exactly', () => {
    expect(run(declined, { type: 'undo' }).rooms).toBe(SEED_ROOMS);
  });

  it('does nothing for a room that is being cleaned', () => {
    const started = run(initialState(), { type: 'start', room: 101 });
    expect(run(started, { type: 'decline', room: 101 })).toBe(started);
  });
});

describe('report a problem while cleaning', () => {
  // Start 101, 5 minutes in report the AC with a photo, room still usable.
  const reported = run(
    initialState(),
    { type: 'start', room: 101 },
    { type: 'tick', seconds: 300 },
    { type: 'report', room: 101, issue: 'ac', photo: true, blocksRoom: false },
  );

  it('attaches the work order and leaves the clean running', () => {
    expect(room(reported, 101)).toMatchObject({
      status: 'cleaning',
      startedAt: at(10, 52),
      workOrder: { id: 'WO-1042', issue: 'ac', photo: true, blocksRoom: false },
    });
  });

  it('names the work order and who was told', () => {
    expect(reported.toast).toMatchObject({
      title: 'Work order WO-1042 sent',
      detail: 'Sam (maintenance) notified',
    });
  });

  it('keeps the work order on the room after Done, and 106 is next', () => {
    const finished = run(reported, { type: 'tick', seconds: 60 }, { type: 'done', room: 101 });
    expect(room(finished, 101)).toMatchObject({
      status: 'done',
      doneKind: 'clean',
      elapsedBefore: 360,
      workOrder: { id: 'WO-1042' },
    });
    expect(orderQueue(finished.rooms, finished.now).upNext?.number).toBe(106);
  });

  it('is undone exactly, and the clean is still running', () => {
    const undone = run(reported, { type: 'undo' });
    expect(room(undone, 101).workOrder).toBeUndefined();
    expect(room(undone, 101)).toMatchObject({ status: 'cleaning', startedAt: at(10, 52) });
  });

  it('gives the number back after Undo, and the next report a new one', () => {
    const again = run(
      reported,
      { type: 'undo' },
      { type: 'report', room: 101, issue: 'leak', photo: false, blocksRoom: false },
    );
    expect(room(again, 101).workOrder?.id).toBe('WO-1042');
    const second = run(reported, {
      type: 'report',
      room: 106,
      issue: 'tv',
      photo: false,
      blocksRoom: false,
    });
    expect(room(second, 106).workOrder?.id).toBe('WO-1043');
  });

  it('blocking the room mid-clean stops the timer and takes it off her list', () => {
    const blocked = run(
      initialState(),
      { type: 'start', room: 101 },
      { type: 'tick', seconds: 300 },
      { type: 'report', room: 101, issue: 'leak', photo: false, blocksRoom: true },
    );
    expect(room(blocked, 101)).toMatchObject({
      status: 'done',
      doneKind: 'blocked',
      doneAt: at(10, 57),
      elapsedBefore: 300,
    });
    expect(room(blocked, 101).startedAt).toBeUndefined();
    expect(blocked.toast).toMatchObject({
      title: '101 blocked · WO-1042 sent',
      detail: 'Sam (maintenance) notified',
    });
    expect(orderQueue(blocked.rooms, blocked.now).upNext?.number).toBe(106);
  });
});

describe('report a problem before starting', () => {
  it('keeps a usable room in the same place in the queue', () => {
    const state = run(initialState(), {
      type: 'report',
      room: 106,
      issue: 'lights',
      photo: false,
      blocksRoom: false,
    });
    expect(room(state, 106)).toMatchObject({ status: 'todo', workOrder: { issue: 'lights' } });
    const queue = orderQueue(state.rooms, state.now);
    expect([queue.upNext!, ...queue.then].map((r) => r.number)).toEqual([
      101, 106, 104, 110, 105, 107, 108,
    ]);
  });

  it('moves an unusable room to done as blocked', () => {
    const state = run(initialState(), {
      type: 'report',
      room: 106,
      issue: 'toilet',
      photo: false,
      blocksRoom: true,
    });
    expect(room(state, 106)).toMatchObject({ status: 'done', doneKind: 'blocked' });
    expect(orderQueue(state.rooms, state.now).done.map((r) => r.number)).toEqual([106, 103, 102]);
    expect(run(state, { type: 'undo' }).rooms).toBe(SEED_ROOMS);
  });

  it('does nothing for a finished room', () => {
    const state = initialState();
    expect(
      run(state, { type: 'report', room: 102, issue: 'ac', photo: false, blocksRoom: false }),
    ).toBe(state);
  });
});

describe('demo controls', () => {
  const snoozed = run(initialState(), { type: 'snooze', room: 106, reason: 'dnd', option: '30min' });

  it('skip moves the clock 30 minutes and says which rooms came back', () => {
    const skipped = run(snoozed, { type: 'skip', seconds: 1800 });
    expect(skipped.now).toBe(at(11, 22));
    expect(skipped.toast).toMatchObject({ title: 'Skipped to 11:22 AM', detail: '106 back in your list' });
    expect(skipped.toast?.undo).toBeUndefined();
    expect(orderQueue(skipped.rooms, skipped.now).later).toEqual([]);
  });

  it('skip leaves the rooms themselves untouched', () => {
    expect(run(snoozed, { type: 'skip', seconds: 1800 }).rooms).toBe(snoozed.rooms);
  });

  it('skip names no rooms when none were due', () => {
    const skipped = run(initialState(), { type: 'skip', seconds: 1800 });
    expect(skipped.toast).toMatchObject({ title: 'Skipped to 11:22 AM' });
    expect(skipped.toast?.detail).toBeUndefined();
  });

  it('reset returns to the seed rooms at 10:52 AM with nothing to undo', () => {
    const reset = run(
      snoozed,
      { type: 'start', room: 101 },
      { type: 'skip', seconds: 1800 },
      { type: 'reset' },
    );
    expect(reset.rooms).toBe(SEED_ROOMS);
    expect(reset.now).toBe(at(10, 52));
    expect(reset.sheet).toBeNull();
    expect(reset.toast).toMatchObject({ title: 'Shift reset' });
    expect(run(reset, { type: 'undo' })).toBe(reset);
  });
});
