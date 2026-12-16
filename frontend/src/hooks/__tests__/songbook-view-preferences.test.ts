import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SONGBOOK_VIEW_STORAGE_KEY,
  readSongbookViewPreferences,
  useSongbookViewPreferences,
  writeSongbookViewPreferences,
} from "@/hooks/useSongbookViewPreferences";

/**
 * The shared test setup replaces localStorage with a stub that always reads
 * back null, so tests which care about what was kept install a real store.
 */
function useWorkingLocalStorage(): void {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
    clear: () => store.clear(),
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
  });
}

describe("songbook view preferences", () => {
  beforeEach(() => {
    useWorkingLocalStorage();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("falls back to the default sort and all lists when nothing was kept", () => {
    expect(readSongbookViewPreferences()).toEqual({ sort: "recent", activeListId: null });
  });

  it("restores the kept sort and list", () => {
    writeSongbookViewPreferences({ sort: "za", activeListId: "list-1" });

    expect(readSongbookViewPreferences()).toEqual({ sort: "za", activeListId: "list-1" });
  });

  it("ignores a sort it does not know and a list id that is not a string", () => {
    localStorage.setItem(
      SONGBOOK_VIEW_STORAGE_KEY,
      JSON.stringify({ sort: "newest", activeListId: 42 })
    );

    expect(readSongbookViewPreferences()).toEqual({ sort: "recent", activeListId: null });
  });

  it("falls back instead of throwing when the kept value is not JSON", () => {
    localStorage.setItem(SONGBOOK_VIEW_STORAGE_KEY, "not json");

    expect(readSongbookViewPreferences()).toEqual({ sort: "recent", activeListId: null });
  });

  it("keeps the chosen list and sort across a remount", () => {
    const first = renderHook(() => useSongbookViewPreferences());

    act(() => {
      first.result.current.setSort("az");
      first.result.current.setActiveListId("list-1");
    });
    first.unmount();

    const second = renderHook(() => useSongbookViewPreferences());

    expect(second.result.current.sort).toBe("az");
    expect(second.result.current.activeListId).toBe("list-1");
  });
});
