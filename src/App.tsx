import { SEED_ROOMS, SHIFT_NOW } from './data';
import { orderQueue } from './queue';
import { formatTime } from './time';

// Step 1 placeholder: prints the ordered queue so the rule can be eyeballed.
// The real home screen replaces this in step 2.
export default function App() {
  const queue = orderQueue(SEED_ROOMS, SHIFT_NOW);
  return (
    <main className="phone">
      <h1>My rooms</h1>
      <p>{formatTime(SHIFT_NOW)}</p>
      <h2>Up next</h2>
      <p>{queue.upNext?.number ?? 'Nothing'}</p>
      <h2>Then</h2>
      <ol>
        {queue.then.map((room) => (
          <li key={room.number}>
            {room.number} · {room.type}
          </li>
        ))}
      </ol>
      <h2>Done today</h2>
      <ol>
        {queue.done.map((room) => (
          <li key={room.number}>{room.number}</li>
        ))}
      </ol>
    </main>
  );
}
