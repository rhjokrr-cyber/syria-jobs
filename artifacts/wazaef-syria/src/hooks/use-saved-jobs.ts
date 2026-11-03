import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "wazaef-syria:saved-job-ids";
const CHANGE_EVENT = "wazaef-syria:saved-jobs-changed";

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
  window.dispatchEvent(new Event(CHANGE_EVENT));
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
    const syncWithinTab = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (Array.isArray(detail)) {
        setSavedIds([...new Set(detail.map(Number).filter((id) => Number.isSafeInteger(id) && id > 0))]);
      } else {
        setSavedIds(readSavedIds());
      }
    };
    window.addEventListener("storage", syncFromAnotherTab);
    window.addEventListener(CHANGE_EVENT, syncWithinTab);
    return () => {
      window.removeEventListener("storage", syncFromAnotherTab);
      window.removeEventListener(CHANGE_EVENT, syncWithinTab);
    };
  }, []);

  const toggleSavedJob = useCallback((id: number) => {
    const next = savedIds.includes(id)
      ? savedIds.filter((savedId) => savedId !== id)
      : [...savedIds, id];
    persistSavedIds(next);
    setSavedIds(next);
  }, [savedIds]);

  const removeSavedJob = useCallback((id: number) => {
    const next = savedIds.filter((savedId) => savedId !== id);
    persistSavedIds(next);
    setSavedIds(next);
  }, [savedIds]);

  const clearSavedJobs = useCallback(() => {
    persistSavedIds([]);
    setSavedIds([]);
  }, []);

  const isSaved = useCallback((id: number) => savedIds.includes(id), [savedIds]);

  return { savedIds, storageReady, toggleSavedJob, removeSavedJob, clearSavedJobs, isSaved };
}
