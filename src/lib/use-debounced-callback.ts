import { useCallback, useEffect, useRef } from "react";

/**
 * Returns a stable debounced wrapper around `fn` that fires `delay`ms after the
 * LAST call. Used for search-as-you-type (FRES-867): the input updates its local
 * value on every keystroke, but the (navigating) search commit runs only once the
 * user pauses, so we don't fire a request per character.
 *
 * The latest `fn` is always invoked (kept in a ref → no stale closure), the
 * returned function identity is stable across renders, and the pending timer is
 * cleared on unmount.
 */
export function useDebouncedCallback<A extends unknown[]>(
  fn: (...args: A) => void,
  delay = 400,
): (...args: A) => void {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return useCallback(
    (...args: A) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => fnRef.current(...args), delay);
    },
    [delay],
  );
}
