import React from "react";
import { useTranslation } from "react-i18next";
import { Eye } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import AddToListMenu from "@/components/lists/AddToListMenu";
import type { ChordSheetCardProps } from "./ChordSheetCard.types";
import { cyAttr } from "@/utils/test-utils";

const ChordSheetCard: React.FC<ChordSheetCardProps> = ({
  chordSheet,
  onView,
  isSelected = false,
  lists,
  listIdsForPath,
  onToggleList,
  onCreateList,
}) => {
  const { t } = useTranslation();
  // Saving stores accessCount 1; later opens are what read as plays.
  const plays = Math.max((chordSheet.storage?.accessCount ?? 0) - 1, 0);

  const handleClick = () => {
    onView(chordSheet);
  };

  const metadataParts: { text: string; mono?: boolean }[] = [];
  if (chordSheet.songKey) metadataParts.push({ text: chordSheet.songKey });
  if (chordSheet.guitarCapo) metadataParts.push({ text: `Capo ${chordSheet.guitarCapo}` });
  if (chordSheet.guitarTuning) metadataParts.push({ text: chordSheet.guitarTuning.join(" "), mono: true });

  return (
    <Card
      className={`w-full overflow-hidden cursor-pointer transition-colors duration-300 border ${
        isSelected
          ? "touch-none border-primary bg-primary/5"
          : "bg-background border-border hover:bg-primary/5 dark:hover:bg-primary/5 hover:border-primary hover:text-primary"
      }`}
      {...cyAttr(`chordsheet-card-${chordSheet.path}`)}
      data-chord-sheet-path={chordSheet.path}
    >
      <CardContent
        className="p-3 flex flex-col gap-1 w-full"
        onClick={handleClick}
        {...cyAttr(`chordsheet-card-content-${chordSheet.path}`)}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3
              className="w-full block font-semibold truncate text-sm"
              title={chordSheet.title}
              {...cyAttr(`chordsheet-title-${chordSheet.path}`)}
            >
              {chordSheet.title}
            </h3>
            <p
              className="text-muted-foreground text-xs truncate w-full block"
              title={chordSheet.artist}
              {...cyAttr(`chordsheet-artist-${chordSheet.path}`)}
            >
              {chordSheet.artist}
            </p>
          </div>
          <span
            className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground tabular-nums"
            aria-label={t("chordSheetList.plays", { count: plays })}
            {...cyAttr(`chordsheet-plays-${chordSheet.path}`)}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            {plays}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            {metadataParts.length > 0 && (
              <>
                <div className="h-px bg-linear-to-r from-border/60 from-25% to-transparent my-1.5" />
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
                  {metadataParts.map((part, idx) => (
                    <span key={idx} className={part.mono ? "font-mono truncate" : "truncate"}>
                      {idx > 0 && <span className="mr-1.5">•</span>}
                      {part.text}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
          <AddToListMenu
            id={chordSheet.path}
            title={chordSheet.title}
            lists={lists}
            selectedListIds={listIdsForPath}
            onToggleList={onToggleList}
            onCreateList={onCreateList}
          />
        </div>
      </CardContent>
    </Card>
  );
};

export default React.memo(ChordSheetCard);
