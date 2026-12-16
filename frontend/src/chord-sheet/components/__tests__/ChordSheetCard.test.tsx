import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ChordSheetCard from "../ChordSheetCard";
import { GUITAR_TUNINGS } from "@/constants/guitar-tunings";
import type { ChordSheetListItem } from "@/storage/stores/chord-sheets/operations/get-all-saved";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options && "title" in options ? `${key}:${String(options.title)}` : key,
  }),
}));

const chordSheet: ChordSheetListItem = {
  path: "artist/song",
  title: "Song",
  artist: "Artist",
  songKey: "C",
  guitarTuning: GUITAR_TUNINGS.STANDARD,
  guitarCapo: 0,
  storage: {
    saved: true,
    lastAccessed: 1,
    accessCount: 1,
    contentAvailable: true,
    timestamp: 1,
    version: 1,
    expiresAt: null,
  },
};

function renderCard() {
  render(
    <ChordSheetCard
      chordSheet={chordSheet}
      onView={vi.fn()}
      lists={[]}
      listIdsForPath={[]}
      onToggleList={vi.fn()}
      onCreateList={vi.fn()}
    />
  );

  return {
    addButton: screen.getByRole("button", { name: `lists.addToListAriaLabel:Song` }),
    checkbox: screen.getByRole("checkbox", { name: `chordSheetList.selectCard:Song` }),
  };
}

afterEach(cleanup);

describe("the add-to-list button on a chord sheet card", () => {
  it("sits before the select checkbox in document order", () => {
    const { addButton, checkbox } = renderCard();

    expect(addButton.compareDocumentPosition(checkbox) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("renders as a borderless primary icon button", () => {
    const { addButton } = renderCard();
    const icon = addButton.querySelector("svg");

    expect(addButton.className).not.toMatch(/(^|\s)border(\s|$)/);
    expect(addButton.className).not.toContain("rounded-full");
    expect(addButton.className).toContain("h-8");
    expect(addButton.className).toContain("w-8");
    expect(icon).not.toBeNull();
    expect(icon?.getAttribute("class")).toContain("text-primary");
  });
});
