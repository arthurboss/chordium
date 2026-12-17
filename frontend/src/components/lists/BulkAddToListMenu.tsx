import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ListPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cyAttr } from "@/utils/test-utils";
import type { StoredList } from "@/storage/stores/lists";

interface BulkAddToListMenuProps {
  lists: StoredList[];
  onAddToList: (listId: string) => void;
}

/**
 * Bulk counterpart to AddToListMenu: files every selected chord sheet into
 * one list. It only adds, never toggles, so a mixed selection cannot lose
 * membership by accident.
 */
export default function BulkAddToListMenu({
  lists,
  onAddToList,
}: BulkAddToListMenuProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const addToList = (listId: string) => {
    setOpen(false);
    onAddToList(listId);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-10 w-10 rounded-full"
          aria-label={t("lists.addSelectedToList")}
          {...cyAttr("bulk-add-to-list")}
        >
          <ListPlus className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 p-2" {...cyAttr("bulk-add-to-list-popover")}>
        <p className="text-xs font-semibold text-muted-foreground px-1 pb-1">
          {t("lists.addSelectedToList")}
        </p>
        {lists.length === 0 ? (
          <p className="text-xs text-muted-foreground px-1 py-1">{t("lists.noLists")}</p>
        ) : (
          <ul className="max-h-48 overflow-y-auto">
            {lists.map((list) => (
              <li key={list.id}>
                <button
                  type="button"
                  onClick={() => addToList(list.id)}
                  className="w-full truncate rounded px-1 py-1.5 text-left text-sm hover:bg-accent focus:bg-accent"
                  {...cyAttr(`bulk-add-to-list-${list.id}`)}
                >
                  {list.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
