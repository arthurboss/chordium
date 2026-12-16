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
    title: screen.getByTitle("Song"),
    plays: screen.getByLabelText("chordSheetList.plays"),
  };
}

afterEach(cleanup);

describe("the left control column on a chord sheet card", () => {
  it("puts the select checkbox above the add-to-list button", () => {
    const { addButton, checkbox } = renderCard();

    expect(checkbox.parentElement?.parentElement).toBe(addButton.parentElement);
    expect(checkbox.compareDocumentPosition(addButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("renders a round select checkbox", () => {
    const { checkbox } = renderCard();

    expect(checkbox.className).toContain("rounded-full");
  });

  it("centres the select checkbox on the title line", () => {
    const { checkbox } = renderCard();
    const slot = checkbox.parentElement;

    expect(checkbox.className).not.toContain("mt-0.5");
    expect(slot?.className).toContain("h-5");
    expect(slot?.className).toContain("items-center");
  });
});

describe("the metadata and play count on a chord sheet card", () => {
  it("keeps the play count after the metadata, aligned to the top", () => {
    const { title, plays } = renderCard();

    expect(title.compareDocumentPosition(plays) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(plays.className).toContain("self-start");
  });
});

describe("the add-to-list button on a chord sheet card", () => {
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
