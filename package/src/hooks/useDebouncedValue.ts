import { useEffect, useState } from "@lynx-js/react";

/** Follows `value` once it has stopped changing for `delay` ms. An empty value applies at once */
export function useDebouncedValue(value: string, delay: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return value === "" ? value : debounced;
}
