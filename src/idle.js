/** Seconds of silence before the game speaks again and points at the tap. */
export const IDLE_NUDGE = 8;
/** Seconds after that nudge before the game continues on its own. */
export const IDLE_GIVE = 8;

/**
 * Watch a stop. After a quiet stretch, nudge. After a second quiet stretch, give up.
 * Any start() or stop() cancels the clocks that are already running.
 */
export function armIdle({ paused, active, onNudge, onGive }) {
  let generation = 0;
  const timers = [];

  function clear() {
    generation += 1;
    while (timers.length) window.clearTimeout(timers.pop());
  }

  function start() {
    clear();
    if (paused && paused()) return;
    const token = generation;
    const nudge = window.setTimeout(() => {
      if (token !== generation) return;
      if (active && !active()) return;
      onNudge();
      const give = window.setTimeout(() => {
        if (token !== generation) return;
        if (active && !active()) return;
        onGive();
      }, IDLE_GIVE * 1000);
      timers.push(give);
    }, IDLE_NUDGE * 1000);
    timers.push(nudge);
  }

  return { start, stop: clear };
}
