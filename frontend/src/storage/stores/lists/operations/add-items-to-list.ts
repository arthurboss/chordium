/**
 * Adds several saved chord sheets to a custom list in one pass,
 * skipping the ones already filed there.
 */
import type { StoredListItem } from "../../../types/stored-list";
import { executeReadTransaction, executeWriteTransaction } from "../../../core/transactions";
import { STORES } from "../../../core/config/stores";
import itemId from "./item-id";

/**
 * @param listId - List to add the songs to
 * @param paths - StoredSongMetadata paths identifying the songs
 * @returns How many rows were actually added
 */
export default async function addItemsToList(listId: string, paths: string[]): Promise<number> {
  const uniquePaths = [...new Set(paths)];
  if (uniquePaths.length === 0) return 0;

  const existingItems = await executeReadTransaction<StoredListItem[]>(
    STORES.LIST_ITEMS,
    (store) => store.index("listId").getAll(listId)
  );
  const existingPaths = new Set(existingItems.map((item) => item.path));
  const missingPaths = uniquePaths.filter((path) => !existingPaths.has(path));
  if (missingPaths.length === 0) return 0;

  const firstOrder = existingItems.length;
  for (const [index, path] of missingPaths.entries()) {
    const item: StoredListItem = {
      id: itemId(listId, path),
      listId,
      path,
      order: firstOrder + index,
    };
    await executeWriteTransaction(STORES.LIST_ITEMS, (store) => store.put(item));
  }

  return missingPaths.length;
}
