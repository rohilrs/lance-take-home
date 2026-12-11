import { SEED_ROOMS, SHIFT_NOW, type Room } from './data';

export interface State {
  rooms: Room[];
  /** The simulated clock, in seconds since midnight. */
  now: number;
}

export type Action = { type: 'tick'; seconds: number };

export function initialState(rooms: Room[] = SEED_ROOMS): State {
  return { rooms, now: SHIFT_NOW };
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'tick':
      return { ...state, now: state.now + action.seconds };
  }
}
