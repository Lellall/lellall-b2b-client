import { useEffect, useState } from 'react';

// Page loader hold times (milliseconds). Set a value to 0 to switch that hold off.
export const PAGE_LOADER_HOLD_MS = {
  dashboard: 30_000,
  inventory: 45_000,
  staff: 30_000,
};

// Keeps a page's loader showing for at least `ms` after the page opens, even if its data has already arrived.
export const useMinimumLoading = (ms: number): boolean => {
  const [holding, setHolding] = useState(ms > 0);
  useEffect(() => {
    if (ms <= 0) return;
    const timer = setTimeout(() => setHolding(false), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return holding;
};
