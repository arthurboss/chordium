const LIST_NAME = "Louvores";
const SORT_LABEL = "Z → A";

function openChordSheetAndGoBack() {
  cy.get('[data-cy^="chordsheet-card-content-"]').first().click();
  cy.get('button[aria-label="back-button"]').click();
}

describe("Songbook view persistence", () => {
  beforeEach(() => {
    cy.visit("/", {
      onBeforeLoad(win) {
        win.localStorage.clear();
        win.localStorage.setItem("i18nextLng", "en");
      },
    });
    cy.get('[data-cy="tab-my-chord-sheets"]').click();
    cy.get('input[accept*=".json"]').selectFile(
      "../../frontend/fixtures/api/chordium-many-songs.json",
      { force: true }
    );
    cy.get('[data-cy^="chordsheet-title-"]').should("have.length.at.least", 40);

    // File the first card into a new list so the list filter has something to show.
    cy.get('[data-cy^="add-to-list-btn-"]').first().click();
    cy.get('[data-cy="add-to-list-new-name"]').type(`${LIST_NAME}{enter}`);
  });

  it("keeps the chosen list and sort after opening a chord sheet and going back", () => {
    cy.get('[data-cy="lists-modal-trigger"]').click();
    cy.get('[data-cy^="list-filter-"]').contains(LIST_NAME).click();
    cy.get('[role="combobox"]:visible').click();
    cy.get('[role="option"]').contains(SORT_LABEL).click();

    cy.get('[data-cy="lists-modal-trigger"]').should("contain.text", LIST_NAME);
    cy.get('[role="combobox"]:visible').should("contain.text", SORT_LABEL);

    openChordSheetAndGoBack();

    cy.get('[data-cy="lists-modal-trigger"]').should("contain.text", LIST_NAME);
    cy.get('[role="combobox"]:visible').should("contain.text", SORT_LABEL);
    cy.get('[data-cy^="chordsheet-title-"]').should("have.length", 1);
  });

  it("keeps the chosen list and sort after a reload", () => {
    cy.get('[data-cy="lists-modal-trigger"]').click();
    cy.get('[data-cy^="list-filter-"]').contains(LIST_NAME).click();
    cy.get('[role="combobox"]:visible').click();
    cy.get('[role="option"]').contains(SORT_LABEL).click();

    cy.reload();

    cy.get('[data-cy="lists-modal-trigger"]').should("contain.text", LIST_NAME);
    cy.get('[role="combobox"]:visible').should("contain.text", SORT_LABEL);
  });

  it("keeps the chosen list and sort after switching to the search tab and back", () => {
    cy.get('[data-cy="lists-modal-trigger"]').click();
    cy.get('[data-cy^="list-filter-"]').contains(LIST_NAME).click();
    cy.get('[role="combobox"]:visible').click();
    cy.get('[role="option"]').contains(SORT_LABEL).click();

    cy.get('[data-cy="tab-search"]').click();
    cy.get('[data-cy="tab-my-chord-sheets"]').click();

    cy.get('[data-cy="lists-modal-trigger"]').should("contain.text", LIST_NAME);
    cy.get('[role="combobox"]:visible').should("contain.text", SORT_LABEL);
  });
});
