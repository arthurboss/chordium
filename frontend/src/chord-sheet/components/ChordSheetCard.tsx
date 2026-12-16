import React from "react";
import { useTranslation } from "react-i18next";
import { Eye } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import AddToListMenu from "@/components/lists/AddToListMenu";
import type { ChordSheetCardProps } from "./ChordSheetCard.types";
import { cyAttr } from "@/utils/test-utils";

const ChordSheetCard: React.FC<ChordSheetCardProps> = ({
  chordSheet,
  onView,
  isSelected = false,
  onToggleSelect,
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
        className="p-3 flex items-stretch gap-3 w-full"
        onClick={handleClick}
        {...cyAttr(`chordsheet-card-content-${chordSheet.path}`)}
      >
        <div
          className="flex shrink-0 flex-col items-center justify-between gap-1 self-stretch"
          {...cyAttr(`chordsheet-controls-${chordSheet.path}`)}
        >
          {/* Slot height matches the text-sm title line, so the checkbox centre sits on that line. */}
          <div className="flex h-5 items-center justify-center">
            <Checkbox
              checked={isSelected}
              onCheckedChange={onToggleSelect}
              onClick={(e) => e.stopPropagation()}
              aria-label={t("chordSheetList.selectCard", { title: chordSheet.title })}
              className="rounded-full bg-background"
              {...cyAttr(`select-card-${chordSheet.path}`)}
            />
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
        <span
          className="flex shrink-0 items-center gap-1 self-start text-xs text-muted-foreground tabular-nums"
          aria-label={t("chordSheetList.plays", { count: plays })}
          {...cyAttr(`chordsheet-plays-${chordSheet.path}`)}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          {plays}
        </span>
      </CardContent>
    </Card>
  );
};

export default React.memo(ChordSheetCard);
