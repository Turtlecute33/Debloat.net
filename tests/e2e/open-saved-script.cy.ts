import { getCurrentHighlightRange } from './support/interactions/code-area';

describe('opening a saved script', () => {
  // Regression test for a bug where the style of the button in the toolbar also hid the text of the
  // confirm button in the preview, so it showed only a check mark.
  it('labels the confirm button if something is already selected', () => {
    // arrange
    cy.visit('/');
    selectStandardPreset();
    // act
    openSavedScript([
      ':: Disable Next.js telemetry',
      'echo --- Disable Next.js telemetry',
    ]);
    // assert
    getButtonText('Restore selection').should(expectReadableText);
    getButtonText('Open saved script').should(expectHiddenText);
    cy.contains('button', 'Restore selection').click();
    cy.contains('[role=status]', 'Selection restored');
  });
});

function selectStandardPreset() {
  cy.contains('span', 'Standard')
    .click();
  getCurrentHighlightRange();
}

function openSavedScript(lines: readonly string[]) {
  cy.get('input[aria-label="Saved script"]')
    .selectFile({
      contents: Cypress.Buffer.from(lines.join('\r\n')),
      fileName: 'privacy-script.bat',
    }, { force: true }); // The input is hidden, because a button opens it
}

function getButtonText(text: string) {
  return cy.contains('button', text).contains('div', text);
}

function expectReadableText($text: JQuery<HTMLElement>) {
  expect($text[0].clientWidth).to.equal($text[0].scrollWidth);
  expect($text.css('clip')).to.equal('auto');
}

function expectHiddenText($text: JQuery<HTMLElement>) {
  expect($text[0].clientWidth).to.equal(1);
}
