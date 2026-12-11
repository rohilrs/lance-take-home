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
