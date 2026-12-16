import { useCallback, useEffect, useState } from "react";
import type { SortOption } from "@/components/chord-sheet-list.types";

/**
 * The list and sort picked on My Chord Sheets have to outlive the screen:
 * opening a chord sheet unmounts the songbook, and the app can be resumed
 * later, so they are kept in local storage instead of component state.
 */
export const SONGBOOK_VIEW_STORAGE_KEY = "chordium_songbook_view";

export const SONGBOOK_SORT_OPTIONS: readonly SortOption[] = [
  "recent",
  "most-played",
  "az",
  "za",
];

const DEFAULT_SORT: SortOption = "recent";

export interface SongbookViewPreferences {
  sort: SortOption;
  activeListId: string | null;
}

const DEFAULT_PREFERENCES: SongbookViewPreferences = {
  sort: DEFAULT_SORT,
  activeListId: null,
};

export function isSortOption(value: unknown): value is SortOption {
  return SONGBOOK_SORT_OPTIONS.includes(value as SortOption);
}

export function readSongbookViewPreferences(): SongbookViewPreferences {
  try {
    const raw = localStorage.getItem(SONGBOOK_VIEW_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;

    const stored = JSON.parse(raw);
    return {
      sort: isSortOption(stored?.sort) ? stored.sort : DEFAULT_SORT,
      activeListId:
        typeof stored?.activeListId === "string" && stored.activeListId
          ? stored.activeListId
          : null,
    };
  } catch (error) {
    console.warn("Failed to restore the songbook view from local storage:", error);
    return DEFAULT_PREFERENCES;
  }
}

export function writeSongbookViewPreferences(preferences: SongbookViewPreferences): void {
  try {
    localStorage.setItem(SONGBOOK_VIEW_STORAGE_KEY, JSON.stringify(preferences));
  } catch (error) {
    console.warn("Failed to keep the songbook view in local storage:", error);
  }
}

export function useSongbookViewPreferences() {
  const [preferences, setPreferences] = useState(readSongbookViewPreferences);

  useEffect(() => {
    writeSongbookViewPreferences(preferences);
  }, [preferences]);

  const setSort = useCallback((sort: SortOption) => {
    setPreferences((prev) => (prev.sort === sort ? prev : { ...prev, sort }));
  }, []);

  const setActiveListId = useCallback((activeListId: string | null) => {
    setPreferences((prev) =>
      prev.activeListId === activeListId ? prev : { ...prev, activeListId }
    );
  }, []);

  return { ...preferences, setSort, setActiveListId };
}
