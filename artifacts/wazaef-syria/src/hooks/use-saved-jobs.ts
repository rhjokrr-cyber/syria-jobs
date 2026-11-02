import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "wazaef-syria:saved-job-ids";

function readSavedIds(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return [...new Set(value.map(Number).filter((id) => Number.isSafeInteger(id) && id > 0))];
  } catch {
    return [];
  }
}

function persistSavedIds(ids: number[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // The page still works for this session when browser storage is unavailable.
  }
}

export function useSavedJobs() {
  const [savedIds, setSavedIds] = useState<number[]>(readSavedIds);
  const [storageReady, setStorageReady] = useState(false);

  useEffect(() => {
    setSavedIds(readSavedIds());
    setStorageReady(true);

    const syncFromAnotherTab = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setSavedIds(readSavedIds());
    };
    window.addEventListener("storage", syncFromAnotherTab);
    return () => window.removeEventListener("storage", syncFromAnotherTab);
  }, []);

  const removeSavedJob = useCallback((id: number) => {
    setSavedIds((current) => {
      const next = current.filter((savedId) => savedId !== id);
      persistSavedIds(next);
      return next;
    });
  }, []);

  const clearSavedJobs = useCallback(() => {
    setSavedIds([]);
    persistSavedIds([]);
  }, []);

  const isSaved = useCallback((id: number) => savedIds.includes(id), [savedIds]);

  return { savedIds, storageReady, removeSavedJob, clearSavedJobs, isSaved };
}
