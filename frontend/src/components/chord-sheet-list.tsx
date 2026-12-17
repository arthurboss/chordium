import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckSquare, X } from "lucide-react";
import type { ChordSheetListProps, SortOption } from "./chord-sheet-list.types";
import ChordSheetCard from "@/chord-sheet/components/ChordSheetCard";
import FormContainer from "@/components/ui/FormContainer";
import ScrollAffordance from "@/components/ui/ScrollAffordance";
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
import BulkAddToListMenu from "@/components/lists/BulkAddToListMenu";
import RoundTrashButton from "@/components/ui/RoundTrashButton";
import { useLists } from "@/storage/hooks/use-lists";
import { useRestoreScrollPosition, usePersistScrollPosition } from "@/hooks/useScrollPosition";
import { useFitListHeight } from "@/hooks/useFitListHeight";
import {
  SONGBOOK_SORT_OPTIONS,
  useSongbookViewPreferences,
} from "@/hooks/useSongbookViewPreferences";
import { useSongbookSelection } from "@/hooks/useSongbookSelection";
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
  const [confirmOpen, setConfirmOpen] = useState(false);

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

  const availablePaths = useMemo(() => chordSheets.map((sheet) => sheet.path), [chordSheets]);
  const visiblePaths = useMemo(() => visible.map((sheet) => sheet.path), [visible]);

  const {
    selectedPaths,
    selectionMode,
    selectedCount,
    allSelected,
    isDragSelecting,
    toggleSelection,
    toggleSelectAll,
    clearSelection,
    containerHandlers,
  } = useSongbookSelection(listRef, availablePaths, visiblePaths);

  const listHeight = useFitListHeight(listRef, visible.length, true, 1);

  const handleBulkDelete = async () => {
    const paths = [...selectedPaths];
    if (paths.length === 0) return;
    clearSelection();
    await onDeleteChordSheets(paths);
  };

  const handleAddSelectedToList = async (listId: string) => {
    const paths = [...selectedPaths];
    if (paths.length === 0) return;
    clearSelection();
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
            {selectionMode ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  aria-label={t("chordSheetList.exitSelection")}
                  onClick={clearSelection}
                  {...cyAttr("exit-selection")}
                >
                  <X className="h-4 w-4" />
                </Button>
                <span className="text-sm font-medium text-foreground">
                  {t("chordSheetList.selected", { count: selectedCount })}
                </span>
              </div>
            ) : (
              <span />
            )}
            {selectionMode ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 justify-between gap-1 rounded-md bg-background px-2 text-xs font-normal"
                aria-pressed={allSelected}
                onClick={toggleSelectAll}
                {...cyAttr("select-all-chord-sheets")}
              >
                <CheckSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {allSelected ? t("chordSheetList.deselectAll") : t("chordSheetList.selectAll")}
              </Button>
            ) : (
              <ListsModal
                lists={lists}
                activeListId={activeListId}
                onSelectList={setActiveListId}
                onCreateList={createList}
                onRenameList={renameList}
                onDeleteList={deleteList}
              />
            )}
          </div>
        </>
      )}

      {selectionMode && (
        <div
          className="mb-2 flex items-center justify-end gap-2"
          {...cyAttr("bulk-actions")}
        >
          <RoundTrashButton
            label={t("chordSheetList.deleteSelected")}
            onClick={() => setConfirmOpen(true)}
            {...cyAttr("bulk-delete")}
          />
          <BulkAddToListMenu
            lists={lists}
            onAddToList={(listId) => {
              void handleAddSelectedToList(listId);
            }}
          />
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
              {...containerHandlers}
              {...cyAttr("chord-sheet-scroll")}
            >
              <div className="flex flex-col gap-2">
                {visible.map((storedChordSheet) => (
                  <ChordSheetCard
                    key={storedChordSheet.path}
                    chordSheet={storedChordSheet}
                    onView={selectionMode ? (sheet) => toggleSelection(sheet.path) : onChordSheetSelect}
                    isSelected={selectedPaths.has(storedChordSheet.path)}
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
