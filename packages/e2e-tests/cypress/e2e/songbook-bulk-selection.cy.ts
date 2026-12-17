describe('Songbook bulk selection', () => {
  beforeEach(() => {
    cy.visit('/');
    cy.get('[data-cy="tab-my-chord-sheets"]').click();
    cy.get('input[accept*=".json"]').selectFile(
      '../../frontend/fixtures/api/chordium-many-songs.json',
      { force: true }
    );
    cy.get('[data-cy^="chordsheet-title-"]').should('have.length.at.least', 40);
  });

  const cardContents = '[data-cy^="chordsheet-card-content-"]';

  const longPress = (selector: string, index = 0) => {
    cy.get(selector).eq(index).then(($card) => {
      const rect = $card[0].getBoundingClientRect();
      const clientX = rect.left + rect.width / 2;
      const clientY = rect.top + rect.height / 2;
      cy.wrap($card).trigger('pointerdown', {
        pointerId: 1,
        pointerType: 'touch',
        button: 0,
        buttons: 1,
        clientX,
        clientY,
        force: true,
      });
      cy.wait(600);
      cy.wrap($card).trigger('pointerup', {
        pointerId: 1,
        pointerType: 'touch',
        clientX,
        clientY,
        force: true,
      });
    });
  };

  it('shows no checkboxes or select-all until a card is long-pressed', () => {
    cy.get('[data-cy^="select-card-"]').should('not.exist');
    cy.get('[data-cy="select-all-chord-sheets"]').should('not.exist');

    longPress(cardContents, 0);

    cy.get('[data-cy="bulk-actions"]').should('exist');
    cy.get('[data-cy="select-all-chord-sheets"]').should('exist');
    cy.contains('1 selected').should('exist');
    cy.get('[data-cy="chordsheet-title-"]').should('have.length.at.least', 40);
  });

  it('deletes the selection after confirmation', () => {
    longPress(cardContents, 0);

    cy.get('[data-cy^="chordsheet-title-"]').then(($titles) => {
      const initial = $titles.length;

      cy.get('[data-cy="bulk-delete"]').click();
      cy.get('[data-cy="confirm-bulk-delete"]').click();

      cy.get('[data-cy^="chordsheet-title-"]').should('have.length', initial - 1);
    });
  });

  it('select all toggles every card and clears the bar', () => {
    longPress(cardContents, 0);

    cy.get('[data-cy="select-all-chord-sheets"]').click();
    cy.contains(/\d+ selected/).should('exist');
    cy.get('[data-cy="bulk-actions"]').should('exist');

    cy.get('[data-cy="select-all-chord-sheets"]').click();
    cy.get('[data-cy="bulk-actions"]').should('not.exist');
  });

  it('toggles selection when tapping a card while a selection is active', () => {
    longPress(cardContents, 0);
    cy.contains('1 selected').should('exist');

    cy.get(cardContents).eq(1).click();
    cy.contains('2 selected').should('exist');

    cy.get('[data-cy="exit-selection"]').click();
    cy.get('[data-cy="bulk-actions"]').should('not.exist');
  });

  it('drag-selects the cards the finger passes over after a long press', () => {
    cy.get(cardContents).then(($cards) => {
      const start = $cards[0].getBoundingClientRect();
      const target = $cards[1].getBoundingClientRect();
      const startX = start.left + 10;
      const startY = start.top + 10;

      cy.wrap($cards[0]).trigger('pointerdown', {
        pointerId: 2,
        pointerType: 'touch',
        button: 0,
        buttons: 1,
        clientX: startX,
        clientY: startY,
        force: true,
      });
      cy.wait(600);
      cy.get('[data-cy="chord-sheet-scroll"]').trigger('pointermove', {
        pointerId: 2,
        pointerType: 'touch',
        buttons: 1,
        clientX: target.left + 10,
        clientY: target.top + 10,
        force: true,
      });
      cy.get('[data-cy="chord-sheet-scroll"]').trigger('pointerup', {
        pointerId: 2,
        pointerType: 'touch',
        clientX: target.left + 10,
        clientY: target.top + 10,
        force: true,
      });
    });

    cy.contains('2 selected').should('exist');
  });
});
