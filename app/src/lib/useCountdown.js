import { useCallback, useEffect, useState } from 'react';

// A custom hook: a reusable piece of state + effect, named use-something.
//   const [secondsLeft, restart] = useCountdown(60);
export function useCountdown(initialSeconds) {
  const [left, setLeft] = useState(initialSeconds);

  useEffect(() => {
    if (left <= 0) return; // nothing to count
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    // Cleanup: runs before the next tick or when the screen closes, so timers never pile up
    return () => clearTimeout(id);
  }, [left]); // re-run every time `left` changes → one tick per second

  const restart = useCallback((seconds = initialSeconds) => setLeft(seconds), [initialSeconds]);
  return [left, restart];
}