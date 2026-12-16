// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { extractFullChordSheet, CHORD_TOKEN_PATTERN } from "@chordium/scraping";

/**
 * Regression tests for the song title saved as the artist name.
 *
 * The simplified print route can render without `h1.t1`, and its page title
 * can carry only the artist. The extractor used to take that as the title,
 * so saves from search stored "Elevation Worship / Elevation Worship".
 */

const CHORDS = "<pre>[Intro]\nD  C9\nfull song body</pre>";

function renderPage({
  path,
  title,
  h1,
  artistLink,
  bareArtistH2,
  ogTitle,
}: {
  path: string;
  title: string;
  h1?: string;
  artistLink?: string;
  bareArtistH2?: string;
  ogTitle?: string;
}) {
  window.history.replaceState({}, "", path);
  document.title = title;
  document.head.innerHTML = ogTitle
    ? `<meta property="og:title" content="${ogTitle}">`
    : "";
  document.body.innerHTML = [
    h1 ? `<h1 class="t1">${h1}</h1>` : "",
    artistLink ? `<h2 class="t3"><a>${artistLink}</a></h2>` : "",
    bareArtistH2 ? `<h2>${bareArtistH2}</h2>` : "",
    CHORDS,
  ].join("");
}

function extractTitleAndArtist() {
  const result = extractFullChordSheet(CHORD_TOKEN_PATTERN);
  return { title: result.title, artist: result.artist };
}

describe("extractFullChordSheet song title", () => {
  beforeEach(() => {
    document.head.innerHTML = "";
    document.body.innerHTML = "";
  });

  it("uses h1.t1 and the artist anchor on regular pages", () => {
    renderPage({
      path: "/elevation-worship/do-it-again/",
      title: "Do It Again - Elevation Worship - Cifra Club",
      h1: "Do It Again",
      artistLink: "Elevation Worship",
    });

    expect(extractTitleAndArtist()).toEqual({
      title: "Do It Again",
      artist: "Elevation Worship",
    });
  });

  it("does not use the artist as title when h1.t1 is missing on a print page", () => {
    renderPage({
      path: "/elevation-worship/do-it-again/simplificada/imprimir.html",
      title: "Elevation Worship - Cifra Club",
      bareArtistH2: "Elevation Worship",
    });

    expect(extractTitleAndArtist()).toEqual({
      title: "Do It Again",
      artist: "Elevation Worship",
    });
  });

  it("falls back to the page title when h1.t1 holds the artist name", () => {
    renderPage({
      path: "/ed-sheeran/perfect/simplificada/imprimir.html",
      title: "Perfect - Ed Sheeran - Cifra Club",
      h1: "Ed Sheeran",
      bareArtistH2: "Ed Sheeran",
    });

    expect(extractTitleAndArtist()).toEqual({
      title: "Perfect",
      artist: "Ed Sheeran",
    });
  });

  it("uses og:title with the artist suffix removed when the page title is unusable", () => {
    renderPage({
      path: "/elevation-worship/como-en-el-cielo/simplificada/imprimir.html",
      title: "Elevation Worship - Cifra Club",
      bareArtistH2: "Elevation Worship",
      ogTitle: "Como En El Cielo - Elevation Worship - Cifra Club",
    });

    expect(extractTitleAndArtist()).toEqual({
      title: "Como En El Cielo",
      artist: "Elevation Worship",
    });
  });

  it("falls back to the URL slug when no source has a real title", () => {
    renderPage({
      path: "/elevation-worship/here-as-in-heaven/simplificada/imprimir.html",
      title: "Elevation Worship - Cifra Club",
      bareArtistH2: "Elevation Worship",
    });

    expect(extractTitleAndArtist()).toEqual({
      title: "Here As In Heaven",
      artist: "Elevation Worship",
    });
  });
});
