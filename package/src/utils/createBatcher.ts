// Collapses a burst of calls into one. The first call starts a timer, and calls
// made until it fires are dropped, so `run` reads the latest state once
export const BATCH_INTERVAL_MS = 50;

export const createBatcher = (
  run: () => void,
  delay: number = BATCH_INTERVAL_MS,
): { schedule: () => void; cancel: () => void } => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    schedule: () => {
      if (timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        run();
      }, delay);
    },
    cancel: () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    },
  };
};
