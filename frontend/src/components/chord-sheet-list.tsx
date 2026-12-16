import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Trash2 } from "lucide-react";
import type { ChordSheetListProps, SortOption } from "./chord-sheet-list.types";
import ChordSheetCard from "@/chord-sheet/components/ChordSheetCard";
import FormContainer from "@/components/ui/FormContainer";
import ScrollAffordance from "@/components/ui/ScrollAffordance";
import { Checkbox } from "@/components/ui/checkbox";
import { cyAttr } from "@/utils/test-utils";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import SortSelect from "@/components/ui/SortSelect";
import { Input } from "@/components/ui/input";
import ListsModal from "@/components/lists/ListsModal";
import AddToListMenu from "@/components/lists/AddToListMenu";
import { useLists } from "@/storage/hooks/use-lists";
import { useRestoreScrollPosition, usePersistScrollPosition } from "@/hooks/useScrollPosition";
import { useFitListHeight } from "@/hooks/useFitListHeight";
import {
  SONGBOOK_SORT_OPTIONS,
  useSongbookViewPreferences,
} from "@/hooks/useSongbookViewPreferences";
import { normalizeForSearch } from "@/search/utils";
import type { ChordSheetListItem } from "@/storage/stores/chord-sheets/operations/get-all-saved";

function filterChordSheets(items: ChordSheetListItem[], filter: string): ChordSheetListItem[] {
  const normalizedFilter = normalizeForSearch(filter);
  if (!normalizedFilter) return items;
  return items.filter(
    (item) =>
      normalizeForSearch(item.title).includes(normalizedFilter) ||
      normalizeForSearch(item.artist).includes(normalizedFilter)
  );
}

function sortChordSheets(items: ChordSheetListItem[], sort: SortOption): ChordSheetListItem[] {
  const arr = [...items];
  switch (sort) {
    case "recent":
      return arr.sort((a, b) => (b.storage.lastAccessed ?? 0) - (a.storage.lastAccessed ?? 0));
    case "az":
      return arr.sort((a, b) => a.title.localeCompare(b.title));
    case "za":
      return arr.sort((a, b) => b.title.localeCompare(a.title));
    case "most-played":
      return arr.sort((a, b) => (b.storage.accessCount ?? 0) - (a.storage.accessCount ?? 0));
  }
}

const SORT_LABEL_KEYS: Record<SortOption, string> = {
  recent: "sort.recent",
  "most-played": "sort.mostPlayed",
  az: "sort.az",
  za: "sort.za",
};

const ChordSheetList = ({
  chordSheets,
  onChordSheetSelect,
  onDeleteChordSheets,
  onUploadClick,
  tabState,
  setTabState,
}: ChordSheetListProps) => {
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);
  const { sort, setSort, activeListId, setActiveListId } = useSongbookViewPreferences();
  const [filter, setFilter] = useState("");
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isDragSelecting, setIsDragSelecting] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastPath: string;
    active: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const {
    lists,
    isLoading,
    getPathsForList,
    getListIdsForPath,
    createList,
    renameList,
    deleteList,
    toggleListItem,
    addItemsToList,
  } = useLists();

  useRestoreScrollPosition(listRef, tabState?.scroll);
  usePersistScrollPosition(listRef, setTabState ? (scroll) => setTabState({ scroll }) : undefined);

  const hasLoadedLists = useRef(false);
  useEffect(() => {
    if (isLoading) {
      hasLoadedLists.current = true;
      return;
    }
    // A list kept from an earlier session may since have been removed.
    if (!hasLoadedLists.current) return;
    if (activeListId && !lists.some((list) => list.id === activeListId)) {
      setActiveListId(null);
    }
  }, [activeListId, lists, isLoading, setActiveListId]);

  const sorted = sortChordSheets(chordSheets, sort);
  const listPaths = activeListId ? getPathsForList(activeListId) : null;
  const inList = listPaths ? sorted.filter((item) => listPaths.has(item.path)) : sorted;
  const visible = filterChordSheets(inList, filter);

  const listHeight = useFitListHeight(listRef, visible.length, true, 1);

  useEffect(() => {
    setSelectedPaths((prev) => {
      if (prev.size === 0) return prev;
      const available = new Set(chordSheets.map((sheet) => sheet.path));
      const next = new Set([...prev].filter((path) => available.has(path)));
      return next.size === prev.size ? prev : next;
    });
  }, [chordSheets]);

  const selectedCount = selectedPaths.size;
  const allSelected = visible.length > 0 && visible.every((sheet) => selectedPaths.has(sheet.path));
  const someSelected = visible.some((sheet) => selectedPaths.has(sheet.path));
  const selectAllState = allSelected ? true : someSelected ? "indeterminate" : false;
  const listsWithSelection =
    selectedCount === 0
      ? []
      : lists
          .filter((list) => {
            const listPaths = getPathsForList(list.id);
            return [...selectedPaths].every((path) => listPaths.has(path));
          })
          .map((list) => list.id);

  const toggleSelection = (path: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  const toggleSelectAll = (checked: boolean | "indeterminate") => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      visible.forEach((sheet) => {
        if (checked === true) {
          next.add(sheet.path);
        } else {
          next.delete(sheet.path);
        }
      });
      return next;
    });
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (selectedCount === 0 || event.button !== 0) return;
    const card = (event.target as HTMLElement).closest("[data-chord-sheet-path]") as HTMLElement | null;
    const path = card?.getAttribute("data-chord-sheet-path");
    if (!path || !selectedPaths.has(path)) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      lastPath: path,
      active: false,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointers (tests) are not capturable.
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;

    if (!drag.active) {
      const distance = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
      if (distance < 6) return;
      drag.active = true;
      setIsDragSelecting(true);
    }

    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;
    const distance = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.min(40, Math.ceil(distance / 16)));
    const toToggle = new Set<string>();
    let lastPath = drag.lastPath;

    for (let step = 1; step <= steps; step += 1) {
      const x = drag.lastX + (dx * step) / steps;
      const y = drag.lastY + (dy * step) / steps;
      const card = document
        .elementFromPoint(x, y)
        ?.closest("[data-chord-sheet-path]") as HTMLElement | null;
      const path = card?.getAttribute("data-chord-sheet-path");
      if (!path || path === lastPath) continue;

      lastPath = path;
      if (toToggle.has(path)) {
        toToggle.delete(path);
      } else {
        toToggle.add(path);
      }
    }

    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastPath = lastPath;

    if (toToggle.size === 0) return;

    setSelectedPaths((prev) => {
      const next = new Set(prev);
      toToggle.forEach((path) => {
        if (next.has(path)) {
          next.delete(path);
        } else {
          next.add(path);
        }
      });
      return next;
    });
  };

  const handlePointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (drag.active) {
      suppressClickRef.current = true;
      setIsDragSelecting(false);
    }
    dragRef.current = null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Nothing to release when the pointer was never captured.
    }
  };

  const handleClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const handleBulkDelete = async () => {
    const paths = [...selectedPaths];
    if (paths.length === 0) return;
    setSelectedPaths(new Set());
    await onDeleteChordSheets(paths);
  };

  const handleBulkAddToList = async (listId: string) => {
    const paths = [...selectedPaths];
    if (paths.length === 0) return;
    await addItemsToList(listId, paths);
  };

  return (
    <FormContainer contentClassName="pb-2">
      {chordSheets.length > 0 && (
        <>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={t("chordSheetList.filterPlaceholder")}
              aria-label={t("chordSheetList.filterPlaceholder")}
              className="h-7 min-w-0 flex-1 bg-background text-xs"
              {...cyAttr("chord-sheet-filter-input")}
            />
            <SortSelect
              value={sort}
              onValueChange={setSort}
              options={SONGBOOK_SORT_OPTIONS.map((value) => ({
                value,
                label: t(SORT_LABEL_KEYS[value]),
              }))}
            />
          </div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            {/* pl-5 lines the checkbox up with the card checkbox column (card p-3 plus half of its 32px control column). */}
            <div className="flex items-center gap-2 pl-5">
              <Checkbox
                id="select-all-chord-sheets"
                checked={selectAllState}
                onCheckedChange={toggleSelectAll}
                className="rounded-full bg-card"
                {...cyAttr("select-all-chord-sheets")}
              />
              <label
                htmlFor="select-all-chord-sheets"
                className="cursor-pointer text-xs text-foreground sm:text-sm"
              >
                {t("chordSheetList.selectAll")}
              </label>
            </div>
            <ListsModal
              lists={lists}
              activeListId={activeListId}
              onSelectList={setActiveListId}
              onCreateList={createList}
              onRenameList={renameList}
              onDeleteList={deleteList}
            />
          </div>
        </>
      )}

      {selectedCount > 0 && (
        <div
          className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background px-2 py-2"
          {...cyAttr("bulk-actions")}
        >
          <span className="text-sm font-medium text-foreground">
            {t("chordSheetList.selected", { count: selectedCount })}
          </span>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <AddToListMenu
              id="selection"
              title={t("chordSheetList.selected", { count: selectedCount })}
              labelled
              ariaLabel={t("lists.addSelectedToListAriaLabel")}
              lists={lists}
              selectedListIds={listsWithSelection}
              onToggleList={(listId) => { void handleBulkAddToList(listId); }}
              onCreateList={createList}
            />
            <Button
              onClick={() => setConfirmOpen(true)}
              variant="destructive"
              size="sm"
              {...cyAttr("bulk-delete")}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {t("chordSheetList.deleteSelected")}
            </Button>
          </div>
        </div>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("chordSheetList.deleteConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("chordSheetList.deleteConfirmDesc", { count: selectedCount })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel {...cyAttr("cancel-bulk-delete")}>{t("chordSheetList.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className={buttonVariants({ variant: "destructive" })}
              onClick={() => { void handleBulkDelete(); }}
              {...cyAttr("confirm-bulk-delete")}
            >
              {t("chordSheetList.deleteSelected")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {chordSheets.length > 0 ? (
        visible.length > 0 ? (
          <>
            <div
              ref={listRef}
              className={`relative max-h-[60vh] overflow-y-auto overscroll-contain${
                isDragSelecting ? " select-none" : ""
              }`}
              style={{
                maxHeight: listHeight ?? undefined,
                scrollbarWidth: "none",
              }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              onClickCapture={handleClickCapture}
              {...cyAttr("chord-sheet-scroll")}
            >
              <div className="flex flex-col gap-2">
                {visible.map((storedChordSheet) => (
                  <ChordSheetCard
                    key={storedChordSheet.path}
                    chordSheet={storedChordSheet}
                    onView={selectedCount > 0 ? (sheet) => toggleSelection(sheet.path) : onChordSheetSelect}
                    isSelected={selectedPaths.has(storedChordSheet.path)}
                    onToggleSelect={() => toggleSelection(storedChordSheet.path)}
                    lists={lists}
                    listIdsForPath={getListIdsForPath(storedChordSheet.path)}
                    onToggleList={(listId) => void toggleListItem(listId, storedChordSheet.path)}
                    onCreateList={createList}
                  />
                ))}
              </div>
            </div>
            <ScrollAffordance
              parentRef={listRef}
              getTotalSize={() => listRef.current?.scrollHeight ?? 0}
            />
          </>
        ) : (
          <div
            className="py-8 text-center text-muted-foreground"
            {...cyAttr("chord-sheet-filter-no-results")}
          >
            {t("searchResults.noResults")}
          </div>
        )
      ) : (
        <div className="text-center py-8">
          <p className="text-muted-foreground mb-3">{t("chordSheetList.empty")}</p>
          <Button
            onClick={onUploadClick}
            variant="outline"
            tabIndex={0}
            aria-label={t("chordSheetList.uploadAriaLabel")}
          >
            {t("chordSheetList.uploadButton")}
          </Button>
        </div>
      )}
    </FormContainer>
  );
};

export default ChordSheetList;
