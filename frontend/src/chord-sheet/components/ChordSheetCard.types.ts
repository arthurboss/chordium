import type { ChordSheetListItem } from "@/storage/stores/chord-sheets/operations/get-all-saved";
import type { StoredList } from "@/storage/stores/lists";

export interface ChordSheetCardProps {
  chordSheet: ChordSheetListItem;
  onView: (chordSheet: ChordSheetListItem) => void;
  isSelected?: boolean;
  onToggleSelect?: () => void;
  lists: StoredList[];
  /** Ids of the lists this chord sheet currently belongs to */
  listIdsForPath: string[];
  onToggleList: (listId: string) => void;
  onCreateList: (name: string) => Promise<StoredList | void> | void;
}
