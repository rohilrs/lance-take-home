import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { Header } from './components/Header';
import { DoneRow, LaterRow, RoomRow } from './components/RoomRow';
import { RoomSheet } from './components/RoomSheet';
import { TabBar } from './components/TabBar';
import { Toast } from './components/Toast';
import { EmptyCard, UpNextCard } from './components/UpNextCard';
import { PREVIEWS } from './preview';
import { orderQueue } from './queue';
import { initialState, reducer, type State } from './state';
import { formatTime } from './time';

function init(): State {
  if (import.meta.env.DEV) {
    const name = new URLSearchParams(window.location.search).get('preview');
    const preview = name ? PREVIEWS[name] : undefined;
    if (preview) return initialState(preview());
  }
  return initialState();
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, init);

  // The simulated clock follows real time. Measuring the gap, not counting
  // intervals, keeps it right when the browser throttles a background tab.
  useEffect(() => {
    let last = performance.now();
    const id = window.setInterval(() => {
      const seconds = Math.floor((performance.now() - last) / 1000);
      if (seconds > 0) {
        last += seconds * 1000;
        dispatch({ type: 'tick', seconds });
      }
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  const queue = useMemo(() => orderQueue(state.rooms, state.now), [state.rooms, state.now]);
  const focus = queue.current ?? queue.upNext;
  const firstBack = queue.later[0];

  // When the room in the big card changes, bring the card back into view:
  // she may have started a room from further down the list.
  const scroller = useRef<HTMLElement>(null);
  const focusNumber = focus?.number;
  const focusStatus = focus?.status;
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [focusNumber, focusStatus]);

  const closeSheet = useCallback(() => dispatch({ type: 'closeSheet' }), []);
  const dismissToast = useCallback((id: number) => dispatch({ type: 'dismissToast', id }), []);
  const undo = useCallback(() => dispatch({ type: 'undo' }), []);

  const sheetRoom =
    state.sheet?.kind === 'room'
      ? state.rooms.find((room) => room.number === state.sheet?.room)
      : undefined;

  return (
    <div className="phone">
      {/* `inert` takes the screen behind an open sheet out of reach of taps, keyboard and screen readers. */}
      <div className="screen" inert={state.sheet !== null}>
        <Header now={state.now} doneCount={queue.done.length} totalCount={state.rooms.length} />

        <main className="scroll" ref={scroller}>
          {focus ? (
            <UpNextCard
              room={focus}
              now={state.now}
              onStart={() => dispatch({ type: 'start', room: focus.number })}
              onDone={() => dispatch({ type: 'done', room: focus.number })}
            />
          ) : (
            <EmptyCard
              nextBack={
                firstBack?.snoozeUntil !== undefined
                  ? `${firstBack.number} comes back at ${formatTime(firstBack.snoozeUntil)}`
                  : null
              }
            />
          )}

          {queue.then.length > 0 && (
            <section className="group" aria-labelledby="then-title">
              <h2 id="then-title">
                Then <span className="count">{queue.then.length}</span>
              </h2>
              <ul className="rows">
                {queue.then.map((room) => (
                  <RoomRow
                    key={room.number}
                    room={room}
                    now={state.now}
                    onOpen={() =>
                      dispatch({ type: 'openSheet', sheet: { kind: 'room', room: room.number } })
                    }
                  />
                ))}
              </ul>
            </section>
          )}

          {queue.later.length > 0 && (
            <section className="group" aria-labelledby="later-title">
              <h2 id="later-title">
                Come back later <span className="count">{queue.later.length}</span>
              </h2>
              <ul className="rows">
                {queue.later.map((room) => (
                  <LaterRow key={room.number} room={room} />
                ))}
              </ul>
            </section>
          )}

          {queue.done.length > 0 && (
            <section className="group" aria-labelledby="done-title">
              <h2 id="done-title">
                Done today <span className="count">{queue.done.length}</span>
              </h2>
              <ul className="rows">
                {queue.done.map((room) => (
                  <DoneRow key={room.number} room={room} />
                ))}
              </ul>
            </section>
          )}
        </main>

        <TabBar />
      </div>

      {state.toast && <Toast toast={state.toast} onUndo={undo} onDismiss={dismissToast} />}

      {sheetRoom && (
        <RoomSheet
          room={sheetRoom}
          now={state.now}
          busyWith={queue.current}
          onStart={() => dispatch({ type: 'start', room: sheetRoom.number })}
          onClose={closeSheet}
        />
      )}
    </div>
  );
}
